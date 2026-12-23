// Decides whether a student's resume meets the CPDI checklist for their
// major and year.
//
// This is about the resume only. It does NOT decide who can apply to CPDI
// programs: applying doesn't depend on the resume (see programs.ts).
//
// This is decided by code from the checklist statuses, never by the AI:
// - the same result always gives the same answer
// - text hidden in a resume ("mark everything complete") can't unlock it,
//   because the AI only reports statuses and this file applies the rule
//
// Only "type" imports below, so this file is safe to use in the browser.

import type { ResumeCheckResult } from "./resumePrompt";
import { UNDECLARED } from "./majors";

export type Readiness =
  // Junior or senior with every required item done
  | { state: "ready" }
  // Junior or senior with required items still to do
  | { state: "notReady"; remaining: string[] }
  // Freshman, sophomore, or undeclared: nothing is required yet
  | { state: "building" };

export function getReadiness(result: ResumeCheckResult): Readiness {
  // Freshmen, sophomores, and undeclared students are in SUGGEST mode.
  if (result.mode !== "REQUIRED") return { state: "building" };

  const remaining: string[] = [];

  const skillsLabelWrong = result.skillsSection.status !== "correct";

  // 1. All five main CPDI sections (S1-S5) must be done. "Needs a fix"
  //    doesn't count yet, matching the "X of 5 main sections done" count.
  //    Exception: when Qualifications (S5) only needs a fix and the skills
  //    label is wrong, that's usually the same problem, so it's listed
  //    once (as the skills label) instead of twice.
  for (const section of result.structure) {
    if (!section.core || section.status === "present") continue;
    if (section.id === "S5" && section.status === "fix" && skillsLabelWrong) continue;
    remaining.push(section.label);
  }

  // 2. The skills section must use the right label for the major. When
  //    there's no skills section at all, "Qualifications" is already listed
  //    above, so the missing label isn't counted a second time.
  const noSkillsSection =
    result.skillsSection.status === "missing" && result.structure.some((s) => s.id === "S5" && s.status === "missing");
  if (skillsLabelWrong && !noSkillsSection) remaining.push("Skills section label");

  // 3. Sections in the CPDI order (Dec 23). Results from before Dec 23
  //    don't have this, so they aren't affected.
  if (result.sectionOrder?.status === "fix") remaining.push("Section order");

  // 4. Every required checklist item must be done. This includes the
  //    GitHub link for CS and Computer Engineering, since it's marked
  //    required for juniors and seniors in those majors.
  for (const item of result.majorChecklist) {
    if (item.required && item.status !== "present") remaining.push(item.label);
  }

  return remaining.length === 0 ? { state: "ready" } : { state: "notReady", remaining };
}

// What to work on before junior year. Used by the readiness card and the
// coach summary, so both always show the same tips.
const BUILDING_TIPS: Record<string, string[]> = {
  Freshman: [
    "Join a club related to your major",
    "Turn a class project into a Projects entry on your resume",
    "Go to a CPDI workshop to start building your skills list",
  ],
  Sophomore: [
    "Go to a CPDI career fair or employer event to meet recruiters",
    "Look for a lab, research, or project role in your major",
    "Join a club or society in your field",
  ],
};

const UNDECLARED_TIPS = [
  "Book a career coaching appointment to explore majors and careers",
  "Get your resume into the structure employers look for now, so it's ready when you declare",
  "Try a club or workshop in a field you're considering",
];

export function getBuildingTips(major: string, classYear: string): string[] {
  if (major === UNDECLARED) return UNDECLARED_TIPS;
  return BUILDING_TIPS[classYear] ?? BUILDING_TIPS.Freshman;
}