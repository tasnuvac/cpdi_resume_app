// TEMPORARY: prompt-tuning data collection (server only).
//
// Emails CPDI a copy of each real resume check: the original file, the
// student's major and year, and the full results, so the prompt can be
// tuned against real student resumes. Same idea as the cover letter app's
// "Prompt tuning sample" emails.
//
// - Off unless ENABLE_PROMPT_TUNING_EMAIL=true is set.
// - Students are told in the disclaimer that a copy may be collected.
// - Delete this file (and its call in the analyze-resume route) once
//   tuning is done. It is not meant to be a permanent feature.

import { Resend } from "resend";
import type { ResumeCheckResult } from "./resumePrompt";
import { getReadiness } from "./readiness";

let resend: Resend | null = null;

export function isPromptTuningEmailOn(): boolean {
  return (
    process.env.ENABLE_PROMPT_TUNING_EMAIL === "true" &&
    !!process.env.RESEND_API_KEY &&
    !!process.env.CPDI_FEEDBACK_EMAIL
  );
}

export async function sendPromptTuningCopy(params: {
  result: ResumeCheckResult;
  major: string;
  classYear: string;
  intendedMajor?: string;
  modelUsed: string;
  seconds: number;
  fileName: string;
  fileBytes: ArrayBuffer;
}) {
  const { result, major, classYear, intendedMajor, modelUsed, seconds, fileName, fileBytes } = params;

  const readiness = getReadiness(result);
  const readinessLine =
    readiness.state === "ready"
      ? "Meets the CPDI checklist"
      : readiness.state === "notReady"
        ? `${readiness.remaining.length} required left: ${readiness.remaining.join(", ")}`
        : "Building (freshman, sophomore, or undeclared: suggestions only)";

  try {
    resend ??= new Resend(process.env.RESEND_API_KEY);
    const { error } = await resend.emails.send({
      from: "CPDI Resume Readiness Check <onboarding@resend.dev>",
      to: process.env.CPDI_FEEDBACK_EMAIL!,
      subject: `Resume prompt tuning sample — ${major} · ${classYear} · ${readiness.state === "ready" ? "Ready" : readiness.state === "notReady" ? `${readiness.remaining.length} left` : "Building"}`,
      html: buildHtml({ result, major, classYear, intendedMajor, modelUsed, seconds, readinessLine }),
      attachments: [{ filename: fileName, content: Buffer.from(fileBytes).toString("base64") }],
    });
    if (error) console.error(`Prompt-tuning email not sent: Resend rejected it (${error.name}): ${error.message}`);
  } catch (err) {
    // Never let this affect the student's results: it's a side channel.
    console.error("Prompt-tuning email not sent: couldn't reach Resend:", err);
  }
}

const STATUS_WORDS: Record<string, string> = {
  present: "✓ Done",
  fix: "Needs a fix",
  missing: "Missing",
  notIncluded: "Not included",
  suggest: "Suggestion",
  correct: "✓ Correct",
  wrongLabel: "Rename it",
};

function buildHtml(p: {
  result: ResumeCheckResult;
  major: string;
  classYear: string;
  intendedMajor?: string;
  modelUsed: string;
  seconds: number;
  readinessLine: string;
}) {
  const { result } = p;
  const row = (name: string, status: string, note: string) =>
    `<tr><td style="padding:4px 10px 4px 0;vertical-align:top;">${escapeHtml(name)}</td>` +
    `<td style="padding:4px 10px 4px 0;vertical-align:top;white-space:nowrap;"><strong>${STATUS_WORDS[status] ?? status}</strong></td>` +
    `<td style="padding:4px 0;vertical-align:top;">${escapeHtml(note)}</td></tr>`;

  const list = (items: string[]) =>
    items.length ? `<ul>${items.map((i) => `<li>${escapeHtml(i)}</li>`).join("")}</ul>` : "<p><em>None</em></p>";

  return `
    <h2>${escapeHtml(p.major)} · ${escapeHtml(p.classYear)}</h2>
    <p>
      ${p.intendedMajor ? `<strong>Intended major:</strong> ${escapeHtml(p.intendedMajor)}<br/>` : ""}
      <strong>Mode:</strong> ${result.mode}<br/>
      <strong>Readiness:</strong> ${escapeHtml(p.readinessLine)}<br/>
      <strong>Model:</strong> ${escapeHtml(p.modelUsed)} in ${p.seconds.toFixed(1)}s
    </p>

    <h3>Overview</h3>
    <p>${escapeHtml(result.summary)}</p>
    <p><strong>Strengths</strong></p>
    ${list(result.strengths)}

    <h3>Resume structure</h3>
    <table>
      ${result.structure.map((s) => row(s.label + (s.core ? "" : " (optional)"), s.status, s.note)).join("")}
      ${row("Skills section heading", result.skillsSection.status, result.skillsSection.note)}
    </table>

    <h3>Major checklist</h3>
    ${
      result.majorChecklist.length
        ? `<table>${result.majorChecklist.map((i) => row(i.label + (i.required ? " (required)" : ""), i.status, i.note)).join("")}</table>`
        : "<p><em>No major checklist</em></p>"
    }

    <p><strong>Keywords found:</strong> ${escapeHtml(result.keywordsFound.join(", ") || "none")}<br/>
    <strong>Keywords to consider:</strong> ${escapeHtml(result.keywordsToConsider.join(", ") || "none")}</p>

    <h3>Next steps</h3>
    ${list(result.nextSteps)}

    <h3>Spelling and grammar</h3>
    ${list(result.spellingGrammar.map((s) => `${s.original} → ${s.corrected}`))}

    <h3>Full result JSON</h3>
    <pre style="white-space:pre-wrap;font-family:monospace;font-size:12px;">${escapeHtml(JSON.stringify(result, null, 2))}</pre>

    <p style="color:#888;font-size:12px;">Attached: the resume file as the student uploaded it.</p>
  `;
}

function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}