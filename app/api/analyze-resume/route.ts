import { NextResponse, after } from "next/server";
import { extractTextFromFile } from "../../../lib/extractText";
import { MAJOR_REQUIREMENTS } from "../../../lib/majorRequirements";
import { CLASS_YEARS, UNDECLARED } from "../../../lib/majors";
import {
  MIN_RESUME_WORDS,
  RESPONSE_SCHEMA,
  SYSTEM_INSTRUCTION,
  buildUserMessage,
  countWords,
  finalizeResult,
  redactContactInfo,
  type AIResult,
  type ResumeCheckResult,
} from "../../../lib/resumePrompt";
import { isPromptTuningEmailOn, sendPromptTuningCopy } from "../../../lib/promptTuningEmail";
import { generateJson } from "../../../lib/gemini";

// Runs one resume check. Steps, in order:
// 1. Check the form inputs and the file (code only, no AI)
// 2. Pull the text out of the PDF or DOCX
// 3. Stop early if it's too short to be a resume (saves an AI call)
// 4. Remove the name, email, phone, and links before anything is sent
// 5. Ask Gemini (lib/gemini.ts handles fallback, time limits, retries)
// 6. Clean up the answer with finalizeResult and send it to the page
//
// Every error response has a `code` so the loading page can show the
// right message: badRequest, unreadable, tooShort, notResume,
// rateLimited, overloaded, failed.

const MAX_FILE_BYTES = 5 * 1024 * 1024; // matches "up to 5MB" on the upload card
// Fewer words than this means the file has almost no readable text,
// usually a scanned image or a photo.
const NO_TEXT_WORDS = 20;

// Dev-only cache so re-testing the same resume doesn't use up quota.
// Clears when the dev server restarts. Never used in production.
const devCache = new Map<string, ResumeCheckResult>();

function errorResponse(code: string, message: string, status: number) {
  return NextResponse.json({ code, error: message }, { status });
}

// A light check that the AI's answer has the shape we asked for, before
// finalizeResult relies on it.
function looksLikeAIResult(value: unknown): value is AIResult {
  const v = value as Partial<AIResult> | null;
  return (
    !!v &&
    typeof v.isResume === "boolean" &&
    typeof v.summary === "string" &&
    Array.isArray(v.structure) &&
    Array.isArray(v.majorChecklist) &&
    !!v.skillsSection &&
    Array.isArray(v.nextSteps)
  );
}

export async function POST(req: Request) {
  // ---- 1. Inputs -------------------------------------------------------
  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return errorResponse("badRequest", "Something went wrong sending your resume. Please try again.", 400);
  }

  const resumeFile = formData.get("resumeFile");
  const major = String(formData.get("major") ?? "");
  const classYear = String(formData.get("classYear") ?? "");
  const intendedMajor = String(formData.get("intendedMajor") ?? "");

  const validMajor = major === UNDECLARED || major in MAJOR_REQUIREMENTS;
  const validYear = CLASS_YEARS.some((y) => y.value === classYear);
  const validIntended = !intendedMajor || intendedMajor in MAJOR_REQUIREMENTS;

  if (!(resumeFile instanceof File) || !validMajor || !validYear || !validIntended) {
    return errorResponse("badRequest", "Please upload your resume and choose your major and class year.", 400);
  }
  if (resumeFile.size > MAX_FILE_BYTES) {
    return errorResponse("unreadable", "Your file is larger than 5MB. Please upload a smaller PDF or DOCX.", 400);
  }

  // ---- 2. Text ---------------------------------------------------------
  let resumeText: string;
  let resumeLinks: string[];
  try {
    ({ text: resumeText, links: resumeLinks } = await extractTextFromFile(resumeFile));
  } catch (err) {
    console.error("File extraction error:", err);
    return errorResponse(
      "unreadable",
      "We couldn't read that file. Please upload a PDF or DOCX. If it's a PDF, make sure it isn't a scanned image.",
      400
    );
  }

  // ---- 3. No text, or too short (no AI call) --------------------------
  // A scanned resume or a photo has almost no text to read (a test scan
  // gave 5 words). It gets its own message, because "too short" would
  // confuse a student whose resume is a full page.
  const words = countWords(resumeText);
  if (words < NO_TEXT_WORDS) {
    return errorResponse(
      "unreadable",
      "We couldn't find any text in your file. It may be a scanned image or a photo of your resume. Please upload the PDF or DOCX you saved from Word or Google Docs.",
      422
    );
  }
  if (words < MIN_RESUME_WORDS) {
    return errorResponse(
      "tooShort",
      `Your resume looks too short to check (under ${MIN_RESUME_WORDS} words). Add more detail about your education and experience, then check again.`,
      422
    );
  }

  // ---- 4. Remove contact info, build the prompt -----------------------
  const { redacted, contact } = redactContactInfo(resumeText, resumeLinks);
  const { message, mode, checklist, skillsLabel } = buildUserMessage({
    major,
    classYear,
    intendedMajor: intendedMajor || undefined,
    resumeText: redacted,
    contact,
  });

  const cacheKey = message;
  if (process.env.NODE_ENV === "development" && devCache.has(cacheKey)) {
    console.log("Serving cached resume result (dev mode, no API call made)");
    return NextResponse.json(devCache.get(cacheKey));
  }

  // ---- 5. Ask Gemini ---------------------------------------------------
  // lib/gemini.ts tries each model in turn with time limits and retries,
  // and says why if none of them answered.
  const answer = await generateJson<AIResult>({
    systemInstruction: SYSTEM_INSTRUCTION,
    userMessage: message,
    responseJsonSchema: RESPONSE_SCHEMA,
    isValid: looksLikeAIResult,
    maxOutputTokens: 3000,
    signal: req.signal,
  });

  if (!answer.ok) {
    if (answer.reason === "cancelled") {
      return errorResponse("cancelled", "Request cancelled", 499);
    }
    if (answer.reason === "rateLimited") {
      return errorResponse(
        "rateLimited",
        "Lots of students are checking resumes right now. Please wait a minute and try again.",
        429
      );
    }
    if (answer.reason === "busy") {
      return errorResponse("overloaded", "Our AI service is busy right now. Please try again in a moment.", 503);
    }
    return errorResponse("failed", "Something went wrong checking your resume. Please try again.", 500);
  }

  const raw = answer.value;
  const modelUsed = answer.model;
  console.log(`Resume check done with ${modelUsed} in ${answer.ms}ms`);

  // ---- 6. Clean up and return -----------------------------------------
  if (!raw.isResume) {
    return errorResponse(
      "notResume",
      "This doesn't look like a resume. Please upload your resume as a PDF or DOCX.",
      422
    );
  }

  const result = finalizeResult(raw, mode, checklist, { contact, resumeText: redacted, skillsLabel, major: intendedMajor || major, classYear });

  if (process.env.NODE_ENV === "development") {
    devCache.set(cacheKey, result);
  }

  // TEMPORARY prompt-tuning copy to CPDI (see lib/promptTuningEmail.ts).
  // Off unless ENABLE_PROMPT_TUNING_EMAIL=true. Sent with after(), so it
  // runs once the student already has their results and never slows the
  // page down. The file is read now, while the request is still open.
  if (isPromptTuningEmailOn()) {
    const fileBytes = await resumeFile.arrayBuffer();
    const seconds = answer.ms / 1000;
    after(() =>
      sendPromptTuningCopy({
        result,
        major,
        classYear,
        intendedMajor: intendedMajor || undefined,
        modelUsed,
        seconds,
        fileName: resumeFile.name,
        fileBytes,
      })
    );
  }

  return NextResponse.json(result);
}