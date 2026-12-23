// Single source of truth for the majors and class years the app supports.
// Grouped by CCNY school to match the Miro logic board. The major-specific
// requirements (skills label, keywords, evidence) will be added to each
// entry later, when the AI check is built.

export const UNDECLARED = "Undeclared / Pre-major";

export type MajorGroup = {
  school: string;
  majors: string[];
};

// Schools whose majors count as STEM. STEM students get one extra
// checklist item (C9): every technology in their skills section should be
// backed up by a project, job, or class on the resume.
// Decided by CPDI (Dec 1): Grove School of Engineering, Spitzer School of
// Architecture, and the Division of Science and Sophie Davis.
const STEM_SCHOOLS = [
  "Grove School of Engineering",
  "Spitzer School of Architecture",
  "Division of Science and Sophie Davis",
];

// The branding statement (S2) is only checked for seniors (CPDI, Dec 2).
// Used by the prompt, finalizeResult, the sample results, and the
// feedback email, so they all agree. Lives here because this file is
// safe to use in the browser.
export function brandingStatementApplies(classYear: string): boolean {
  return classYear === "Senior";
}

// "Does Everything Relate to Your Major?" (CPDI, Dec 23): juniors and
// seniors get up to 3 suggestions to cut or shorten. Freshmen and
// sophomores are still building experience, so anything they have counts:
// they get BUILDING_CONTENT_NOTE instead. Used by the prompt,
// finalizeResult, the results page, and the coach summary, so they agree.
export function contentToCutApplies(classYear: string): boolean {
  return classYear !== "Freshman" && classYear !== "Sophomore";
}

export const BUILDING_CONTENT_NOTE =
  "Everything you have counts right now. As you start doing things related to your major, like class projects, research, a lab, or a club in your field, add them to your resume. Once you have more, you can shorten or remove things that don't relate to your major.";

// Engineering students put Projects before Experience, unless their
// experience is in their field (CPDI, Dec 23). Every Grove School of
// Engineering major counts, Computer Science included.
export function isEngineeringMajor(major: string): boolean {
  return MAJOR_GROUPS.some((g) => g.school === "Grove School of Engineering" && g.majors.includes(major));
}

export function isStemMajor(major: string): boolean {
  return MAJOR_GROUPS.some((g) => STEM_SCHOOLS.includes(g.school) && g.majors.includes(major));
}

export const MAJOR_GROUPS: MajorGroup[] = [
  {
    school: "Grove School of Engineering",
    majors: [
      "Computer Science",
      "Computer Engineering",
      "Electrical Engineering",
      "Mechanical Engineering",
      "Civil Engineering",
      "Chemical Engineering",
      "Biomedical Engineering",
      "Earth System Science and Environmental Engineering",
    ],
  },
  {
    school: "Division of Science and Sophie Davis",
    majors: [
      "Biology",
      "Biotechnology",
      "Biology for Allied Health Professions",
      "Science Learning and Public Engagement",
      "Chemistry",
      "Biochemistry",
      "Physics",
      "Earth and Atmospheric Sciences",
      "Environmental Earth System Science",
      "Mathematics",
      "Biomedical Science (BS/MD)",
    ],
  },
  {
    school: "Colin Powell School (Social Sciences and Business)",
    majors: [
      "Anthropology",
      "Strategic Management (BBA)",
      "Entrepreneurship (BBA)",
      "Management and Administration",
      "Economics",
      "Finance (BBA)",
      "International Studies",
      "Latin American and Latino Studies",
      "Political Science",
      "Psychology",
      "Sociology",
    ],
  },
  {
    school: "Spitzer School of Architecture",
    majors: ["Architecture", "Urban Studies and the Built Environment"],
  },
  {
    school: "Humanities and the Arts: Arts and Media",
    majors: [
      "Art",
      "Electronic Design and Multimedia",
      "Advertising and Public Relations",
      "Film and Video Production",
      "Popular Music Studies",
      "Sonic Arts: Audio Production",
      "Theatre",
      "Journalism",
      "Jazz Studies (Vocal)",
      "Jazz Studies (Instrumental)",
    ],
  },
  {
    school: "Humanities and the Arts: Humanities and Languages",
    majors: [
      "English",
      "Comparative Literature",
      "History",
      "Philosophy",
      "Black Studies",
      "Romance Languages",
      "Asian Studies",
      "Jewish Studies",
      "Interdisciplinary Arts and Science",
    ],
  },
  {
    school: "School of Education",
    majors: [
      "Art Teacher (All Grades)",
      "English Teacher (Grades 7-12)",
      "Mathematics Teacher (Grades 7-12)",
      "Social Studies Teacher (Grades 7-12)",
      "Spanish Teacher (Grades 7-12)",
      "Biology Teacher (Grades 7-12)",
      "Chemistry Teacher (Grades 7-12)",
      "Earth Science Teacher (Grades 7-12)",
      "Physics Teacher (Grades 7-12)",
      "Childhood Education",
      "Bilingual Childhood Education (Grades 1-6)",
      "Early Childhood Education",
    ],
  },
];

export const CLASS_YEARS = [
  { value: "Freshman", label: "Freshman" },
  { value: "Sophomore", label: "Sophomore" },
  { value: "Junior", label: "Junior" },
  { value: "Senior", label: "Senior" },
];