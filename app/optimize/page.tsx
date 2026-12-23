"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type ReactNode } from "react";
import { useResumeContext } from "../context/ResumeContext";
import MoreServicesButton from "../components/moreServicesButton";
import ProgressCodeField from "../components/progressCodeField";
import { MAJOR_GROUPS, CLASS_YEARS, UNDECLARED } from "../../lib/majors";
import { CPDI_LINKS } from "../../lib/cpdiLinks";

export default function OptimizePage() {
  const {
    resumeFile,
    setResumeFile,
    major,
    setMajor,
    classYear,
    setClassYear,
    intendedMajor,
    setIntendedMajor,
    setResult,
    previousCode,
    setPreviousCode,
  } = useResumeContext();
  const router = useRouter();

  const isUndeclared = major === UNDECLARED;
  const canSubmit = Boolean(resumeFile && major && classYear);

  function handleMajorChange(value: string) {
    setMajor(value);
    // Intended major only applies to undeclared students.
    if (value !== UNDECLARED) setIntendedMajor("");
  }

  // Clears any earlier result, then hands off to the loading page, which
  // runs the check. When the AI is connected, the rate limiter check
  // (canAnalyze from lib/rateLimiter) goes here, before router.push.
  function handleCheck() {
    if (!canSubmit) return;
    setResult(null);
    router.push("/loading");
  }

  return (
    <main className="min-h-screen bg-[#FAF8F5] px-6 py-12 md:px-16">
      {/* Top nav row with centered logo. Below 1280px wide (phones, tablets,
          small laptops) the logo goes on top and the buttons wrap underneath
          it, so nothing runs off the screen or squashes. */}
      <div className="flex flex-col items-center gap-4 xl:grid xl:grid-cols-[1fr_auto_1fr]">
        <div className="order-2 flex flex-wrap justify-center gap-2 xl:order-none xl:justify-self-start">
          <Link
            href="/"
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-full bg-[#EDE7FB] px-4 py-2 text-sm font-bold text-[#7C5CDB] transition hover:bg-[#D9D2F0] 2xl:gap-2.5 2xl:px-5 2xl:py-2.5 2xl:text-base"
          >
            🏠 Home
          </Link>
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
          <MoreServicesButton />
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

      <h1 className="mt-8 text-4xl font-extrabold tracking-tight text-[#1A1523] md:text-5xl">
        Resume Readiness Check for Students
      </h1>
      <p className="mt-3 text-lg text-[#5B5468]">
        See whether your resume follows the structure employers look for and
        has what they expect for your major and class year.
      </p>

      {/* Input cards */}
      <div className="mt-10 grid gap-6 md:grid-cols-2">
        {/* Resume upload */}
        <UploadCard
          title="Resume"
          subtitle="Upload your current resume, even a rough draft"
          file={resumeFile}
          onFileSelect={setResumeFile}
          guideLink
        />

        {/* About you */}
        <div className="rounded-2xl bg-white p-6 shadow-sm">
          <h2 className="text-lg font-bold text-[#1A1523]">About You</h2>
          <p className="mt-1 text-sm text-[#5B5468]">
            So we can check your resume against what your field expects
          </p>

          <SelectField
            id="major"
            label="Major"
            value={major}
            onChange={handleMajorChange}
            placeholder="Select your major"
          >
            <option value={UNDECLARED}>{UNDECLARED}</option>
            {MAJOR_GROUPS.map((group) => (
              <optgroup key={group.school} label={group.school}>
                {group.majors.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </optgroup>
            ))}
          </SelectField>

          {isUndeclared && (
            <SelectField
              id="intendedMajor"
              label="Intended Major (optional)"
              value={intendedMajor}
              onChange={setIntendedMajor}
              placeholder="Not sure yet"
              helpText="We'll add suggestions from this major, but your resume is checked mainly on structure."
            >
              {MAJOR_GROUPS.map((group) => (
                <optgroup key={group.school} label={group.school}>
                  {group.majors.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </optgroup>
              ))}
            </SelectField>
          )}

          <SelectField
            id="classYear"
            label="Class Year"
            value={classYear}
            onChange={setClassYear}
            placeholder="Select your class year"
            helpText={
              // Graduates aren't a class year here, so they're pointed to
              // a coaching appointment for graduates (CPDI, Dec 23).
              <>
                Already graduated?{" "}
                <a
                  href={CPDI_LINKS.bookCoaching}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-bold text-[#7C5CDB] underline underline-offset-2 hover:text-[#6B4CC7]"
                >
                  Schedule an appointment for graduates
                </a>{" "}
                with a CPDI career coach.
              </>
            }
          >
            {CLASS_YEARS.map((year) => (
              <option key={year.value} value={year.value}>
                {year.label}
              </option>
            ))}
          </SelectField>

          <ProgressCodeField value={previousCode} onChange={setPreviousCode} />
        </div>
      </div>

      {/* CTA */}
      <div className="mt-10 flex flex-col items-center gap-3">
        <button
          type="button"
          onClick={handleCheck}
          disabled={!canSubmit}
          className="inline-flex items-center gap-2.5 rounded-full bg-[#7C5CDB] px-8 py-4 text-base font-bold text-white transition hover:bg-[#6B4CC7] disabled:cursor-not-allowed disabled:opacity-40"
        >
          Check My Resume
          <span aria-hidden="true">→</span>
        </button>
        {!canSubmit && (
          <p className="text-xs text-[#9B96A8]">
            Upload your resume and choose your major and class year to
            continue.
          </p>
        )}
      </div>
    </main>
  );
}

function SelectField({
  id,
  label,
  value,
  onChange,
  placeholder,
  helpText,
  children,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  helpText?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="mt-5">
      <label htmlFor={id} className="text-sm font-bold text-[#1A1523]">
        {label}
      </label>
      <select
        id={id}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={`mt-2 w-full rounded-xl border border-[#EAE6F5] bg-[#FBFAF8] p-3 text-sm focus:outline-none focus:ring-2 focus:ring-[#7C5CDB] ${
          value ? "text-[#1A1523]" : "text-[#9B96A8]"
        }`}
      >
        <option value="">{placeholder}</option>
        {children}
      </select>
      {helpText && <p className="mt-1.5 text-xs text-[#9B96A8]">{helpText}</p>}
    </div>
  );
}

function UploadCard({
  title,
  subtitle,
  file,
  onFileSelect,
  guideLink = false,
}: {
  title: string;
  subtitle: string;
  file: File | null;
  onFileSelect: (file: File | null) => void;
  guideLink?: boolean;
}) {
  const [isDragging, setIsDragging] = useState(false);

  function handleFiles(fileList: FileList | null) {
    if (fileList && fileList.length > 0) {
      onFileSelect(fileList[0]);
    }
  }

  return (
    <div className="rounded-2xl bg-white p-6 shadow-sm">
      <h2 className="text-lg font-bold text-[#1A1523]">{title}</h2>
      <p className="mt-1 text-sm text-[#5B5468]">{subtitle}</p>
      {guideLink && (
        <p className="mt-1 text-xs text-[#9B96A8]">
          Need a starting point?{" "}
          <a
            href="/resume-guide.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="font-bold text-[#7C5CDB] underline hover:text-[#6B4CC7]"
          >
            See the CPDI Resume Guide
          </a>
        </p>
      )}

      {file && (
        <div className="mt-4 flex items-center gap-3 rounded-xl border border-[#C9E6D3] bg-[#F1FAF4] px-4 py-3">
          <span className="text-lg">📄</span>
          <span className="flex-1 truncate text-sm font-bold text-[#1A1523]">
            {file.name}
          </span>
          <span
            className="text-base text-[#2F9E5B]"
            role="img"
            aria-label="File accepted"
          >
            ✓
          </span>
          <button
            type="button"
            onClick={() => onFileSelect(null)}
            aria-label={`Remove ${file.name}`}
            className="text-lg leading-none text-[#9B96A8] transition hover:text-[#5B5468]"
          >
            ×
          </button>
        </div>
      )}

      <label
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => {
          e.preventDefault();
          setIsDragging(false);
          handleFiles(e.dataTransfer.files);
        }}
        className={`mt-3 flex h-40 cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed p-4 text-center transition ${
          isDragging
            ? "border-[#7C5CDB] bg-[#F3EFFC]"
            : "border-[#D9D2F0] bg-[#FBFAF8]"
        }`}
      >
        <input
          type="file"
          accept=".pdf,.docx"
          className="hidden"
          onChange={(e) => handleFiles(e.target.files)}
        />
        <div className="flex h-9 w-9 items-center justify-center rounded-full bg-[#EDE7FB] text-[#7C5CDB]">
          ↑
        </div>
        <p className="mt-3 text-sm font-bold text-[#1A1523]">
          {file ? "Upload a different file" : "Drag & drop or click to upload"}
        </p>
        {!file && (
          <p className="mt-1 text-xs text-[#9B96A8]">
            PDF or DOCX, up to 5MB
          </p>
        )}
      </label>
    </div>
  );
}