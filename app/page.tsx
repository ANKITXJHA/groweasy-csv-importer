"use client";

import { useState } from "react";
import Papa from "papaparse";
import UploadDropzone from "@/components/UploadDropzone";
import PreviewTable from "@/components/PreviewTable";
import ResultTable from "@/components/ResultTable";
import { ImportResponse } from "@/lib/types";

type Step = "upload" | "preview" | "processing" | "result";

export default function Home() {
  const [step, setStep] = useState<Step>("upload");
  const [fileName, setFileName] = useState("");
  const [headers, setHeaders] = useState<string[]>([]);
  const [rows, setRows] = useState<Record<string, string>[]>([]);
  const [result, setResult] = useState<ImportResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFile(file: File) {
    setError(null);
    setFileName(file.name);
    Papa.parse<Record<string, string>>(file, {
      header: true,
      skipEmptyLines: true,
      complete: (res) => {
        const parsedRows = res.data.filter((r) =>
          Object.values(r).some((v) => v && v.toString().trim() !== "")
        );
        if (parsedRows.length === 0) {
          setError("Couldn't find any data rows in this CSV.");
          return;
        }
        setHeaders(res.meta.fields || Object.keys(parsedRows[0]));
        setRows(parsedRows);
        setStep("preview");
      },
      error: (err) => setError(`Failed to parse CSV: ${err.message}`),
    });
  }

  async function handleConfirm() {
    setStep("processing");
    setError(null);
    try {
      const res = await fetch("/api/import-leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ rows }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data?.error || "Import failed.");
      }
      setResult(data as ImportResponse);
      setStep("result");
    } catch (err: any) {
      setError(err?.message || "Something went wrong during import.");
      setStep("preview");
    }
  }

  function reset() {
    setStep("upload");
    setFileName("");
    setHeaders([]);
    setRows([]);
    setResult(null);
    setError(null);
  }

  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-8">
      <header className="mb-8">
        <h1 className="text-2xl font-bold text-white sm:text-3xl">
          GrowEasy <span className="text-orange-400">AI CSV Importer</span>
        </h1>
        <p className="mt-2 text-sm text-gray-400">
          Upload any CSV export — Facebook, Google Ads, Excel, or a manual sheet
          — and let AI map it into GrowEasy CRM format.
        </p>
      </header>

      <Steps current={step} />

      {error && (
        <div className="mb-6 rounded-lg border border-red-800 bg-red-950/40 px-4 py-3 text-sm text-red-300">
          {error}
        </div>
      )}

      {step === "upload" && <UploadDropzone onFileSelected={handleFile} />}

      {step === "preview" && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-gray-400">
              <span className="font-medium text-gray-200">{fileName}</span> ·{" "}
              {rows.length} row{rows.length !== 1 ? "s" : ""} detected
            </p>
            <button
              onClick={reset}
              className="text-sm text-gray-500 hover:text-gray-300"
            >
              Upload a different file
            </button>
          </div>
          <PreviewTable headers={headers} rows={rows} />
          <div className="mt-6 flex justify-end">
            <button
              onClick={handleConfirm}
              className="rounded-lg bg-orange-500 px-6 py-2.5 font-semibold text-white transition-colors hover:bg-orange-600"
            >
              Confirm &amp; Import with AI
            </button>
          </div>
        </div>
      )}

      {step === "processing" && (
        <div className="flex flex-col items-center justify-center rounded-xl border border-gray-800 bg-gray-900/40 py-20">
          <div className="mb-4 h-10 w-10 animate-spin rounded-full border-4 border-gray-700 border-t-orange-400" />
          <p className="text-gray-300">
            AI is mapping your {rows.length} rows into CRM format…
          </p>
          <p className="mt-1 text-xs text-gray-500">
            This can take a bit for larger files.
          </p>
        </div>
      )}

      {step === "result" && result && (
        <div>
          <div className="mb-4 flex items-center justify-between">
            <p className="text-sm text-gray-400">
              Import complete for{" "}
              <span className="font-medium text-gray-200">{fileName}</span>
            </p>
            <button
              onClick={reset}
              className="text-sm text-gray-500 hover:text-gray-300"
            >
              Import another file
            </button>
          </div>
          <ResultTable result={result} />
        </div>
      )}
    </main>
  );
}

function Steps({ current }: { current: Step }) {
  const items: { key: Step; label: string }[] = [
    { key: "upload", label: "1. Upload" },
    { key: "preview", label: "2. Preview" },
    { key: "processing", label: "3. Confirm" },
    { key: "result", label: "4. Result" },
  ];
  const order: Step[] = ["upload", "preview", "processing", "result"];
  const currentIdx = order.indexOf(current);

  return (
    <div className="mb-8 flex flex-wrap gap-2">
      {items.map((it, i) => (
        <div
          key={it.key}
          className={`rounded-full px-3 py-1 text-xs font-medium ${
            i <= currentIdx
              ? "bg-orange-500/20 text-orange-300"
              : "bg-gray-800 text-gray-500"
          }`}
        >
          {it.label}
        </div>
      ))}
    </div>
  );
}
