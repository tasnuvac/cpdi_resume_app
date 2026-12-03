import { RECRUITING_TIMELINE, TIMING_NOTE, getRightNowMessage, getTimelineMessage } from "../../lib/recruitingTimeline";

// "When recruiters hire" on the results page. Every student sees the full
// timeline, with their own year highlighted, so they know what's coming.

export default function RecruitingTimelineCard({ classYear }: { classYear: string }) {
  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
      <p className="text-xs font-bold tracking-wide text-[#7C5CDB]">DON&apos;T WAIT</p>
      <h2 className="mt-2 text-xl font-bold text-[#1A1523]">When recruiters hire</h2>
      <div className="mt-2 rounded-xl bg-[#F3EFFC] p-4 text-sm text-[#1A1523]">
        <p className="font-bold">{getTimelineMessage(classYear)}</p>
        <p className="mt-1">
          <span className="font-bold text-[#7C5CDB]">Right now: </span>
          {getRightNowMessage()}
        </p>
      </div>

      <ol className="mt-5 grid gap-3 md:grid-cols-4">
        {RECRUITING_TIMELINE.map((stage, i) => {
          const isYou = stage.year === classYear;
          return (
            <li
              key={stage.year}
              className={`rounded-xl border p-4 ${isYou ? "border-[#7C5CDB] bg-[#F3EFFC]" : "border-[#EAE6F5]"}`}
            >
              <div className="flex items-center gap-2">
                <span
                  className={`flex h-6 w-6 flex-none items-center justify-center rounded-full text-xs font-bold ${
                    isYou ? "bg-[#7C5CDB] text-white" : "bg-[#F1EFF4] text-[#9B96A8]"
                  }`}
                >
                  {i + 1}
                </span>
                <p className="text-sm font-bold text-[#1A1523]">{stage.when}</p>
              </div>
              {isYou && <p className="mt-2 text-xs font-bold tracking-wide text-[#7C5CDB]">YOU ARE HERE</p>}
              <p className="mt-2 text-sm text-[#5B5468]">{stage.what}</p>
            </li>
          );
        })}
      </ol>
      <p className="mt-4 text-xs text-[#5B5468]">
        <span className="font-bold">Not on a fall-to-spring schedule? </span>
        {TIMING_NOTE}
      </p>
    </section>
  );
}