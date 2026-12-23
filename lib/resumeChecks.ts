// Checks that code does on the resume text itself, because the AI was
// missing them in testing (CPDI, Dec 23):
// - section order: Education, Skills, Experience, Projects
// - tense: bullets for something that already ended use past tense
// - dates: every Experience and Projects entry has dates
// - GPA: a reminder to list it if it's 3.0 or higher
//
// Code finds these the same way every time, and quotes the resume so the
// student knows exactly what to change. The AI only decides what code
// can't: whether an engineering student's experience relates to their
// major (that changes the expected order).
//
// Works on the redacted text (contact details already replaced).

// ------------------------------------------------------------------
// Reading the resume into sections and entries
// ------------------------------------------------------------------

export type SectionKey = "education" | "skills" | "experience" | "projects";

const SECTION_NAMES: Record<SectionKey, string> = {
  education: "Education",
  skills: "Skills",
  experience: "Experience",
  projects: "Projects",
};

// A heading line is short and is only the section's name, sometimes with
// "& Leadership" or similar after it ("EXPERIENCE & LEADERSHIP").
const AND_MORE = String.raw`(?:\s*(?:&|and|\/|\|)\s*[A-Za-z ]{1,25})?\s*:?\s*$`;
// "Work and Research Experience", "Leadership & Experience"
const AND_BEFORE = String.raw`(?:[A-Za-z]+\s+(?:&|and)\s+)?`;
const SECTION_HEADINGS: Record<SectionKey, RegExp> = {
  education: new RegExp(String.raw`^(?:education|academic background)${AND_MORE}`, "i"),
  skills: new RegExp(
    String.raw`^(?:(?:technical|lab|key|core|computer|relevant|professional)\s+)?(?:skills|qualifications|competencies|proficiencies)${AND_MORE}`,
    "i"
  ),
  experience: new RegExp(
    String.raw`^${AND_BEFORE}(?:(?:professional|work|relevant|research|industry|employment|engineering|technical)\s+)?(?:experience|employment|work history)${AND_MORE}`,
    "i"
  ),
  projects: new RegExp(
    String.raw`^${AND_BEFORE}(?:(?:academic|technical|personal|selected|relevant|engineering|research|class|course)\s+)?projects?${AND_MORE}`,
    "i"
  ),
};
// Any other heading ends a section (so Leadership bullets aren't read as
// Projects bullets).
const OTHER_HEADING =
  /^(?:relevant coursework|coursework|leadership|activities|affiliations|honors|awards|honors (?:&|and) awards|certifications|professional development|volunteer(?:ing)?(?: experience)?|languages|interests|publications|summary|profile|objective|references)\b[^\n]{0,40}$/i;

const BULLET = /^[ \t]*[•●▪◦*∗‣○■□➢➤✓\-–][ \t]*/;

type Heading = { key: SectionKey | "other"; line: number; text: string };

function findHeadings(lines: string[]): Heading[] {
  const headings: Heading[] = [];
  lines.forEach((raw, i) => {
    const line = raw.trim();
    if (!line || line.length > 45 || BULLET.test(raw) || /\d/.test(line)) return;
    for (const key of Object.keys(SECTION_HEADINGS) as SectionKey[]) {
      if (SECTION_HEADINGS[key].test(line)) {
        headings.push({ key, line: i, text: line.replace(/:\s*$/, "") });
        return;
      }
    }
    if (OTHER_HEADING.test(line)) headings.push({ key: "other", line: i, text: line });
  });
  return headings;
}

// Lines that belong to each section, from its heading to the next one.
function sectionRanges(lines: string[], headings: Heading[]) {
  return headings.map((h, idx) => ({
    ...h,
    start: h.line + 1,
    end: idx + 1 < headings.length ? headings[idx + 1].line : lines.length,
  }));
}

// An entry is its header lines (title, organization, dates) and the
// bullets under it. A line after a bullet is that bullet's next line,
// unless the bullet ended a sentence and this line doesn't start with a
// lowercase letter (so "153 Deli" after a finished bullet starts a new
// entry).
type Entry = { header: string[]; bullets: string[] };

