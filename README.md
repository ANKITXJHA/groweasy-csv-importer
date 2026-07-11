# GrowEasy AI CSV Importer

An AI-powered CSV importer that accepts CRM lead exports in **any column layout**
(Facebook Lead Export, Google Ads Export, Excel sheets, real estate CRM exports,
sales reports, manually created spreadsheets) and intelligently maps them into the
GrowEasy CRM schema using Google's Gemini model.

Built with **Next.js (App Router)**, Tailwind CSS, and the Gemini API — frontend
and backend live in a single Next.js app (API routes act as the backend), so the
whole project deploys as one Vercel project.

## Features

- Drag & drop or click-to-browse CSV upload
- Client-side CSV parsing + preview table (sticky headers, horizontal & vertical
  scroll, responsive) — no AI calls happen until you confirm
- Confirm step triggers a single backend call which batches rows and sends them
  to Gemini for field mapping
- AI extraction into the fixed GrowEasy CRM schema, with:
  - Enum validation for `crm_status` and `data_source`
  - Multiple email/phone handling (first one kept, rest folded into `crm_note`)
  - Automatic skipping of rows with no email and no phone number
  - Retry-once logic per batch on transient AI/parsing failures
- Results view with Imported / Skipped tabs and total counts

## Tech Stack

- **Frontend & Backend:** Next.js 14 (App Router, TypeScript)
- **Styling:** Tailwind CSS
- **CSV Parsing:** PapaParse
- **AI:** Google Gemini (`gemini-2.0-flash`) via `@google/generative-ai`

## Setup

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Copy `.env.example` to `.env.local` and add your Gemini API key:

```bash
cp .env.example .env.local
```

```
GEMINI_API_KEY=your_gemini_api_key_here
```

Get a free API key from [Google AI Studio](https://aistudio.google.com/apikey).

### 3. Run locally

```bash
npm run dev
```

Visit [http://localhost:3000](http://localhost:3000).

### 4. Try it

Use the included `sample-messy-lead-export.csv` (deliberately uses unusual
column names like "Full Name", "Enquiry Date", "Remarks") to see the AI mapping
in action, including a row that gets skipped (no email or phone) and a row with
multiple phone numbers.

## Deployment (Vercel)

1. Push this repo to GitHub.
2. Import the repo at [vercel.com/new](https://vercel.com/new).
3. Add the `GEMINI_API_KEY` environment variable in the Vercel project settings.
4. Deploy. Vercel builds and hosts both the frontend and the `/api/import-leads`
   backend route automatically.

## Project Structure

```
app/
  page.tsx                 # Main UI: upload -> preview -> confirm -> results
  layout.tsx
  globals.css
  api/
    import-leads/
      route.ts             # Backend API: batches rows, calls Gemini, returns JSON
components/
  UploadDropzone.tsx        # Drag & drop / file picker
  PreviewTable.tsx           # Raw CSV preview (Step 2)
  ResultTable.tsx             # AI-parsed results (Step 4)
lib/
  types.ts                  # Shared CRM record types
  gemini.ts                 # Prompt engineering + batching + Gemini calls
sample-messy-lead-export.csv
```

## How the AI mapping works

Each upload is split into batches of 12 rows. Every batch is sent to Gemini with
a detailed system prompt describing the full GrowEasy CRM schema, the fixed enum
values for `crm_status` and `data_source`, and rules for handling multiple
emails/phones and unmappable rows. Gemini returns strict JSON
(`{ imported: [...], skipped: [...] }`), which is merged across batches before
being returned to the frontend. See `lib/gemini.ts` for the full prompt.

## Notes / Assumptions

- No database is used — the app is stateless; each import is processed and
  returned directly to the browser.
- Batch size (12 rows) balances AI accuracy against speed; can be tuned in
  `lib/gemini.ts`.
- Max upload size: 5MB / 2000 rows, adjustable in `UploadDropzone.tsx` and
  `app/api/import-leads/route.ts`.
