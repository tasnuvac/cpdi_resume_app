// When recruiters hire, by class year (CPDI, Dec 2 meeting). Shown to
// every student on the results page and in the coach summary download,
// with the student's own year highlighted and a message for that year.
//
// CPDI's points:
// - Tell everyone: don't wait to search for your internship. Recruiters
//   start in sophomore year.
// - Internship recruiting starts in junior year.
// - Juniors: graduation comes quick.
//
// Two things the code works out (Dec 3):
// - "You are here" comes from the class year on the form only.
// - Recruiting follows the calendar, not the student's semester. Summer
//   internships recruit from about August to April before that summer,
//   earliest in finance and consulting, and it varies by field. So the
//   stages say "junior year", the timing is explained in a note, and a
//   "Right now" line uses today's date. This also covers students who
//   started in the spring, transferred, or graduate in December.
//
// Sources checked Dec 3, 2026:
// - NACE (Sept 2025): about 70% of employers recruit interns in both fall
//   and spring; under two-thirds of offers come in fall and winter, more
//   than a third in spring and summer.
//   https://naceweb.org/talent-acquisition/trends-and-predictions/employers-continue-to-recruit-in-fall-but-adjust-timing-of-offers
// - Cornell Career Services, recruiting timeline by career pathway:
//   finance Jan-Jun (often a year ahead), consulting Jun-Nov, tech Jan-Apr
//   and Sep-Oct, engineering Oct-Feb, healthcare/science Oct-Mar,
//   nonprofit Nov-Apr, government Sep-Mar.
//   https://career.cornell.edu/resources/recruiting-timeline-by-career-pathways/
//
// Dec 17 (CPDI): name the season. Sophomores search and apply for summer
// internships in the fall; junior recruiting is in full swing in the
// fall; full-time job recruiting happens in the fall before graduation.
//
// To change the wording, edit this file only.

export type TimelineStage = {
  year: string; // matches the class year values on the form
  when: string;
  what: string;
};

export const RECRUITING_TIMELINE: TimelineStage[] = [
  {
    year: "Freshman",
    when: "Freshman year",
    what: "Build your foundation: join a club, start a project, and apply to the CPDI Internship Program.",
  },
  {
    year: "Sophomore",
    when: "Sophomore year",
    what: "Recruiters start looking for interns. Start searching and applying for summer internships in the fall.",
  },
  {
    year: "Junior",
    when: "Junior year",
    what: "Internship recruiting is in full swing in the fall. Have your resume ready before it starts.",
  },
  {
    year: "Senior",
    when: "Senior year",
    what: "Full-time job recruiting happens in the fall before you graduate. Apply early, since graduation comes quick.",
  },
];

// The message at the top of the timeline, for the student's own year.
const YEAR_MESSAGES: Record<string, string> = {
  Freshman: "Don't wait to start searching for your internship. Recruiters start as early as sophomore year, and summer internships recruit in the fall.",
  Sophomore: "Don't wait to start searching for your internship. Recruiters start this year: search and apply for summer internships in the fall.",
  Junior: "Internship recruiting is in full swing in the fall of junior year, and graduation comes quick. Start applying now.",
  Senior: "Full-time job recruiting happens in the fall before you graduate. Start your job search now if you haven't already.",
};

export function getTimelineMessage(classYear: string): string {
  return YEAR_MESSAGES[classYear] ?? YEAR_MESSAGES.Freshman;
}

// How recruiting timing works, for everyone, including students who
// aren't on a fall-to-spring schedule.
export const TIMING_NOTE =
  "Recruiting for summer internships runs from about August to April before that summer. Finance and consulting start earliest, sometimes a year ahead, so check your field. " +
  "Go by the calendar, not your class year: start applying the fall before the summer you want to intern. This matters if you started in the spring, transferred, or graduate in December.";

// "Right now" line, from today's date. Month numbers: 0 = January.
export function getRightNowMessage(today: Date = new Date()): string {
  const month = today.getMonth();
  if (month >= 7 && month <= 10) {
    // August to November
    return "It's fall recruiting season: many companies are hiring for next summer's internships now.";
  }
  if (month === 11 || month <= 1) {
    // December to February
    return "Many summer internships are still hiring, but some, especially in finance and consulting, have closed. Apply now.";
  }
  if (month >= 2 && month <= 4) {
    // March to May
    return "Many employers still hire summer interns in the spring, so keep applying. Some finance programs are already recruiting for next year.";
  }
  // June and July
  return "Fall recruiting starts soon, usually in August, and some finance and consulting programs are already open. Get your resume ready now.";
}