function readEntries(lines: string[]): Entry[] {
  const entries: Entry[] = [];
  let current: Entry | null = null;
  let lastWasBullet = false;
  for (const [i, raw] of lines.entries()) {
    const line = raw.trim();
    if (!line || /^--\s*\d+\s+of\s+\d+\s*--$/.test(line)) continue; // page markers
    if (BULLET.test(raw)) {
      if (!current) current = { header: [], bullets: [] };
      current.bullets.push(line.replace(BULLET, "").trim());
      lastWasBullet = true;
      continue;
    }
    if (lastWasBullet && current) {
      const prev = current.bullets[current.bullets.length - 1];
      // A line with dates, or right above a line with dates, is the next
      // entry's title, even when the bullet before it has no period
      // (Dec 23: "Server, Hellbender" was read as part of a bullet).
      const next = lines[i + 1]?.trim() ?? "";
      // A line ending a sentence is the end of the bullet, since titles
      // don't end with a period.
      const startsEntry =
        !/^[a-z]/.test(line) &&
        !/[.!?;]$/.test(line) &&
        (latestDate(line) !== null || (next !== "" && !BULLET.test(lines[i + 1]) && latestDate(next) !== null));
      const continues = !startsEntry && (!/[.!?;]$/.test(prev) || /^[a-z]/.test(line));
      if (continues) {
        current.bullets[current.bullets.length - 1] = `${prev} ${line}`;
        continue;
      }
    }
    if (!current || current.bullets.length > 0) {
      current = { header: [], bullets: [] };
      entries.push(current);
    }
    current.header.push(line);
    lastWasBullet = false;
  }
  return entries.filter((e) => e.header.length > 0);
}

// ------------------------------------------------------------------
// Dates
// ------------------------------------------------------------------

const MONTHS: Record<string, number> = {
  jan: 0, feb: 1, mar: 2, apr: 3, may: 4, jun: 5, jul: 6, aug: 7, sep: 8, oct: 9, nov: 10, dec: 11,
  // Seasons, by their first three letters like the months: the end of
  // each season (spring semester ends in May).
  spr: 4, sum: 7, fal: 11, aut: 11, win: 0,
};
const MONTH_YEAR =
  /\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?|spring|summer|fall|autumn|winter)\.?,?\s+'?((?:19|20)?\d{2})\b/gi;
const NUMERIC_DATE = /\b(0?[1-9]|1[0-2])\/((?:19|20)\d{2})\b/g;
const YEAR = /\b(?:19|20)\d{2}\b/g;
// "– Present", "to Current", "2025 - now", or "Present" at the end of the
// line. Not the word on its own ("the current status of 600 facilities").
const ONGOING = /(?:[-–—]|\bto|\bthrough)\s*(?:present|current|now|ongoing)\b|\b(?:present|current|ongoing)\s*\)?\s*$/i;

// The latest date in some text, as a month number (year * 12 + month),
// or "ongoing", or null if there's no date at all.
function latestDate(text: string): number | "ongoing" | null {
  if (ONGOING.test(text)) return "ongoing";
  const found: number[] = [];
  for (const m of text.matchAll(MONTH_YEAR)) {
    let year = Number(m[2]);
    if (year < 100) year += 2000;
    found.push(year * 12 + (MONTHS[m[1].slice(0, 3).toLowerCase()] ?? 0));
  }
  for (const m of text.matchAll(NUMERIC_DATE)) found.push(Number(m[2]) * 12 + Number(m[1]) - 1);
  if (found.length) return Math.max(...found);
  const years = [...text.matchAll(YEAR)].map((m) => Number(m[0]) * 12 + 11);
  return years.length ? Math.max(...years) : null;
}

function monthName(monthNumber: number): string {
  const d = new Date(Math.floor(monthNumber / 12), monthNumber % 12, 1);
  return d.toLocaleDateString("en-US", { month: "long", year: "numeric" });
}

