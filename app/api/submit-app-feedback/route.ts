import { NextResponse } from "next/server";
import { Resend } from "resend";
import { decodeProgress, type ProgressSnapshot } from "../../../lib/progressCode";
import { STRUCTURE_SECTIONS } from "../../../lib/resumePrompt";
import { brandingStatementApplies } from "../../../lib/majors";

// Emails a student's rating and comment about the app to CPDI.
// The sender name and subject say which tool it came from, so CPDI can
// tell resume check feedback apart from cover letter feedback once both
// tools send to the same inbox.
const TOOL_NAME = "CPDI Resume Readiness Check";

// Needs two settings in .env.local (and in Vercel later):
// - RESEND_API_KEY: from resend.com → API Keys
// - CPDI_FEEDBACK_EMAIL: the inbox that receives feedback
//
// Until CPDI verifies its own domain in Resend, emails are sent from
// Resend's test address (onboarding@resend.dev). With that test address,
// Resend only delivers to the email that owns the Resend account, so
// CPDI_FEEDBACK_EMAIL must be that same email for now.

const MAX_COMMENT_LENGTH = 2000;

let resend: Resend | null = null;
function getResendClient(apiKey: string) {
  if (!resend) {
    resend = new Resend(apiKey);
  }
  return resend;
}

const SMILEY_LABELS: Record<number, string> = {
  1: "Very unhappy",
  2: "Unhappy",
  3: "Neutral",
  4: "Happy",
  5: "Very happy",
};

export async function POST(req: Request) {
  // 1. Settings. Checked first so a missing key shows up clearly in the
  //    terminal instead of as a vague failure.
  const apiKey = process.env.RESEND_API_KEY;
  const toEmail = process.env.CPDI_FEEDBACK_EMAIL;
  if (!apiKey || !toEmail) {
    console.error(
      `App feedback not sent: ${!apiKey ? "RESEND_API_KEY" : "CPDI_FEEDBACK_EMAIL"} is missing from the environment variables.`
    );
    return NextResponse.json({ error: "Feedback isn't available right now." }, { status: 503 });
  }

  // 2. Inputs
  let rating: number | null;
  let comment: string;
  let check: ProgressSnapshot | null = null;
  let progressCode = "";
  try {
    const body = await req.json();
    // The rating is optional: a student can send just a comment.
    rating = body.rating == null || body.rating === "" ? null : Number(body.rating);
    comment = typeof body.comment === "string" ? body.comment.trim().slice(0, MAX_COMMENT_LENGTH) : "";
    // The results come in as the progress code, not as text from the
    // browser. Decoding it here means the email can only ever show
    // statuses and labels from our own code: nothing a student types,
    // and nothing from their resume.
    if (typeof body.progressCode === "string") {
      check = decodeProgress(body.progressCode);
      if (check) progressCode = body.progressCode;
    }
  } catch {
    return NextResponse.json({ error: "Something went wrong submitting your feedback." }, { status: 400 });
  }

  if (rating !== null && (!Number.isInteger(rating) || rating < 1 || rating > 5)) {
    return NextResponse.json({ error: "The rating must be between 1 and 5." }, { status: 400 });
  }
  if (rating === null && !comment) {
    return NextResponse.json({ error: "Pick a face or write a comment." }, { status: 400 });
  }

  const ratingText = rating === null ? "No rating" : `${SMILEY_LABELS[rating]} (${rating}/5)`;

  // 3. Send. Resend doesn't throw when it rejects an email (a bad key, or
  //    a recipient it won't deliver to). It returns { error } instead, so
  //    that has to be checked, or a failed email would look like success.
  try {
    const { error } = await getResendClient(apiKey).emails.send({
      from: `${TOOL_NAME} <onboarding@resend.dev>`,
      to: toEmail,
      subject: `Resume Check Feedback — ${rating === null ? "Comment only" : ratingText}`,
      html: `
        <h2>Student Feedback: ${TOOL_NAME}</h2>
        <p><strong>Rating:</strong> ${rating === null ? "<em>No rating, comment only</em>" : ratingText}</p>
        ${
          comment
            ? `<p><strong>Comment:</strong></p><p style="white-space: pre-wrap;">${escapeHtml(comment)}</p>`
            : `<p><em>No written comment submitted.</em></p>`
        }
        ${check ? resultsHtml(check, progressCode) : "<p><em>No resume check results were attached.</em></p>"}
      `,
    });

    if (error) {
      console.error(`App feedback not sent: Resend rejected it (${error.name}): ${error.message}`);
      return NextResponse.json({ error: "Something went wrong submitting your feedback." }, { status: 502 });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error("App feedback not sent: couldn't reach Resend:", err);
    return NextResponse.json({ error: "Something went wrong submitting your feedback." }, { status: 500 });
  }
}

// ------------------------------------------------------------------
// The student's results, as tables in the email
// ------------------------------------------------------------------
// Generic names for each checklist ID. The exact wording on the page
// depends on the major and year; these are close enough for CPDI to read.
const CHECKLIST_NAMES: Record<string, string> = {
  C1: "Major keywords in skills section",
  C2: "Hands-on experience (internship, research, or project)",
  C3: "Strong action verbs and results in bullets",
  C4: "GitHub link in header",
  C5: "No high school content",
  C6: "Extras for the major",
  C7: "Club or leadership",
  C8: "Professional development",
  C9: "Technologies backed by projects, coursework, or experience (STEM)",
};

const STATUS_WORDS: Record<string, string> = {
  present: "✓ Done",
  fix: "Needs a fix",
  missing: "Missing / to do",
  notIncluded: "Not included (optional)",
  suggest: "Suggestion",
  correct: "✓ Correct",
  wrongLabel: "Needs renaming",
};

function resultsHtml(check: ProgressSnapshot, code: string): string {
  const row = (name: string, status: string) =>
    `<tr><td style="padding:4px 12px 4px 0;">${escapeHtml(name)}</td><td style="padding:4px 0;"><strong>${STATUS_WORDS[status] ?? status}</strong></td></tr>`;

  // The branding statement is only checked for seniors.
  const sections = STRUCTURE_SECTIONS.filter((s) => s.id !== "S2" || brandingStatementApplies(check.classYear)).map((s) =>
    row(`${s.label}${s.core ? "" : " (optional)"}`, check.structure[s.id])
  ).join("");

  const checklist = Object.entries(check.checklist)
    .filter(([, status]) => status !== "none")
    .map(([id, status]) => row(CHECKLIST_NAMES[id] ?? id, status))
    .join("");

  const date = check.date.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

  return `
    <h3>Their resume check</h3>
    <p>${escapeHtml(check.major)} · ${escapeHtml(check.classYear)} · ${date}<br>Progress code: ${escapeHtml(code)}</p>
    <p><strong>Resume structure</strong></p>
    <table>${sections}${row("Skills section heading", check.skills)}</table>
    <p><strong>Major checklist</strong></p>
    ${checklist ? `<table>${checklist}</table>` : "<p><em>No major checklist (undeclared, no intended major).</em></p>"}
    <p style="color:#888;font-size:12px;">Only statuses are included. No resume text or personal details are sent with feedback.</p>
  `;
}

// The comment is typed by a student, so it's escaped before it goes into
// the email's HTML.
function escapeHtml(str: string) {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}