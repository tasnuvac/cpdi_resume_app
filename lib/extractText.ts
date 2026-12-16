import mammoth from "mammoth";
// Import order matters here: pdf-parse/worker must be imported BEFORE
// pdf-parse itself. This sets up the canvas factory and polyfills the
// DOMMatrix/ImageData/Path2D globals that pdfjs-dist (used internally by
// pdf-parse) expects. Without this exact order, it works locally by
// coincidence but breaks on Vercel, since the bundler only includes files
// it sees statically imported — this import is what makes that happen.
// Kept as require() on purpose (not import): this exact setup is what
// was confirmed to work on Vercel, so the lint rule is switched off here
// instead of changing how the library loads.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { CanvasFactory } = require("pdf-parse/worker");
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PDFParse } = require("pdf-parse");

export type ExtractedResume = {
  text: string;
  // Web addresses behind clickable text. A header that shows only the
  // words "LinkedIn | GitHub" has the real URLs hidden in the file's
  // links, not in its text, so they're collected separately. Used only
  // to detect which contact links exist; they're never sent to the AI.
  links: string[];
};

/**
 * Extracts plain text, plus the URLs of any clickable links, from an
 * uploaded PDF or DOCX File.
 * Throws if the file type isn't supported or extraction fails.
 */
export async function extractTextFromFile(file: File): Promise<ExtractedResume> {
  const arrayBuffer = await file.arrayBuffer();
  const buffer = Buffer.from(arrayBuffer);

  const fileName = file.name.toLowerCase();

  if (fileName.endsWith(".docx")) {
    const [raw, html] = await Promise.all([
      mammoth.extractRawText({ buffer }),
      // Used for the text (it keeps bullet points) and to find link
      // addresses (href="...").
      mammoth.convertToHtml({ buffer }),
    ]);
    const links = [...html.value.matchAll(/href="([^"]+)"/g)].map((m) => m[1]);
    // The plain-text version drops the "•" from Word bullet points, so
    // bullets looked like paragraphs and the Experience check asked
    // students to add bullets they already had. The HTML version marks
    // each bullet as a list item, so the text is built from that.
    // The plain text is the fallback if the HTML comes back empty.
    const text = htmlToText(html.value) || raw.value.trim();
    return { text, links };
  }

  if (fileName.endsWith(".pdf")) {
    const parser = new PDFParse({ data: buffer, CanvasFactory });
    try {
      const result = await parser.getText();
      return { text: result.text.trim(), links: await getPdfLinks(parser) };
    } finally {
      await parser.destroy();
    }
  }

  throw new Error(
    `Unsupported file type: ${file.name}. Only PDF and DOCX are supported.`
  );
}

// Reads the link annotations on every page. If this fails for an unusual
// PDF, the check still runs; it just can't see hidden links.
async function getPdfLinks(parser: { getInfo: (p: object) => Promise<unknown> }): Promise<string[]> {
  try {
    const info = (await parser.getInfo({ parsePageInfo: true })) as {
      pages?: { links?: { url?: string }[] }[];
    };
    return (info.pages ?? []).flatMap((page) => (page.links ?? []).map((l) => l.url ?? "")).filter(Boolean);
  } catch {
    return [];
  }
}
// Turns the DOCX reader's HTML into plain text: one line per paragraph,
// heading, or table row, with "• " in front of each bullet point.
function htmlToText(html: string): string {
  return html
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<\/(p|h[1-6]|li|tr|ul|ol|table)>/gi, "\n")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/td>/gi, " ")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;/g, " ")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/&amp;/g, "&")
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .filter(Boolean)
    .join("\n")
    .trim();
}
