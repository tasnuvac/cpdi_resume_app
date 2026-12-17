"use client";

import { useState } from "react";

// Feedback box on the results page (CPDI, Dec 17: the side tab was easy
// to miss). It sits right after the last results card, when the student
// has read everything and is most likely to answer. To keep it quick:
// - the comment box is always there, so a student can just write
// - a face alone, a comment alone, or both can be sent
// - the comment question changes with the face, so it's easy to answer
//
// Sends to /api/submit-app-feedback, which emails CPDI. progressCode is
// this check's results in code form (no resume text, no name), so the
// email can show what the student was shown.

export const FEEDBACK_BOX_ID = "feedback";

const SMILEYS = [
  { rating: 1, emoji: "😞", label: "Not helpful" },
  { rating: 2, emoji: "🙁", label: "A little helpful" },
  { rating: 3, emoji: "😐", label: "Okay" },
  { rating: 4, emoji: "🙂", label: "Helpful" },
  { rating: 5, emoji: "😄", label: "Very helpful" },
];

// The comment prompt changes with the rating, so the student knows what
// kind of answer helps.
function commentPrompt(rating: number | null): string {
  if (rating === null) return "Tell us what you think: what helped, or what was confusing? (optional)";
  if (rating <= 2) return "What was wrong or confusing? (optional)";
  if (rating === 3) return "What would have made it more helpful? (optional)";
  return "What helped the most? Anything we should add? (optional)";
}

export default function FeedbackBox({ progressCode }: { progressCode?: string | null }) {
  const [rating, setRating] = useState<number | null>(null);
  const [comment, setComment] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit() {
    if (!rating && !comment.trim()) return;
    setSubmitting(true);
    setError(null);
    try {
      const res = await fetch("/api/submit-app-feedback", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rating, comment, progressCode }),
      });
      if (!res.ok) throw new Error("Failed to submit");
      setSubmitted(true);
    } catch {
      setError("Something went wrong. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  if (submitted) {
    return (
      <section
        id={FEEDBACK_BOX_ID}
        className="scroll-mt-6 rounded-2xl border-2 border-[#2F9E5B] bg-[#EAF7EE] p-6 md:p-8"
      >
        <h2 className="text-xl font-bold text-[#1A1523]">Thank you!</h2>
        <p className="mt-1 text-base text-[#5B5468]">
          CPDI reads every response. Your feedback helps make this tool better for other CCNY students.
        </p>
      </section>
    );
  }

  return (
    <section
      id={FEEDBACK_BOX_ID}
      aria-labelledby="feedbackBoxTitle"
      className="scroll-mt-6 rounded-2xl border-2 border-[#D9D2F0] bg-white p-6 shadow-sm md:p-8"
    >
      <p className="text-xs font-bold tracking-wide text-[#7C5CDB]">HELP US MAKE THIS APPLICATION BETTER</p>
      <h2 id="feedbackBoxTitle" className="mt-1 text-xl font-bold text-[#1A1523]">
        Was this resume check helpful?
      </h2>
      <p className="mt-1 text-sm text-[#5B5468]">
        This tool is new, and CPDI reads every response. Pick a face, write a comment, or both.
      </p>

      <div className="mt-5 grid grid-cols-5 gap-1.5 sm:flex sm:gap-3" role="radiogroup" aria-label="How helpful was this check?">
        {SMILEYS.map(({ rating: r, emoji, label }) => {
          const selected = rating === r;
          return (
            <button
              key={r}
              type="button"
              role="radio"
              aria-checked={selected}
              // Clicking the selected face again clears it.
              onClick={() => setRating(selected ? null : r)}
              className={`flex flex-col items-center gap-1 rounded-xl px-0.5 py-2.5 transition sm:w-20 sm:px-1 ${
                selected
                  ? "bg-[#7C5CDB] text-white ring-2 ring-[#7C5CDB] ring-offset-2"
                  : "bg-[#F3EFFC] text-[#5B5468] hover:bg-[#EDE7FB]"
              }`}
            >
              <span aria-hidden="true" className="text-2xl sm:text-3xl">
                {emoji}
              </span>
              <span className="text-center text-[10px] font-bold leading-tight sm:text-[11px]">{label}</span>
            </button>
          );
        })}
      </div>

      <div className="mt-5">
        <label htmlFor="feedbackComment" className="text-sm font-bold text-[#1A1523]">
          {commentPrompt(rating)}
        </label>
        <textarea
          id="feedbackComment"
          value={comment}
          onChange={(e) => setComment(e.target.value)}
          maxLength={2000}
          className="mt-2 h-24 w-full resize-none rounded-xl border border-[#EAE6F5] bg-[#FBFAF8] p-3 text-sm text-[#1A1523] placeholder:text-[#9B96A8] focus:outline-none focus:ring-2 focus:ring-[#7C5CDB]"
        />
        {error && <p className="mt-2 text-sm text-[#B4711F]">{error}</p>}
        <button
          type="button"
          onClick={handleSubmit}
          disabled={submitting || (!rating && !comment.trim())}
          className="mt-3 rounded-full bg-[#7C5CDB] px-6 py-3 text-sm font-bold text-white transition hover:bg-[#6B4CC7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {submitting ? "Sending..." : "Send feedback"}
        </button>
        <p className="mt-2 text-xs text-[#9B96A8]">
          This form only sends your rating, your comment, and this check&apos;s results, not your name or your resume.
        </p>
      </div>
    </section>
  );
}
