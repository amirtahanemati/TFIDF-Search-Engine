import React from "react";
import type { SearchResult } from "../types";

interface ResultsListProps {
  results: SearchResult[];
  selectedDocId: number | null;
  onSelect: (result: SearchResult) => void;
}

export const ResultsList: React.FC<ResultsListProps> = ({
  results,
  selectedDocId,
  onSelect,
}) => {
  return (
    <div className="space-y-3">
      {results.map((item) => {
        const isSelected = item.doc_id === selectedDocId;
        return (
          <button
            key={item.doc_id}
            type="button"
            onClick={() => onSelect(item)}
            className={`w-full rounded-xl border p-4 text-right transition ${
              isSelected
                ? "border-indigo-500 bg-indigo-50/70 shadow-sm ring-1 ring-indigo-300"
                : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
            }`}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex h-6 min-w-6 items-center justify-center rounded-full bg-indigo-600 px-2 text-xs font-bold text-white">
                  {item.rank}
                </span>
                <span className="text-xs font-medium text-slate-600">
                  شناسه سند:{" "}
                  <span className="font-mono font-semibold text-slate-900">
                    {item.doc_id}
                  </span>
                </span>
              </div>
              <span
                className="rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-semibold text-emerald-700 ring-1 ring-emerald-200"
                dir="ltr"
              >
                {item.score.toFixed(4)}
              </span>
            </div>
            <p className="line-clamp-3 text-sm leading-relaxed text-slate-700">
              {item.snippet}
            </p>
          </button>
        );
      })}
    </div>
  );
};
