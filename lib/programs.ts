// The CPDI programs a student can apply to, and who sees which one.
// The results page, the coach summary download, and the More Services
// window all read from here, so the wording is always the same.
//
// Rules from CPDI (Dec 1 meeting):
// - Internship Program: open to every student, freshmen included. Apply
//   as soon as possible. Applying does NOT depend on the resume check.
// - Senior Recruitment Program: upper juniors and above.
//
// TODO (waiting on Devika): what counts as an "upper junior". The form
// only has Freshman/Sophomore/Junior/Senior, so for now every junior
// sees Senior Recruitment. To change who sees it, edit
// SENIOR_RECRUITMENT_YEARS below.

import { CPDI_LINKS } from "./cpdiLinks";

export type CpdiProgram = {
  id: "internship" | "seniorRecruitment";
  title: string;
  audience: string;
  description: string;
  // Shown next to the button: the button opens the sign-in page, so
  // students also need to know to log in and apply there (CPDI, Dec 2).
  howToApply: string;
  actionLabel: string;
  href: string;
};

export const INTERNSHIP_PROGRAM: CpdiProgram = {
  id: "internship",
  title: "CPDI Internship Program",
  audience: "Open to every student, freshmen included",
  description:
    "Apply as soon as you can. Applying doesn't depend on your resume, so you don't need to finish your resume fixes first. " +
    "The program submits your resume to CPDI's employer network, gives you personalized internship referrals, and a letter of recommendation when you complete it.",
  howToApply: "Log into your CCNY Career Connections account to apply.",
  actionLabel: "Apply to the Internship Program",
  href: CPDI_LINKS.internshipProgram,
};

export const SENIOR_RECRUITMENT_PROGRAM: CpdiProgram = {
  id: "seniorRecruitment",
  title: "CPDI Senior Recruitment Program",
  audience: "For upper juniors and seniors",
  description:
    "Apply now if you're an upper junior or above. " +
    "Strengthen your resume, cover letter, and LinkedIn, build interview skills, and get referred directly to employers hiring now.",
  howToApply: "Log into your CCNY Career Connections account to apply.",
  actionLabel: "Apply to Senior Recruitment",
  href: CPDI_LINKS.seniorRecruitment,
};

// Class years that see the Senior Recruitment Program.
const SENIOR_RECRUITMENT_YEARS = ["Junior", "Senior"];

// Every student gets the Internship Program. Upper years also get Senior
// Recruitment. The resume result is not an input on purpose: neither
// program depends on how the resume check went.
export function getPrograms(classYear: string): CpdiProgram[] {
  const programs = [INTERNSHIP_PROGRAM];
  if (SENIOR_RECRUITMENT_YEARS.includes(classYear)) programs.push(SENIOR_RECRUITMENT_PROGRAM);
  return programs;
}