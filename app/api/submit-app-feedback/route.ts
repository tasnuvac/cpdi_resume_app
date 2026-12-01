import { NextResponse } from "next/server";
import { Resend } from "resend";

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
  let rating: number;
  let comment: string;
  try {
    const body = await req.json();
    rating = Number(body.rating);
    comment = typeof body.comment === "string" ? body.comment.trim().slice(0, MAX_COMMENT_LENGTH) : "";
  } catch {
    return NextResponse.json({ error: "Something went wrong submitting your feedback." }, { status: 400 });
  }

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    return NextResponse.json({ error: "A rating between 1 and 5 is required." }, { status: 400 });
  }

  const label = SMILEY_LABELS[rating];

  // 3. Send. Resend doesn't throw when it rejects an email (a bad key, or
  //    a recipient it won't deliver to). It returns { error } instead, so
  //    that has to be checked, or a failed email would look like success.
  try {
    const { error } = await getResendClient(apiKey).emails.send({
      from: `${TOOL_NAME} <onboarding@resend.dev>`,
      to: toEmail,
      subject: `Resume Check Feedback — ${label} (${rating}/5)`,
      html: `
        <h2>Student Feedback: ${TOOL_NAME}</h2>
        <p><strong>Rating:</strong> ${rating}/5 (${label})</p>
        ${
          comment
            ? `<p><strong>Comment:</strong></p><p style="white-space: pre-wrap;">${escapeHtml(comment)}</p>`
            : `<p><em>No written comment submitted.</em></p>`
        }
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