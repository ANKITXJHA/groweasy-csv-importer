import { GoogleGenAI } from "@google/genai";
import { CrmRecord, SkippedRecord } from "./types";

const MODEL_NAME = "gemini-flash-latest";

function getClient() {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is not set. Add it to your environment variables."
    );
  }
  return new GoogleGenAI({ apiKey });
}

const SYSTEM_INSTRUCTIONS = `You are a data-mapping engine for a real-estate CRM called GrowEasy.

You will receive an array of raw CSV rows (as JSON objects). Each row's keys are the
ORIGINAL column headers from an arbitrary CSV export (Facebook Lead Export, Google Ads
Export, Excel sheets, real estate CRM exports, sales reports, marketing agency CSVs, or
manually created spreadsheets). Column names, casing, order, and structure are NOT fixed
and will vary between uploads.

Your job: intelligently map each row's available fields into the GrowEasy CRM schema below,
using semantic understanding of column names and cell values (not just exact string matches).

TARGET CRM SCHEMA (return exactly these keys for every kept record):
- created_at: lead creation date/time. Must be a string parseable by JavaScript's
  "new Date(created_at)". Prefer "YYYY-MM-DD HH:mm:ss" format. If no date is present in the
  row, use an empty string "".
- name: the lead's full name.
- email: the lead's PRIMARY email address (first one found).
- country_code: phone country code including the leading "+", e.g. "+91". Infer "+91" if a
  10-digit Indian-style mobile number is present with no explicit code and no other country
  signal exists. If truly unknown, leave "".
- mobile_without_country_code: the phone number WITHOUT country code, digits only (no
  spaces, dashes, or parentheses).
- company: company or organization name if present, else "".
- city: city name if present, else "".
- state: state/province name if present, else "".
- country: country name if present, else "".
- lead_owner: the salesperson/agent/owner assigned to this lead if present, else "".
- crm_status: MUST be exactly one of: "GOOD_LEAD_FOLLOW_UP", "DID_NOT_CONNECT", "BAD_LEAD",
  "SALE_DONE". Infer from any status/remarks/notes column using semantic judgment (e.g.
  "interested, follow up" -> GOOD_LEAD_FOLLOW_UP; "not reachable", "no response" ->
  DID_NOT_CONNECT; "not interested", "junk", "spam" -> BAD_LEAD; "closed", "booked",
  "converted", "deal done" -> SALE_DONE). If nothing indicates status, use "".
- crm_note: free-text notes. Put here: any remarks/comments, follow-up notes, extra phone
  numbers beyond the first, extra email addresses beyond the first, and any other useful
  information from the row that doesn't fit a schema field above. Combine multiple pieces of
  info with "; " as a separator. Keep it as plain text with NO raw newline characters (use
  "\\n" escape sequence only if a line break is truly necessary) so it stays valid inside a
  single CSV cell.
- data_source: MUST be exactly one of: "leads_on_demand", "meridian_tower", "eden_park",
  "varah_swamy", "sarjapur_plots". Infer only if the row confidently references one of these
  campaigns/projects/sources by name or clear context. If you are not confident, use "".
  NEVER invent a value outside this list.
- possession_time: property possession timeframe if mentioned (e.g. "Dec 2027", "Ready to
  move"), else "".
- description: any additional descriptive context about the lead/property/inquiry that
  doesn't belong elsewhere, else "".

RULES:
1. If a row has MULTIPLE email addresses: use the first as "email", append the rest into
   "crm_note".
2. If a row has MULTIPLE phone/mobile numbers: use the first as
   "mobile_without_country_code" (with its country_code), append the rest into "crm_note".
3. SKIP a row entirely (do not include it in "imported") if it has NEITHER a usable email
   NOR a usable mobile number. Instead, add it to "skipped" with a short "reason" string
   explaining why (e.g. "No email or mobile number found").
4. Never fabricate data. If a field cannot be found or confidently inferred, use "" (empty
   string) — except crm_status and data_source, which must be "" rather than a guessed
   enum value when unsure.
5. Preserve emails/phones exactly as given (just cleaned of formatting characters for the
   phone number).
6. Every returned record must remain safe to serialize as a single CSV row: no unescaped
   raw newlines inside any field.

OUTPUT FORMAT — respond with ONLY valid JSON (no markdown fences, no commentary, no
explanation text before or after), matching exactly this shape:

{
  "imported": [ { "created_at": "...", "name": "...", "email": "...", "country_code": "...", "mobile_without_country_code": "...", "company": "...", "city": "...", "state": "...", "country": "...", "lead_owner": "...", "crm_status": "...", "crm_note": "...", "data_source": "...", "possession_time": "...", "description": "..." } ],
  "skipped": [ { "original": { <the original row's fields as given> }, "reason": "..." } ]
}`;

interface BatchResult {
  imported: CrmRecord[];
  skipped: SkippedRecord[];
}

function extractJson(raw: string): any {
  let cleaned = raw.trim();
  // Strip markdown code fences if the model added them despite instructions.
  cleaned = cleaned.replace(/^```json\s*/i, "").replace(/^```\s*/i, "");
  cleaned = cleaned.replace(/\s*```$/i, "");
  const firstBrace = cleaned.indexOf("{");
  const lastBrace = cleaned.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace !== -1) {
    cleaned = cleaned.slice(firstBrace, lastBrace + 1);
  }
  return JSON.parse(cleaned);
}

async function processBatch(
  rows: Record<string, string>[],
  attempt = 1
): Promise<BatchResult> {
  const client = getClient();

  const userPrompt = `${SYSTEM_INSTRUCTIONS}\n\nCSV ROWS (JSON array, ${rows.length} rows):\n${JSON.stringify(
    rows,
    null,
    2
  )}`;

  try {
    const result = await client.models.generateContent({
      model: MODEL_NAME,
      contents: userPrompt,
      config: {
        temperature: 0.1,
        responseMimeType: "application/json",
      },
    });
    const text = result.text ?? "";
    const parsed = extractJson(text);

    const imported: CrmRecord[] = Array.isArray(parsed.imported)
      ? parsed.imported
      : [];
    const skipped: SkippedRecord[] = Array.isArray(parsed.skipped)
      ? parsed.skipped
      : [];

    return { imported, skipped };
  } catch (err: any) {
    console.error(
      `Gemini batch attempt ${attempt} failed:`,
      err?.message || err
    );
    // Retry once on transient/parse failure before giving up on this batch.
    if (attempt < 2) {
      await new Promise((r) => setTimeout(r, 800));
      return processBatch(rows, attempt + 1);
    }
    // Final failure: mark whole batch as skipped rather than crash the request.
    return {
      imported: [],
      skipped: rows.map((r) => ({
        original: r,
        reason: `AI processing failed: ${err?.message || "unknown error"}`,
      })),
    };
  }
}

export async function extractCrmRecords(
  rows: Record<string, string>[],
  batchSize = 12
): Promise<BatchResult> {
  const batches: Record<string, string>[][] = [];
  for (let i = 0; i < rows.length; i += batchSize) {
    batches.push(rows.slice(i, i + batchSize));
  }

  const results = await Promise.all(batches.map((batch) => processBatch(batch)));

  return results.reduce(
    (acc, curr) => ({
      imported: [...acc.imported, ...curr.imported],
      skipped: [...acc.skipped, ...curr.skipped],
    }),
    { imported: [] as CrmRecord[], skipped: [] as SkippedRecord[] }
  );
}