// The entry's name for quoting: its first header line, without the tools
// list or dates after a "|", and cut short if it's long.
function entryName(entry: Entry): string {
  const first = entry.header[0]
    .split(/\s*\|\s*|\s{3,}|\s+-\s+/)[0]
    .replace(MONTH_YEAR, "")
    // "– Present" left after the dates are removed
    .replace(/\s*[-–—]?\s*\b(?:present|current|now|ongoing)\b\s*$/i, "")
    // A city and state after the name: "Yemen United FC New York, NY".
    // City words are written like names ("New York", "Bronx"), so an
    // all-caps organization name ("DENTAL CLINIC GROUP") isn't cut.
    .replace(/\s+(?:[A-Z][a-z.]+\s?){1,3},\s*[A-Z]{2}\b.*$/, "")
    // Or just states: "CLINIC GROUP, NY, NY" (after removing a dash
    // left where the dates were)
    .replace(/[\s,|–—-]+$/, "")
    .replace(/(?:,\s*[A-Z]{2}\b)+\s*$/, "")
    .replace(/\s+/g, " ")
    .replace(/[\s,|–—-]+$/, "")
    .trim();
  return first.length > 50 ? `${first.slice(0, 47).trim()}...` : first;
}

// ------------------------------------------------------------------
// Verbs (for the tense check)
// ------------------------------------------------------------------

// Common resume verbs in their base form. Only words on this list are
// checked, so a bullet starting with a noun ("Data pipeline for...") is
// never flagged.
const VERBS = new Set(
  (
    "achieve analyze architect assemble assess assist automate build calculate coach code collaborate collect communicate compile complete " +
    "conduct configure construct consult coordinate create curate debug define deliver deploy design develop direct document draft drive " +
    "edit educate engineer enhance establish evaluate execute expand facilitate fix generate grow guide handle help host identify implement " +
    "improve increase initiate install integrate interview introduce investigate launch lead maintain manage measure mentor migrate model " +
    "monitor negotiate operate optimize organize oversee perform plan prepare present prioritize process produce program promote propose " +
    "prototype provide publish recruit redesign reduce refactor research resolve review run scale schedule secure serve simulate solve " +
    "spearhead streamline structure supervise support survey synthesize teach test track train transform translate troubleshoot tutor update " +
    "upgrade validate visualize volunteer write " +
    "advise advocate brief clean collaborate communicate compete conceptualize contribute craft decrease demonstrate distribute " +
    "encourage engage evaluate expedite forecast foster fundraise gather greet inspect inspire instruct interpret market mediate " +
    "motivate navigate onboard outline partner persuade pitch prepare raise recommend reconcile record refine repair report " +
    "represent restock sell share sort stock strategize summarize unify welcome"
  ).split(" ")
);

const IRREGULAR_PAST: Record<string, string> = {
  build: "built", drive: "drove", grow: "grew", lead: "led", oversee: "oversaw", run: "ran", teach: "taught", write: "wrote",
};

// "Develop", "Develops", "Developing" -> "develop"; null if it isn't a
// verb on the list in present tense.
function presentTenseBase(word: string): string | null {
  const w = word.toLowerCase();
  if (VERBS.has(w)) return w;
  if (w.endsWith("ing")) {
    const stem = w.slice(0, -3);
    for (const base of [stem, `${stem}e`, stem.slice(0, -1)]) if (VERBS.has(base)) return base;
  }
  if (w.endsWith("ies") && VERBS.has(`${w.slice(0, -3)}y`)) return `${w.slice(0, -3)}y`;
  if (w.endsWith("es") && VERBS.has(w.slice(0, -2))) return w.slice(0, -2);
  if (w.endsWith("s") && VERBS.has(w.slice(0, -1))) return w.slice(0, -1);
  return null;
}

function pastTense(base: string): string {
  if (IRREGULAR_PAST[base]) return IRREGULAR_PAST[base];
  if (base.endsWith("e")) return `${base}d`;
  if (/[^aeiou]y$/.test(base)) return `${base.slice(0, -1)}ied`;
  if (/^(plan|ship|map|scrap)$/.test(base)) return `${base}${base.slice(-1)}ed`;
  return `${base}ed`;
}

