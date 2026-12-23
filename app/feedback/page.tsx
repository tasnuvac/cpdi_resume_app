"use client";

import Image from "next/image";
import Link from "next/link";
import ErrorModal from "../components/errorModal";
import MoreServicesButton from "../components/moreServicesButton";
import ReadinessCard from "../components/readinessCard";
import ProgramsCard from "../components/programsCard";
import RecruitingTimelineCard from "../components/recruitingTimelineCard";
import FeedbackTab from "../components/feedbackTab";
import FeedbackBox from "../components/feedbackBox";
import CoachSummary from "../components/coachSummary";
import ProgressCard, { ProgressCodeChip } from "../components/progressCard";
import { encodeProgress } from "../../lib/progressCode";
import { CPDI_LINKS } from "../../lib/cpdiLinks";
import { USE_MOCK_RESULTS } from "../../lib/mockResult";
import { useResumeContext } from "../context/ResumeContext";
import {
  FormattingCard,
  MajorChecklistCard,
  ContentToCutCard,
  NextStepsCard,
  SpellingCard,
  StructureCard,
  SummaryCard,
} from "../components/resultSections";

// Shows the "Sample results" label only while testing with mock results.
const SHOW_SAMPLE_LABEL = USE_MOCK_RESULTS;

export default function FeedbackPage() {
  const { result, major, classYear, previousCode } = useResumeContext();

  // This check's progress code, shown on the page and on the coach summary.
  const progressCode = result ? encodeProgress(result, major, classYear) : null;

  return (
    <main className="min-h-screen bg-[#FAF8F5] px-6 pb-24 pt-12 md:px-16 md:pb-12 print:min-h-0 print:bg-white print:p-0">
      {/* No result: the student refreshed (which clears in-memory state) or
          the check failed. The modal sits on top of the page shell, the same
          pattern the cover letter app uses. */}
      {!result && (
        <ErrorModal
          title="No results to show"
          message="Your results clear when the page refreshes. Upload your resume again to run a new check."
          buttonText="Go to Resume Check"
          buttonHref="/optimize"
        />
      )}

      {/* Top nav row with centered logo. Below 1280px wide (phones, tablets,
          small laptops) the logo goes on top and the buttons wrap underneath
          it, so nothing runs off the screen or squashes. Everything marked print:hidden is left out of the coach
          summary download. */}
      <div className="flex flex-col items-center gap-4 xl:grid xl:grid-cols-[1fr_auto_1fr] print:hidden">
        <div className="order-2 flex flex-wrap justify-center gap-2 xl:order-none xl:justify-self-start xl:gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#EDE7FB] px-4 py-2 text-sm font-bold text-[#7C5CDB] transition hover:bg-[#D9D2F0] 2xl:gap-2.5 2xl:px-5 2xl:py-2.5 2xl:text-base"
          >
            🏠 Home
          </Link>
          {result && (
            <Link
              href="/optimize"
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#EDE7FB] px-4 py-2 text-sm font-bold text-[#7C5CDB] transition hover:bg-[#D9D2F0] 2xl:gap-2.5 2xl:px-5 2xl:py-2.5 2xl:text-base"
            >
              ✏️ Check Another Resume
            </Link>
          )}
        </div>
        <div className="order-1 xl:order-none xl:justify-self-center">
          <Image
            src="/cpdi-logo.png"
            alt="CCNY Career & Professional Development Institute logo"
            width={340}
            height={61}
            priority
          />
        </div>
        <div className="order-3 flex flex-wrap justify-center gap-2 xl:order-none xl:justify-self-end xl:gap-3">
          {result && <MoreServicesButton />}
          <a
            href={CPDI_LINKS.careerConnections}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#EDE7FB] px-4 py-2 text-sm font-bold text-[#7C5CDB] transition hover:bg-[#D9D2F0] 2xl:gap-2.5 2xl:px-5 2xl:py-2.5 2xl:text-base"
          >
            🔗 Career Connections
          </a>
        </div>
      </div>

      <h1 className="mt-8 text-4xl font-extrabold tracking-tight text-[#1A1523] print:hidden">Your Results</h1>

      {result && (
        <>
          <div className="mt-3 flex flex-wrap items-center gap-2 print:hidden">
            <span className="inline-flex rounded-full bg-[#EDE7FB] px-4 py-1.5 text-sm font-bold text-[#7C5CDB]">
              {classYear} · {major} · {result.mode === "REQUIRED" ? "Required items checked" : "Suggestions only"}
            </span>
            {SHOW_SAMPLE_LABEL && (
              <span className="inline-flex rounded-full bg-[#FBF0E3] px-4 py-1.5 text-sm font-bold text-[#B4711F]">
                Sample results: the AI isn&apos;t connected yet, so this isn&apos;t based on your resume
              </span>
            )}
          </div>
          <div className="print:hidden">
            <ProgressCodeChip code={progressCode} />
          </div>

          {/* Order top to bottom (CPDI, Dec 3 and Dec 17): when recruiters
              hire, what to build or fix this year, what improved since last
              time (only with an earlier code), overview, the two checklists
              side by side, what to do next, the feedback box, the coach
              summary card, and last, the CPDI programs they can apply to
              (shown to everyone, whatever the result). */}
          <div className="mt-8 space-y-6 print:hidden">
            <RecruitingTimelineCard classYear={classYear} />
            <ReadinessCard result={result} major={major} classYear={classYear} />
            <ProgressCard result={result} major={major} classYear={classYear} previousCode={previousCode} />
            <SummaryCard result={result} />

            <div className="grid gap-6 md:grid-cols-2">
              <StructureCard result={result} />
              <MajorChecklistCard result={result} major={major} classYear={classYear} />
            </div>

            <ContentToCutCard items={result.contentToCut} major={major} classYear={classYear} />

            <NextStepsCard steps={result.nextSteps} />
            <SpellingCard items={result.spellingGrammar} />
            <FormattingCard />

            {/* Feedback box: right after the last results card, when the
                student has read everything (CPDI, Dec 17). Students rate
                the tool and CPDI gets an email with this check's results. */}
            <FeedbackBox progressCode={progressCode} />
          </div>

          {/* "Feedback" button that stays on screen and scrolls to the box. */}
          <div className="print:hidden">
            <FeedbackTab />
          </div>

          <CoachSummary
            result={result}
            major={major}
            classYear={classYear}
            isSample={SHOW_SAMPLE_LABEL}
            progressCode={progressCode}
          />

          {/* CPDI programs, at the very end of the page (CPDI, Dec 17). */}
          <div className="mt-6 print:hidden">
            <ProgramsCard classYear={classYear} />
          </div>
        </>
      )}
    </main>
  );
}