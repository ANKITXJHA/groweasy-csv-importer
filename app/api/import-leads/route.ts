import { NextRequest, NextResponse } from "next/server";
import { extractCrmRecords } from "@/lib/gemini";
import { ImportResponse } from "@/lib/types";

export const maxDuration = 60; // allow AI batch processing time on serverless

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const rows: Record<string, string>[] = body?.rows;

    if (!Array.isArray(rows) || rows.length === 0) {
      return NextResponse.json(
        { error: "No CSV rows provided. Expected { rows: [...] } in body." },
        { status: 400 }
      );
    }

    if (rows.length > 2000) {
      return NextResponse.json(
        { error: "CSV too large. Please upload up to 2000 rows at a time." },
        { status: 400 }
      );
    }

    const { imported, skipped } = await extractCrmRecords(rows);

    const response: ImportResponse = {
      imported,
      skipped,
      totalImported: imported.length,
      totalSkipped: skipped.length,
      totalRows: rows.length,
    };

    return NextResponse.json(response, { status: 200 });
  } catch (err: any) {
    console.error("Import error:", err);
    return NextResponse.json(
      { error: err?.message || "Unexpected server error during import." },
      { status: 500 }
    );
  }
}