// "Developed" -> "develop", for ongoing entries. Built from the verb list,
// so only those verbs are checked.
const PAST_TO_BASE = new Map([...VERBS].map((v) => [pastTense(v), v]));

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// Weak openers, in any tense (same list as the AI is given).
const WEAK_BULLET =
  /^(?:I was |I am )?(?:assist(?:ed|s|ing)?|help(?:ed|s|ing)?|support(?:ed|s|ing)?|work(?:ed|s|ing)? on|participat(?:e|ed|es|ing)|responsible for)\b/i;

function opening(bullet: string, words = 6): string {
  const parts = bullet.trim().split(/\s+/);
  return parts.slice(0, words).join(" ") + (parts.length > words ? "..." : "");
}

// Locations (CPDI, Dec 23): the location goes right after the
// organization's name ("The Braven Accelerator - New York, NY"), and the
// right side of the line is for dates. Text from a PDF or Word file puts
// a tab (or a wide gap) between the left and right sides of a line, so
// code can tell which side the location is on.
const CITY_STATE_ONLY = /^(?:[A-Z][A-Za-z.'-]*\s?){1,4},\s*[A-Z]{2}\.?$|^remote$/i;

function splitSides(line: string): { left: string; right: string } | null {
  const m = line.match(/^(.*?\S)(?:\s*\t\s*|\s{3,})(\S.*)$/);
  return m ? { left: m[1].trim(), right: m[2].trim() } : null;
}

export type LocationFix = { entry: string; location: string; kind: "right" | "twice" };

function locationFix(entry: Entry): LocationFix | null {
  for (const line of entry.header) {
    const sides = splitSides(line);
    if (!sides || !CITY_STATE_ONLY.test(sides.right) || hasDateText(sides.right)) continue;
    const name = entryName({ header: [sides.left], bullets: [] });
    const twice = sides.left.toLowerCase().includes(sides.right.toLowerCase());
    return { entry: name, location: sides.right, kind: twice ? "twice" : "right" };
  }
  return null;
}

function hasDateText(text: string): boolean {
  return latestDate(text) !== null;
}

// Things listed as skills that are really roles, activities, or awards
// (CPDI, Dec 23: "AP Computer Science Volunteer" in a Computer Skills
// line). A role belongs in Experience, with dates and bullets.
const NOT_A_SKILL =
  /\b(volunteer(?:ing)?|intern(?:ship)?|tutor(?:ing)?|member(?:ship)?|captain|president|treasurer|secretary|club|award|scholarship|fellow(?:ship)?|cashier|teaching assistant|research assistant|employee)\b/i;

function skillsItems(lines: string[], ranges: ReturnType<typeof sectionRanges>): string[] {
  const inSkills = new Set<number>();
  for (const r of ranges.filter((x) => x.key === "skills")) for (let i = r.start; i < r.end; i++) inSkills.add(i);
  const items: string[] = [];
  lines.forEach((line, i) => {
    const labelled = line.match(/^\s*(?:[•●▪◦*∗\-–]\s*)?([A-Za-z &/]{0,30}?)\s*:\s*(.+)$/);
    const isSkillsLine = labelled && /skills|tools|software|technolog|competenc|proficienc|computer/i.test(labelled[1]);
    // A labelled line that isn't about skills (Languages, Certifications,
    // Affiliations, Core Qualities...) belongs where it is: not checked.
    if (labelled && !isSkillsLine) return;
    const content = isSkillsLine ? labelled![2] : inSkills.has(i) && !BULLET.test(line) ? (labelled ? labelled[2] : line) : null;
    if (!content) return;
    for (const part of content.split(/\s*[,;|•]\s*/)) if (part.trim()) items.push(part.trim());
  });
  return items;
}

// ------------------------------------------------------------------
// The checks
// ------------------------------------------------------------------

export type SectionOrder = {
  status: "correct" | "fix" | "notChecked";
  note: string;
};

// One change to one bullet. "tense": the entry already ended but the
// bullet uses present tense. "weak": the bullet starts with a weak opener.
export type BulletFix =
  | { kind: "tense"; entry: string; ended: string; word: string; fix: string }
  // The entry is ongoing ("Present") but the bullet is in past tense.
  | { kind: "present"; entry: string; word: string; fix: string }
  | { kind: "weak"; entry: string; ended: string | null; quote: string };

export type CodeChecks = {
  // The sections code found, in the order they appear on the resume.
  sectionsFound: SectionKey[];
  // Used by the AI: an engineering student's experience entries, so it
  // can say whether they relate to the major.
  hasExperience: boolean;
  hasProjects: boolean;
  // Every bullet that needs a different verb (Dec 23: list each change,
  // not just the first one).
  bulletFixes: BulletFix[];
  // Experience entries whose location is on the right, where dates go.
  locationFixes: LocationFix[];
  // Items in the skills section that are roles or activities, not skills.
  notSkills: string[];
  // "Expected May 2026" when May 2026 has already passed (Dec 23).
  pastExpected: { quote: string; date: string } | null;
  // Experience and Projects entries with no dates.
  undated: { section: "experience" | "projects"; entries: string[] }[];
  gpa: { listed: boolean; value: number | null };
};

export function runCodeChecks(resumeText: string, today = new Date()): CodeChecks {
  const lines = resumeText.split("\n");
  const ranges = sectionRanges(lines, findHeadings(lines));

  // First heading of each kind, in resume order.
  const sectionsFound: SectionKey[] = [];
  for (const r of ranges) if (r.key !== "other" && !sectionsFound.includes(r.key)) sectionsFound.push(r.key);
  // No skills heading, but a "Technical Skills: ..." line: use that line's
  // place in the resume.
  if (!sectionsFound.includes("skills")) {
    const skillsLine = lines.findIndex((l) => /^\s*(?:technical|lab|key|computer)?\s*skills\s*:/i.test(l));
    if (skillsLine >= 0) {
      const after = ranges.filter((r) => r.key !== "other" && r.line < skillsLine).map((r) => r.key as SectionKey);
      const pos = after.length ? sectionsFound.indexOf(after[after.length - 1]) + 1 : 0;
      sectionsFound.splice(pos, 0, "skills");
    }
  }

  const nowMonth = today.getFullYear() * 12 + today.getMonth();
  const bulletFixes: BulletFix[] = [];
  const locationFixes: LocationFix[] = [];
  const undated: CodeChecks["undated"] = [];
  const missingBySection: Record<"experience" | "projects", string[]> = { experience: [], projects: [] };

  // Every section with entries: Experience, Projects, and the others
  // (Leadership, Activities, Volunteer...). Education and Skills have no
  // bullets to check.
  for (const r of ranges) {
    if (r.key === "education" || r.key === "skills") continue;
    if (r.key === "other" && /^(relevant )?coursework|^languages|^interests|^summary|^profile|^objective/i.test(r.text)) continue;
    for (const entry of readEntries(lines.slice(r.start, r.end))) {
      // Only entries with bullets are real entries (not a stray line).
      if (entry.bullets.length === 0) continue;
      const name = entryName(entry);
      // Locations: Experience and the sections like it (Leadership,
      // Volunteer...). Projects usually have no location.
      if (r.key !== "projects") {
        const loc = locationFix(entry);
        if (loc) locationFixes.push(loc);
      }
      const when = latestDate(entry.header.join(" "));
      // Dates: Experience and Projects entries must have them.
      if (when === null) {
        if (r.key === "experience" || r.key === "projects") missingBySection[r.key].push(name);
      }
      const ended = when !== null && when !== "ongoing" && when < nowMonth;
      for (const bullet of entry.bullets) {
        // A weak opener comes first: suggesting its past tense
        // ("Assist" -> "Assisted") would still be a weak opener.
        if (WEAK_BULLET.test(bullet)) {
          bulletFixes.push({ kind: "weak", entry: name, ended: ended ? monthName(when as number) : null, quote: opening(bullet) });
          continue;
        }
        // Ongoing (Dec 23): a role that's still going ("Present") uses
        // present tense, so "Developed" becomes "Develop".
        if (when === "ongoing") {
          const first = bullet.split(/\s+/)[0].replace(/[^A-Za-z]/g, "");
          const base = PAST_TO_BASE.get(first.toLowerCase());
          if (base) bulletFixes.push({ kind: "present", entry: name, word: first, fix: capitalize(base) });
        }
        // Tense: the entry ended before this month, but the bullet starts
        // with a present-tense verb ("Motivate", "Building").
        if (ended) {
          const first = bullet.split(/\s+/)[0].replace(/[^A-Za-z]/g, "");
          const base = presentTenseBase(first);
          if (base) {
            bulletFixes.push({ kind: "tense", entry: name, ended: monthName(when as number), word: first, fix: capitalize(pastTense(base)) });
          }
        }
      }
    }
  }
  for (const key of ["experience", "projects"] as const) {
    if (missingBySection[key].length) undated.push({ section: key, entries: missingBySection[key] });
  }

  const gpaMatch = resumeText.match(/\bG\.?P\.?A\.?\b[^0-9\n]{0,15}([0-4]\.\d{1,2})/i);
  const gpa = {
    listed: /\bG\.?P\.?A\.?\b|grade point average/i.test(resumeText),
    value: gpaMatch ? Number(gpaMatch[1]) : null,
  };

  return {
    sectionsFound,
    hasExperience: sectionsFound.includes("experience"),
    hasProjects: sectionsFound.includes("projects"),
    bulletFixes,
    locationFixes,
    notSkills: [...new Set(skillsItems(lines, ranges).filter((item) => NOT_A_SKILL.test(item)))],
    pastExpected: findPastExpected(resumeText, nowMonth),
    undated,
    gpa,
  };
}

// ------------------------------------------------------------------
// Notes for the student
// ------------------------------------------------------------------

// Section order (CPDI, Dec 23): Education, Skills, Experience, Projects.
// Engineering students put Projects before Experience, unless their
// experience is related to their major (then either order is fine).
export function sectionOrderNote(
  found: SectionKey[],
  { isEngineering, experienceRelated }: { isEngineering: boolean; experienceRelated: boolean }
): SectionOrder {
  if (found.length < 2) return { status: "notChecked", note: "" };

  const projectsFirst = isEngineering && !experienceRelated;
  const expected: SectionKey[] = projectsFirst
    ? ["education", "skills", "projects", "experience"]
    : ["education", "skills", "experience", "projects"];
  const target = expected.filter((k) => found.includes(k));
  // Related experience for an engineering student: Projects and Experience
  // can go in either order, so only the rest is compared.
  const flexible = isEngineering && experienceRelated;
  const comparable = (list: SectionKey[]) =>
    flexible ? list.map((k) => (k === "projects" ? "experience" : k)) : list;
  const inOrder = comparable(found).join() === comparable(target).join();

  const orderText =
    flexible && target.includes("projects") && target.includes("experience")
      ? `${target.filter((k) => k !== "projects" && k !== "experience").map((k) => SECTION_NAMES[k]).join(", ")}, then Experience and Projects in either order`
      : target.map((k) => SECTION_NAMES[k]).join(", ");
  // Only when it's the Projects/Experience order that's off.
  const engineeringNote =
    projectsFirst && found.includes("projects") && found.includes("experience") && found.indexOf("experience") < found.indexOf("projects")
    ? " As an engineering student, put Projects before Experience, since your projects show more of your engineering skills. Once you have experience in your field, like an internship or research, it can go first."
    : "";

  if (inOrder) {
    return {
      status: "correct",
      note: `Your sections are in the order employers expect: ${orderText}.${flexible && found.includes("projects") && found.includes("experience") ? " Your experience relates to your major, so it can go before or after Projects." : ""}`,
    };
  }

  // Quote the first section that's out of place.
  const firstWrong = found.findIndex((k, i) => comparable(found)[i] !== comparable(target)[i]);
  const shouldBe = target[firstWrong];
  const where = `Move ${SECTION_NAMES[shouldBe]} so it comes ${firstWrong === 0 ? "first" : `right after ${SECTION_NAMES[target[firstWrong - 1]]}`}.`;
  return {
    status: "fix",
    note: `Put your sections in this order: ${orderText}. ${where}${engineeringNote}`,
  };
}

// The intro sentence above the list of changes.
export function bulletFixesNote(fixes: BulletFix[]): string {
  const parts: string[] = [];
  if (fixes.some((f) => f.kind === "weak")) parts.push("some bullets start with a weak opener");
  if (fixes.some((f) => f.kind === "tense")) parts.push("some are for things that already ended, so they should be in past tense");
  if (fixes.some((f) => f.kind === "present")) parts.push("some are for things you're still doing, so they should be in present tense");
  const sentence = parts.length === 1 ? parts[0] : `${parts.slice(0, -1).join(", ")}, and ${parts[parts.length - 1]}`;
  return `${sentence.charAt(0).toUpperCase()}${sentence.slice(1)}. Here's exactly what to change:`;
}

// "Expected May 2026" (or "Anticipated", "Expected Graduation: May 2026")
// with a date before this month. A year alone ("Expected 2026") counts as
// December of that year, so it's only flagged once the year is over.
const EXPECTED_DATE = /\b(?:expected|anticipated|exp\.)\s*(?:graduation|grad\.?|date)?\s*:?\s*((?:[A-Za-z]{3,9}\.?,?\s+)?(?:'\d{2}|(?:19|20)\d{2}))\b/i;

function findPastExpected(text: string, nowMonth: number): CodeChecks["pastExpected"] {
  const m = text.match(EXPECTED_DATE);
  if (!m) return null;
  const when = latestDate(m[1]);
  if (when === null || when === "ongoing" || when >= nowMonth) return null;
  return { quote: m[0].replace(/\s+/g, " ").trim(), date: m[1].replace(/\s+/g, " ").trim() };
}

export function pastExpectedNote(p: NonNullable<CodeChecks["pastExpected"]>): string {
  return `Your Education section says "${p.quote}", but that date has passed. Check your graduation date: if you graduated, remove "Expected" and list just your graduation date, like "${p.date.replace(/^'/, "")}". If your graduation moved, update it to your new expected date.`;
}

export function pastExpectedStep(p: NonNullable<CodeChecks["pastExpected"]>): string {
  return `Check your graduation date: "${p.quote}" has passed. If you graduated, remove "Expected" and list just "${p.date.replace(/^'/, "")}".`;
}

// examples: a few skills employers in the student's field look for.
export function notSkillsNote(examples: string): string {
  return `Your skills section is only for abilities employers can use on the job, like ${examples}, or languages you speak. Roles and activities go in Experience, with dates and bullets. These aren't skills:`;
}

export function notSkillLine(item: string): string {
  return `"${item}" → this is a role or activity, not a skill. If it was a real role, move it to Experience with dates and bullets about what you did`;
}

export function locationFixesNote(): string {
  return 'Put each location right after the organization\'s name, like "The Braven Accelerator - New York, NY". The right side of the line is for your dates. Here\'s where to change it:';
}

export function locationFixLine(fix: LocationFix): string {
  if (fix.kind === "twice") return `${fix.entry} → "${fix.location}" is listed twice. Keep it once, right after the name, and put the dates on the right`;
  return `${fix.entry} → move "${fix.location}" next to the name: "${fix.entry} - ${fix.location}", and put the dates on the right`;
}

// One line per change, shown as a list under the note.
export function bulletFixLine(fix: BulletFix): string {
  if (fix.kind === "tense") return `${fix.entry} ended in ${fix.ended} → change "${fix.word}" to "${fix.fix}"`;
  if (fix.kind === "present") return `${fix.entry} is ongoing → change "${fix.word}" to "${fix.fix}"`;
  const verbs = fix.ended ? '"Managed", "Coordinated", or "Led"' : '"Manage", "Coordinate", or "Lead"';
  return `${fix.entry} → "${fix.quote}" starts with a weak opener. Start it with a strong verb, like ${verbs}`;
}

export function undatedNote(): string {
  return "Add dates to every entry, so employers know when you did it. Here's where they're missing:";
}

export function undatedLine(entry: string): string {
  return `${entry} → add dates, like "June 2026 – August 2026"`;
}

export function gpaNote(gpa: CodeChecks["gpa"]): string | null {
  if (!gpa.listed) return 'If your GPA is 3.0 or higher, list it in your Education section, like "GPA: 3.4".';
  if (gpa.value !== null && gpa.value < 3.0) return "You only need to list your GPA if it's 3.0 or higher.";
  return null;
}
