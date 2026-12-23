"use client";

import { useEffect, useRef, useState } from "react";
import type { ResumeCheckResult } from "../../lib/resumePrompt";
import { compareProgress, decodeProgress, saveLastCode, type ProgressChange } from "../../lib/progressCode";

// Two pieces of the progress tracker on the results page:
// - ProgressCodeChip: this check's code, small, right under "Your Results",
//   with a Copy button. Always shown.
// - ProgressCard: "Your Progress", what improved since last time. Only
//   shown when the student pasted a code from an earlier check.

export function ProgressCodeChip({ code }: { code: string | null }) {
  const [copied, setCopied] = useState(false);
  const codeRef = useRef<HTMLElement>(null);

  // Remember this code on this device, so the upload page can offer it
  // next time. Only a convenience: the student can always paste it.
  useEffect(() => {
    if (code) saveLastCode(code);
  }, [code]);

  if (!code) return null;

  async function copyCode() {
    try {
      await navigator.clipboard.writeText(code!);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked: select the code so the student can copy it.
      const el = codeRef.current;
      const selection = window.getSelection();
      if (el && selection) {
        const range = document.createRange();
        range.selectNodeContents(el);
        selection.removeAllRanges();
        selection.addRange(range);
      }
    }
  }

  return (
    <div className="mt-3">
      <div className="inline-flex max-w-full flex-wrap items-center gap-x-3 gap-y-1.5 rounded-xl bg-white px-4 py-2 text-sm ring-1 ring-[#EAE6F5]">
        <span className="font-bold text-[#5B5468]">Progress code</span>
        <code ref={codeRef} className="font-mono font-bold tracking-wider text-[#1A1523]">
          {code}
        </code>
        <button
          type="button"
          onClick={copyCode}
          className="rounded-full bg-[#7C5CDB] px-3 py-0.5 text-xs font-bold text-white transition hover:bg-[#6B4CC7]"
        >
          {copied ? "✓ Copied" : "Copy"}
        </button>
      </div>
      <p className="mt-1.5 text-xs text-[#9B96A8]">
        Save this code and paste it next time to see what improved. It holds no name or resume text, and we don&apos;t store it.
      </p>
    </div>
  );
}

export default function ProgressCard({ result, major, classYear, previousCode }: {
  result: ResumeCheckResult;
  major: string;
  classYear: string;
  previousCode: string;
}) {
  const previous = previousCode.trim() ? decodeProgress(previousCode) : null;
  if (!previous) return null;
  const comparison = compareProgress(previous, result, major, classYear);

  return (
    <section className="rounded-2xl bg-white p-6 shadow-sm md:p-8">
      <h2 className="text-xl font-bold text-[#1A1523]">Your Progress</h2>
      <Comparison comparison={comparison} classYear={classYear} />
    </section>
  );
}

function Comparison({ comparison, classYear }: {
  comparison: ReturnType<typeof compareProgress>;
  classYear: string;
}) {
  const { since, improved, needsAttention, newlyRequired, majorChanged } = comparison;
  const date = since.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  const n = improved.length;
  const nothingChanged = n === 0 && needsAttention.length === 0 && newlyRequired.length === 0;

  return (
    <div className="mt-2">
      <p className="text-2xl font-extrabold text-[#1A1523]">
        {nothingChanged
          ? `No changes since ${date}`
          : n > 0
            ? `🎉 ${n} ${n === 1 ? "item" : "items"} improved since ${date}`
            : `Since ${date}`}
      </p>

      {majorChanged && (
        <p className="mt-1 text-sm text-[#9B96A8]">
          Your major changed since that check, so we compared your resume structure only.
        </p>
      )}
      {nothingChanged && (
        <p className="mt-1 text-sm text-[#5B5468]">Your next steps below show where to start.</p>
      )}

      <ChangeList title="IMPROVED" items={improved} chip="bg-[#EAF7EE] text-[#2F9E5B]" />
      <ChangeList
        title={`NEW FOR ${classYear.toUpperCase()} YEAR`}
        note="These were suggestions before. Now they're required for your class year."
        items={newlyRequired}
        chip="bg-[#F3EFFC] text-[#7C5CDB]"
      />
      <ChangeList
        title="NEEDS ANOTHER LOOK"
        note="If you didn't change one of these, it may have been read differently this time. Check the note for it below."
        items={needsAttention}
        chip="bg-[#FBF0E3] text-[#B4711F]"
      />
    </div>
  );
}

function ChangeList({ title, note, items, chip }: {
  title: string;
  note?: string;
  items: ProgressChange[];
  chip: string;
}) {
  if (items.length === 0) return null;
  return (
    <div className="mt-4">
      <p className="text-xs font-bold tracking-wide text-[#5B5468]">{title}</p>
      {note && <p className="mt-0.5 text-xs text-[#9B96A8]">{note}</p>}
      <ul className="mt-2 flex flex-wrap gap-2">
        {items.map((item) => (
          <li key={item.label} className={`rounded-full px-3 py-1.5 text-sm font-bold ${chip}`}>
            {item.label}: {item.from} → {item.to}
          </li>
        ))}
      </ul>
    </div>
  );
}