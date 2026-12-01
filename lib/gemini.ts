// Asks Gemini for a JSON answer, with fallback, time limits, and retries
// (server only). Shared code so every CPDI tool gets the same protection:
// the resume check uses it now, and the cover letter check can use it
// after the merge.
//
// How a request goes:
// - Models are tried in order, cheapest first. If one is busy, slow, or
//   unavailable, the next one is tried.
// - Each model gets up to 20 seconds, retry included. The whole request
//   gives up after 75 seconds.
// - A model that was busy is skipped for 1 minute; one that isn't
//   available to this API key is skipped for 1 hour, so later requests
//   don't wait on the same failure.
// - If the student leaves the page, it stops right away.
//
// It never throws. It returns either the answer or why there isn't one,
// and the route decides what message the student sees.

import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

// Cheapest models first. Resume and cover letter checks follow a fixed
// rubric, so Flash-Lite handles them well, and on the free tier the Lite
// models also have higher daily limits. The bigger models are a backup.
// (The 2.5 models aren't available to new projects, so they're not here.)
export const MODEL_FALLBACK_CHAIN = [
  "gemini-3.5-flash-lite",
  "gemini-3.1-flash-lite",
  "gemini-3.5-flash",
  "gemini-3.6-flash",
  "gemini-3.8-flash",
];

// Thinking (hidden reasoning) is billed and adds wait time. The schema
// does the structured work, so each model gets the lowest level it
// accepts (3.x models can't turn it off fully). Some models reject
// "minimal" and fail the whole request, so they're listed with the
// lowest level they do accept.
const LOWEST_THINKING_LEVEL: Record<string, string> = {
  "gemini-3.8-flash": "low",
};

// Returned as a plain object so the level can be a string from the map.
function getThinkingConfig(model: string): Record<string, unknown> {
  return { thinkingConfig: { thinkingLevel: LOWEST_THINKING_LEVEL[model] ?? "minimal" } };
}

// Time limits, so a slow or busy model can't keep a student waiting.
// - Each model gets up to 20 seconds (a normal check takes 3-12).
// - The whole request gives up after 75 seconds.
// - Google rejects any limit under 10 seconds, so a model is only tried
//   if at least 10 seconds are left.
const PER_MODEL_TIMEOUT_MS = 20 * 1000;
const TOTAL_TIME_LIMIT_MS = 75 * 1000;
const MIN_MODEL_TIME_MS = 10 * 1000;

// Cooldowns, shared by every request this server handles.
const skipModelUntil = new Map<string, number>();
const BUSY_COOLDOWN_MS = 60 * 1000;
const UNAVAILABLE_COOLDOWN_MS = 60 * 60 * 1000;

export type GeminiResult<T> =
  | { ok: true; value: T; model: string; ms: number }
  // rateLimited: too many requests (429). busy: overloaded, slow, or out
  // of time. failed: anything else. cancelled: the student left.
  | { ok: false; reason: "rateLimited" | "busy" | "failed" | "cancelled" };

