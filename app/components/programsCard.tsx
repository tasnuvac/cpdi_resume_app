import { getPrograms } from "../../lib/programs";

// "CPDI programs you can apply to" on the results page. Shown to every
// student, whatever their resume result: applying to these programs
// doesn't depend on the resume check.

export default function ProgramsCard({ classYear }: { classYear: string }) {
  const programs = getPrograms(classYear);

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
      <p className="text-xs font-bold tracking-wide text-[#7C5CDB]">APPLY NOW</p>
      <h2 className="mt-2 text-xl font-bold text-[#1A1523]">CPDI programs you can apply to</h2>
      <p className="mt-1 text-sm text-[#9B96A8]">
        You don&apos;t need to finish your resume first. Apply as soon as you can.
      </p>

      <div className={`mt-5 grid gap-4 ${programs.length > 1 ? "md:grid-cols-2" : ""}`}>
        {programs.map((p) => (
          <div key={p.id} className="flex flex-col rounded-xl border border-[#EAE6F5] p-5">
            <p className="text-base font-bold text-[#1A1523]">{p.title}</p>
            <p className="mt-0.5 text-xs italic text-[#9B96A8]">{p.audience}</p>
            <p className="mt-2 flex-1 text-sm text-[#5B5468]">{p.description}</p>
            <p className="mt-3 text-sm font-bold text-[#1A1523]">{p.howToApply}</p>
            <a
              href={p.href}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 self-start rounded-full bg-[#7C5CDB] px-5 py-2.5 text-sm font-bold text-white transition hover:bg-[#6B4CC7]"
            >
              {p.actionLabel} <span aria-hidden="true">→</span>
            </a>
          </div>
        ))}
      </div>
    </section>
  );
}