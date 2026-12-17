"use client";

import { FEEDBACK_BOX_ID } from "./feedbackBox";

// The "Feedback" button that stays on screen while the student scrolls.
// It scrolls down to the feedback box on the page (feedbackBox.tsx), so
// there's one feedback form, reachable from anywhere on the page.
// On a phone it's a small button in the bottom-right corner, so it doesn't
// cover the page. From tablet width up it's the tab on the left edge.
export default function FeedbackTab() {
  function goToFeedbackBox() {
    const box = document.getElementById(FEEDBACK_BOX_ID);
    if (!box) return;
    box.scrollIntoView({ behavior: "smooth", block: "start" });
    // Move keyboard focus to the first face, so keyboard and screen reader
    // users land in the box too.
    box.querySelector<HTMLButtonElement>("button")?.focus({ preventScroll: true });
  }

  return (
    <button
      type="button"
      onClick={goToFeedbackBox}
      aria-label="Go to the feedback box"
      className="fixed bottom-4 right-4 z-40 flex items-center gap-2 rounded-full bg-[#7C5CDB] px-4 py-3 text-sm font-bold text-white shadow-lg transition hover:bg-[#6B4CC7] md:bottom-auto md:left-0 md:right-auto md:top-1/2 md:-translate-y-1/2 md:rounded-l-none md:rounded-r-2xl md:px-3 md:py-5 md:hover:px-4"
    >
      <span aria-hidden="true" className="text-base">
        💬
      </span>
      <span className="tracking-wide md:[writing-mode:vertical-rl]">Feedback</span>
    </button>
  );
}