export async function generateJson<T>(params: {
  systemInstruction: string;
  userMessage: string;
  responseJsonSchema: object;
  // Checks the answer has the shape the caller expects. A model that
  // returns the wrong shape counts as a failure, and the next is tried.
  isValid: (value: unknown) => value is T;
  maxOutputTokens: number;
  // The incoming request's signal, so leaving the page stops the work.
  signal: AbortSignal;
}): Promise<GeminiResult<T>> {
  const { systemInstruction, userMessage, responseJsonSchema, isValid, maxOutputTokens, signal } = params;
  const startTime = Date.now();
  let lastProblem: "rateLimited" | "busy" | null = null;

  for (const model of MODEL_FALLBACK_CHAIN) {
    if (signal.aborted) return { ok: false, reason: "cancelled" };

    const timeLeft = TOTAL_TIME_LIMIT_MS - (Date.now() - startTime);
    if (timeLeft < MIN_MODEL_TIME_MS) {
      console.warn(`Stopping: ${(Math.max(0, timeLeft) / 1000).toFixed(1)}s left, not enough to try another model`);
      lastProblem = "busy";
      break;
    }

    const skipUntil = skipModelUntil.get(model);
    if (skipUntil && Date.now() < skipUntil) {
      console.log(`Skipping ${model}: in cooldown`);
      continue;
    }

    const modelStart = Date.now();
    const took = () => `${((Date.now() - modelStart) / 1000).toFixed(1)}s`;

    // A hard stopwatch for this model. The SDK's own timeout applies to
    // each attempt separately, so with a retry one model could take twice
    // as long. This cuts the model off at its time limit, retry included.
    const modelTimeLimit = Math.min(PER_MODEL_TIMEOUT_MS, timeLeft);
    const stopwatch = new AbortController();
    const timer = setTimeout(() => stopwatch.abort(), modelTimeLimit);

    try {
      const response = await ai.models.generateContent({
        model,
        config: {
          systemInstruction,
          responseMimeType: "application/json",
          responseJsonSchema,
          temperature: 0,
          seed: 42,
          maxOutputTokens,
          // Stops if the student leaves OR this model's time runs out.
          abortSignal: AbortSignal.any([signal, stopwatch.signal]),
          httpOptions: {
            timeout: modelTimeLimit,
            // "Overloaded" (503) is often brief on the free tier: wait 2
            // seconds and ask the same model once more before moving on.
            retryOptions: { attempts: 2, initialDelay: 2, maxDelay: 2, httpStatusCodes: [503] },
          },
          ...getThinkingConfig(model),
        },
        contents: [{ role: "user", parts: [{ text: userMessage }] }],
      });

      const usage = response.usageMetadata;
      if (usage) {
        console.log(
          `${model} tokens: prompt ${usage.promptTokenCount ?? "?"}, ` +
            `cached ${usage.cachedContentTokenCount ?? 0}, ` +
            `thinking ${usage.thoughtsTokenCount ?? 0}, ` +
            `output ${usage.candidatesTokenCount ?? "?"}`
        );
      }

      const parsed: unknown = JSON.parse(response.text ?? "");
      if (!isValid(parsed)) {
        console.error(`${model} returned JSON in the wrong shape after ${took()}`);
        continue;
      }
      return { ok: true, value: parsed, model, ms: Date.now() - startTime };
    } catch (err) {
      if (signal.aborted) return { ok: false, reason: "cancelled" };

      const e = err as { status?: unknown; error?: { status?: unknown }; message?: string; name?: string };
      const status = e?.status ?? e?.error?.status;
      const isRateLimited = status === 429 || status === "RESOURCE_EXHAUSTED";
      // 503 = busy, 504 = Google ran out of time on its end. Both mean
      // "try another model and skip this one for a minute".
      const isOverloaded =
        status === 503 || status === "UNAVAILABLE" || status === 504 || status === "DEADLINE_EXCEEDED";
      const isUnavailable = status === 404 || status === 403;
      const isTimeout = stopwatch.signal.aborted || e?.name === "AbortError" || /timed? ?out/i.test(e?.message ?? "");

      if (isRateLimited || isOverloaded || isTimeout) {
        console.warn(`${model} ${isRateLimited ? "rate-limited" : isTimeout ? "too slow" : "overloaded"} after ${took()}, trying next model`);
        skipModelUntil.set(model, Date.now() + BUSY_COOLDOWN_MS);
        lastProblem = isRateLimited ? "rateLimited" : "busy";
      } else if (isUnavailable) {
        console.warn(`${model} not available to this API key (${status}), skipping it for an hour`);
        skipModelUntil.set(model, Date.now() + UNAVAILABLE_COOLDOWN_MS);
      } else {
        console.error(`${model} failed after ${took()}:`, e?.message ?? err);
      }
    } finally {
      clearTimeout(timer);
    }
  }

  if (signal.aborted) return { ok: false, reason: "cancelled" };
  return { ok: false, reason: lastProblem ?? "failed" };
}