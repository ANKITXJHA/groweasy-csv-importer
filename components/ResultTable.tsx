"use client";

import { useState } from "react";
import { CRM_FIELDS, ImportResponse } from "@/lib/types";

export default function ResultTable({ result }: { result: ImportResponse }) {
  const [tab, setTab] = useState<"imported" | "skipped">("imported");

  return (
    <div className="w-full">
      <div className="mb-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
        <StatCard label="Total Rows" value={result.totalRows} color="text-gray-200" />
        <StatCard
          label="Imported"
          value={result.totalImported}
          color="text-emerald-400"
        />
        <StatCard label="Skipped" value={result.totalSkipped} color="text-red-400" />
        <StatCard
          label="Success Rate"
          value={
            result.totalRows > 0
              ? `${Math.round((result.totalImported / result.totalRows) * 100)}%`
              : "0%"
          }
          color="text-orange-400"
        />
      </div>

      <div className="mb-3 flex gap-2">
        <button
          onClick={() => setTab("imported")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            tab === "imported"
              ? "bg-orange-500 text-white"
              : "bg-gray-800 text-gray-300 hover:bg-gray-700"
          }`}
        >
          Imported ({result.totalImported})
        </button>
        <button
          onClick={() => setTab("skipped")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
            tab === "skipped"
              ? "bg-orange-500 text-white"
              : "bg-gray-800 text-gray-300 hover:bg-gray-700"
          }`}
        >
          Skipped ({result.totalSkipped})
        </button>
      </div>

      {tab === "imported" ? (
        <div className="max-h-[420px] overflow-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="sticky top-0 z-10 bg-gray-900">
              <tr>
                {CRM_FIELDS.map((f) => (
                  <th
                    key={f}
                    className="whitespace-nowrap border-b border-gray-800 px-4 py-3 font-semibold text-gray-300"
                  >
                    {f}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {result.imported.map((rec, i) => (
                <tr
                  key={i}
                  className={i % 2 === 0 ? "bg-gray-950/40" : "bg-gray-900/40"}
                >
                  {CRM_FIELDS.map((f) => (
                    <td
                      key={f}
                      className="whitespace-nowrap px-4 py-2.5 text-gray-300"
                    >
                      {rec[f] || <span className="text-gray-600">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
          {result.imported.length === 0 && (
            <p className="p-4 text-sm text-gray-500">No records imported.</p>
          )}
        </div>
      ) : (
        <div className="max-h-[420px] overflow-auto rounded-xl border border-gray-800">
          <table className="w-full min-w-max text-left text-sm">
            <thead className="sticky top-0 z-10 bg-gray-900">
              <tr>
                <th className="whitespace-nowrap border-b border-gray-800 px-4 py-3 font-semibold text-gray-300">
                  Reason
                </th>
                <th className="whitespace-nowrap border-b border-gray-800 px-4 py-3 font-semibold text-gray-300">
                  Original Row
                </th>
              </tr>
            </thead>
            <tbody>
              {result.skipped.map((s, i) => (
                <tr
                  key={i}
                  className={i % 2 === 0 ? "bg-gray-950/40" : "bg-gray-900/40"}
                >
                  <td className="whitespace-nowrap px-4 py-2.5 text-red-400">
                    {s.reason}
                  </td>
                  <td className="px-4 py-2.5 text-gray-400">
                    {JSON.stringify(s.original)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {result.skipped.length === 0 && (
            <p className="p-4 text-sm text-gray-500">No records skipped.</p>
          )}
        </div>
      )}
    </div>
  );
}

function StatCard({
  label,
  value,
  color,
}: {
  label: string;
  value: string | number;
  color: string;
}) {
  return (
    <div className="rounded-xl border border-gray-800 bg-gray-900/40 p-4">
      <p className="text-xs uppercase tracking-wide text-gray-500">{label}</p>
      <p className={`mt-1 text-2xl font-bold ${color}`}>{value}</p>
    </div>
  );
}
