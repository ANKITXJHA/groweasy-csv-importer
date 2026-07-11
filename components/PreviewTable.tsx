"use client";

interface Props {
  headers: string[];
  rows: Record<string, string>[];
  maxRowsShown?: number;
}

export default function PreviewTable({ headers, rows, maxRowsShown = 50 }: Props) {
  const shown = rows.slice(0, maxRowsShown);

  return (
    <div className="w-full">
      <div className="max-h-[420px] overflow-auto rounded-xl border border-gray-800">
        <table className="w-full min-w-max text-left text-sm">
          <thead className="sticky top-0 z-10 bg-gray-900">
            <tr>
              {headers.map((h) => (
                <th
                  key={h}
                  className="whitespace-nowrap border-b border-gray-800 px-4 py-3 font-semibold text-gray-300"
                >
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map((row, i) => (
              <tr
                key={i}
                className={i % 2 === 0 ? "bg-gray-950/40" : "bg-gray-900/40"}
              >
                {headers.map((h) => (
                  <td
                    key={h}
                    className="whitespace-nowrap px-4 py-2.5 text-gray-300"
                  >
                    {row[h] ?? ""}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {rows.length > maxRowsShown && (
        <p className="mt-2 text-xs text-gray-500">
          Showing first {maxRowsShown} of {rows.length} rows.
        </p>
      )}
    </div>
  );
}
