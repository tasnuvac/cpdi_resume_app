# CPDI Resume Readiness Check

An AI-powered tool for City College of New York (CCNY) students that checks a resume against the Career & Professional Development Institute (CPDI) resume format and what employers in the student's field look for. Students upload a resume, pick their major and class year, and get specific, encouraging feedback, usually in under 15 seconds.

It's a companion to the CPDI Cover Letter Optimizer ([`cpdi_coverLetter_app`](https://github.com/devi-ka-skumar/cpdi_coverLetter_app)). The two tools will be merged into one CPDI career tools platform, with each tool keeping its own pages.

Built by Tasnuva Chowdhury, CPDI web development intern.

---

## What a student gets

| Feature | What it does |
|---|---|
| **Readiness card** | How the resume is doing against the CPDI checklist for the student's major and year |
| **CPDI programs card** | Programs the student can apply to now. The Internship Program is open to every student; the Senior Recruitment Program shows for juniors and seniors. Neither depends on the resume result |
| **CPDI structure check** | The 10 CPDI sections (Header, Branding Statement, Education, Relevant Coursework, Qualifications, plus 5 optional), and whether the skills heading matches the major |
| **Major checklist** | Keywords, hands-on experience, action-verb bullets, GitHub (CS and Computer Engineering), no high school content, clubs, professional development, and for STEM majors, whether each listed technology is backed by a project or class |
| **Progress tracker** | A short code (`RC-XXXXX-XXXXX-XXXXX`) that holds the student's results. Pasting it into the next check shows what improved. Nothing is stored by the app |
| **Coach summary** | A printable or PDF sheet with every piece of feedback, written as plain sentences, to bring to a career coaching appointment |
| **Formatting self-check** | A fixed checklist for the things the app can't see in an upload (fonts, bolding, length) |

Freshmen, sophomores, and undeclared students get **suggestions**. Juniors and seniors get **required** items.

---

## How it works

```
/            Landing page and disclaimer
/optimize    Upload resume (PDF or DOCX), choose major, class year, optional progress code
/loading     Sends the check to the API, shows progress, handles errors
/feedback    Results, programs, progress, and the coach summary download
```

A resume check, step by step (`app/api/analyze-resume/route.ts`):

1. **Validate** the file (PDF or DOCX, up to 5MB), the major, and the class year.
2. **Extract text** from the file (`lib/extractText.ts`).
3. **Stop early** if the text is under 100 words, so no AI call is wasted.
4. **Remove contact info.** The name, email, phone, LinkedIn, GitHub, and other links are replaced with placeholders like `[EMAIL]` before anything is sent. Code records which ones were present.
5. **Ask Gemini** with a fixed system prompt, the student's one major and year, and a JSON schema that forces a structured answer.
6. **Clean up the answer** in code (`finalizeResult`): fixed order and labels, the class-year rules, and the GitHub item.

### Design decisions

- **Code decides, the AI describes.** Whether an item is required, whether the student meets the checklist, and whether a GitHub link exists are all decided in code. The AI only reports what it sees and writes the notes. The same result always gives the same answer, and text hidden in a resume can't change the outcome.
- **Fixed IDs.** Every section (S1–S10) and checklist item (C1–C9) has a permanent ID. Labels come from code, so wording never drifts, and progress codes can compare two checks item by item. IDs are append-only and never reused.
- **Stateless.** No database, no accounts. Inputs and results live in React Context and clear on refresh. The progress code is how a student carries results between visits.
- **Privacy.** Contact info never reaches the AI. The progress code holds only class year, major, date, and statuses, with nothing personal.
- **Model fallback.** If a Gemini model is busy, slow, or unavailable, the next one is tried. Each model gets up to 20 seconds and the whole check stops at 75 seconds with a "we're busy, try again" message. Busy models are skipped for 1 minute; unavailable ones for 1 hour.

---

## Project structure

```
app/
  page.tsx                  Landing page
  optimize/page.tsx         Upload form
  loading/page.tsx          Runs the check, error messages
  feedback/page.tsx         Results page layout
  api/analyze-resume/       The resume check (see "How it works")
  api/submit-app-feedback/  Emails app feedback to CPDI (Resend)
  components/               Results cards, coach summary, modals
  context/ResumeContext.tsx Shared in-memory state between pages
lib/
  resumePrompt.ts           Prompt, checklist builder, response schema, finalizeResult
  majorRequirements.ts      Per-major skills label, keywords, evidence (server only)
  majors.ts                 Majors by school, class years, STEM schools
  readiness.ts              Checklist complete or not, tips for each year
  programs.ts               CPDI programs and who sees which
  progressCode.ts           Encode, decode, and compare progress codes
  coachSummary.ts           Turns a result into the printable summary
  cpdiLinks.ts              Every CPDI link in one place
  mockResult.ts             Sample results for testing without the AI
  extractText.ts            PDF and DOCX text extraction
```

---

## Running it locally

Requirements: Node.js 20 or newer.

```bash
npm ci
```

Create `.env.local` in the project root. **Never commit this file** (it's already in `.gitignore`).

```
GEMINI_API_KEY=your-gemini-key
RESEND_API_KEY=your-resend-key          # only needed for the app feedback form
CPDI_FEEDBACK_EMAIL=where-feedback-goes # only needed for the app feedback form
```

Then:

```bash
npm run dev     # http://localhost:3000
npm run lint    # should report 0 problems
npm run build   # production build, run before pushing
```

### Testing without using Gemini quota

Set `USE_MOCK_RESULTS = true` in `lib/mockResult.ts`. The app then shows sample results (picked by class year) instead of calling Gemini, with a "Sample results" label. Set it back to `false` before committing.

In development, the API also caches results for the same resume and inputs until the dev server restarts, so re-checking the same file doesn't use quota.

On the free Gemini tier, test only with your own or made-up resumes: Google may use free-tier inputs to improve its models.

---

## Making changes

| To change... | Edit |
|---|---|
| A CPDI link | `lib/cpdiLinks.ts` |
| Program wording, or who sees Senior Recruitment | `lib/programs.ts` |
| What the AI checks or how it phrases feedback | `SYSTEM_INSTRUCTION` and `buildChecklist` in `lib/resumePrompt.ts` |
| A major's skills label or keywords | `lib/majorRequirements.ts` |
| Which majors count as STEM | `STEM_SCHOOLS` in `lib/majors.ts` |
| The Gemini models or time limits | Top of `app/api/analyze-resume/route.ts` |

**Before adding a section, checklist item, or major,** read the comments at the top of `lib/resumePrompt.ts` and `lib/progressCode.ts`. New IDs and majors go at the **end** of their lists. Reordering or removing entries breaks progress codes students already have. Adding a checklist item means a new progress code version (see how version 2 added C9).

---

## Branches and deployment

- `development`: where all work is committed and tested
- `main`: updated from `development`
- Hosting: Vercel (planned). `GEMINI_API_KEY` must be set in Vercel's environment variables for both Production and Preview.

## Known limits

- The app can't see fonts, bolding, or page length in an upload, which is why the formatting self-check exists.
- Scanned (image-only) PDFs have no text to read. Students are asked to upload a text PDF or DOCX.
- On the free Gemini tier, busy periods can return "we're busy, try again." Paid billing is recommended for the student pilot.
- Some CPDI links are placeholders until the real ones are confirmed (see `lib/cpdiLinks.ts`).