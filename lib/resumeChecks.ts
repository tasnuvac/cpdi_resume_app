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
  /^(?:relevant coursework|coursework|leadership|activities|affiliations|honors|awards|honors (?:&|and) awards|certifications|professional development|volunteer(?:ing)?(?: experience)?|languages|interests|publications|summary|profile|objective|references)\b[^\n]{0,25}$/i;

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
// bullets under it. A line after a bullet is that bullet's next line
// unless the bullet ended a sentence and this line starts with a capital.
type Entry = { header: string[]; bullets: string[] };

function readEntries(lines: string[]): Entry[] {
  const entries: Entry[] = [];
  let current: Entry | null = null;
  let lastWasBullet = false;
  for (const raw of lines) {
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
      const continues = !/[.!?;]$/.test(prev) || !/^[A-Z]/.test(line);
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
const ONGOING = /\b(present|current|now|ongoing)\b/i;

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
    .split(/\s*\|\s*|\s{3,}/)[0]
    .replace(MONTH_YEAR, "")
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
    "upgrade validate visualize volunteer write"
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

function capitalize(word: string): string {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

// ------------------------------------------------------------------
// The checks
// ------------------------------------------------------------------

export type SectionOrder = {
  status: "correct" | "fix" | "notChecked";
  note: string;
};

export type CodeChecks = {
  // The sections code found, in the order they appear on the resume.
  sectionsFound: SectionKey[];
  // Used by the AI: an engineering student's experience entries, so it
  // can say whether they relate to the major.
  hasExperience: boolean;
  hasProjects: boolean;
  // Bullets for something that already ended, written in present tense.
  tense: { entry: string; ended: string; word: string; fix: string } | null;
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
  let tense: CodeChecks["tense"] = null;
  const undated: CodeChecks["undated"] = [];

  for (const key of ["experience", "projects"] as const) {
    const missing: string[] = [];
    for (const r of ranges.filter((x) => x.key === key)) {
      const sectionLines = lines.slice(r.start, r.end);
      const entries = readEntries(sectionLines);
      for (const entry of entries) {
        // Only entries with bullets are real entries (not a stray line).
        if (entry.bullets.length === 0) continue;
        const headerText = entry.header.join(" ");
        const when = latestDate(headerText);
        if (when === null) {
          missing.push(entryName(entry));
          continue;
        }
        // Tense: the entry ended before this month, but a bullet starts
        // with a present-tense verb ("Generate", "Building").
        if (!tense && when !== "ongoing" && when < nowMonth) {
          for (const bullet of entry.bullets) {
            const first = bullet.split(/\s+/)[0].replace(/[^A-Za-z]/g, "");
            const base = presentTenseBase(first);
            if (base) {
              tense = { entry: entryName(entry), ended: monthName(when), word: first, fix: capitalize(pastTense(base)) };
              break;
            }
          }
        }
      }
    }
    if (missing.length) undated.push({ section: key, entries: missing });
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
    tense,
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
      note: `Your sections are in the CPDI order: ${orderText}.${flexible && found.includes("projects") && found.includes("experience") ? " Your experience relates to your major, so it can go before or after Projects." : ""}`,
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

export function tenseNote(tense: NonNullable<CodeChecks["tense"]>): string {
  return `Your "${tense.entry}" entry ended in ${tense.ended}, so its bullets should be in past tense. For example, change "${tense.word}" to "${tense.fix}".`;
}

export function undatedNote(entries: string[]): string {
  const list = entries.slice(0, 3).map((e) => `"${e}"`).join(", ");
  return `Add dates to every entry, like "June 2026 – August 2026", so employers know when you did it. ${entries.length === 1 ? "This one has" : "These have"} no dates: ${list}${entries.length > 3 ? ", and more" : ""}.`;
}

export function gpaNote(gpa: CodeChecks["gpa"]): string | null {
  if (!gpa.listed) return 'If your GPA is 3.0 or higher, list it in your Education section, like "GPA: 3.4".';
  if (gpa.value !== null && gpa.value < 3.0) return "You only need to list your GPA if it's 3.0 or higher.";
  return null;
}
