import type { ResumeCheckResult } from "../../lib/resumePrompt";
import { getBuildingTips, getReadiness } from "../../lib/readiness";
import { CPDI_LINKS } from "../../lib/cpdiLinks";
import { UNDECLARED } from "../../lib/majors";

// The card at the top of the results page that tells each student how
// their resume is doing against the CPDI checklist. Three versions:
// - ready:    junior/senior with every required item done
// - notReady: junior/senior with items left → what's left, plus coaching
// - building: freshman/sophomore/undeclared → what to build this year
//
// This card does NOT decide who can apply to CPDI programs. Applying
// doesn't depend on the resume, so the programs have their own card
// (programsCard.tsx) that every student sees.
//
// Wording says "meets the CPDI checklist", not "guaranteed ready".

export default function ReadinessCard({ result, major, classYear }: {
  result: ResumeCheckResult;
  major: string;
  classYear: string;
}) {
  const readiness = getReadiness(result);

  if (readiness.state === "ready") {
    return (
      <section className="rounded-2xl border-2 border-[#2F9E5B] bg-[#EAF7EE] p-6 md:p-8">
        <p className="text-xs font-bold tracking-wide text-[#2F9E5B]">🎉 CHECKLIST COMPLETE</p>
        <h2 className="mt-2 text-2xl font-extrabold text-[#1A1523]">
          Your resume meets the CPDI checklist
        </h2>
        <p className="mt-2 text-base text-[#5B5468]">
          Every required item for {classYear.toLowerCase()}s in {major} is done. A CPDI career coach can give it a final review before you send it to employers.
        </p>
        <a
          href={CPDI_LINKS.bookCoaching}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#2F9E5B] px-6 py-3 text-base font-bold text-white transition hover:bg-[#268A4E]"
        >
          Book a career coaching appointment <span aria-hidden="true">→</span>
        </a>
      </section>
    );
  }

  if (readiness.state === "notReady") {
    const count = readiness.remaining.length;
    return (
      <section className="rounded-2xl border-2 border-[#F0D3AE] bg-[#FBF0E3] p-6 md:p-8">
        <p className="text-xs font-bold tracking-wide text-[#B4711F]">ALMOST THERE</p>
        <h2 className="mt-2 text-2xl font-extrabold text-[#1A1523]">
          {count} required {count === 1 ? "item" : "items"} left on your resume
        </h2>
        <p className="mt-2 text-base text-[#5B5468]">
          Finish these and check again. The details for each are in the checklists below.
        </p>
        <ul className="mt-4 flex flex-wrap gap-2">
          {readiness.remaining.map((label) => (
            <li key={label} className="rounded-full bg-white px-3 py-1.5 text-sm font-bold text-[#B4711F]">
              {label}
            </li>
          ))}
        </ul>
        <a
          href={CPDI_LINKS.bookCoaching}
          target="_blank"
          rel="noopener noreferrer"
          className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#B4711F] px-6 py-3 text-base font-bold text-white transition hover:bg-[#9C611A]"
        >
          Get help from a CPDI career coach <span aria-hidden="true">→</span>
        </a>
      </section>
    );
  }

  // building: freshman, sophomore, or undeclared
  // Freshmen look ahead to sophomore year (when recruiters start);
  // sophomores look ahead to junior year (when items become required).
  const isUndeclared = major === UNDECLARED;
  const isFreshman = classYear === "Freshman";
  const tips = getBuildingTips(major, classYear);
  return (
    <section className="rounded-2xl border-2 border-[#D9D2F0] bg-[#F3EFFC] p-6 md:p-8">
      <p className="text-xs font-bold tracking-wide text-[#7C5CDB]">WHAT TO BUILD THIS YEAR</p>
      <h2 className="mt-2 text-2xl font-extrabold text-[#1A1523]">
        {isUndeclared
          ? "Build a strong foundation while you explore"
          : isFreshman
            ? "Set yourself up for sophomore year"
            : "Set yourself up for junior year"}
      </h2>
      <p className="mt-2 text-base text-[#5B5468]">
        {isUndeclared
          ? "Nothing on your checklist is required while you're undeclared. Start with these:"
          : isFreshman
            ? "Nothing on your checklist is required yet. Recruiters start looking in sophomore year, so start now:"
            : "Nothing on your checklist is required yet. Junior year is when internships expect these, so start now:"}
      </p>
      <ul className="mt-4 space-y-2">
        {tips.map((tip) => (
          <li key={tip} className="flex gap-2 text-sm text-[#1A1523]">
            <span className="text-[#7C5CDB]" aria-hidden="true">→</span>
            <span>{tip}</span>
          </li>
        ))}
      </ul>
      <a
        href={CPDI_LINKS.bookCoaching}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-5 inline-flex items-center gap-2 rounded-full bg-[#7C5CDB] px-6 py-3 text-base font-bold text-white transition hover:bg-[#6B4CC7]"
      >
        Talk to a CPDI career coach <span aria-hidden="true">→</span>
      </a>
    </section>
  );
}