import React from "react";
import type { SearchResult } from "../types";
import {
  formatPersianNumber,
  splitHighlightSegments,
} from "../utils/highlight";

interface ResultsListProps {
  results: SearchResult[];
  selectedDocId: number | null;
  onSelect: (result: SearchResult) => void;
}

function getRankBadgeClass(rank: number, isSelected: boolean): string {
  if (isSelected) {
    return "bg-indigo-600 text-white shadow-sm shadow-indigo-600/30";
  }
  if (rank === 1) {
    return "bg-amber-100 text-amber-800 ring-1 ring-amber-300";
  }
  if (rank === 2) {
    return "bg-slate-200 text-slate-800 ring-1 ring-slate-300";
  }
  if (rank === 3) {
    return "bg-orange-100 text-orange-800 ring-1 ring-orange-200";
  }
  return "bg-slate-100 text-slate-600";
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
        const scorePct = Math.max(0, Math.min(100, item.score * 100));
        const matchedTerms = item.terms.map((t) => t.term);
        const snippetSegments = splitHighlightSegments(
          item.snippet,
          matchedTerms
        );

        return (
          <button
            key={item.doc_id}
            type="button"
            onClick={() => onSelect(item)}
            className={`group relative w-full overflow-hidden rounded-2xl border p-4 text-right transition-all duration-150 ${
              isSelected
                ? "border-indigo-500 bg-white shadow-md shadow-indigo-900/5 ring-2 ring-indigo-500/20"
                : "border-slate-200/90 bg-white hover:border-indigo-300 hover:shadow-sm"
            }`}
          >
            {/* Active indicator strip on right edge (RTL) */}
            {isSelected && (
              <span
                className="absolute inset-y-0 right-0 w-1 bg-gradient-to-b from-indigo-600 to-teal-500"
                aria-hidden="true"
              />
            )}

            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span
                  className={`inline-flex h-7 min-w-7 items-center justify-center rounded-lg px-2 font-mono text-xs font-bold transition ${getRankBadgeClass(
                    item.rank,
                    isSelected
                  )}`}
                >
                  #{item.rank}
                </span>
                <div className="flex flex-col">
                  <span className="text-xs font-semibold text-slate-800">
                    سند شماره{" "}
                    <span className="font-mono text-indigo-700">
                      {formatPersianNumber(item.doc_id)}
                    </span>
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {item.terms.length} واژه مشترک
                  </span>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1">
                <span
                  className={`rounded-lg px-2.5 py-0.5 font-mono text-xs font-bold ring-1 ${
                    item.score >= 0.999
                      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
                      : isSelected
                        ? "bg-indigo-50 text-indigo-700 ring-indigo-200"
                        : "bg-slate-50 text-slate-700 ring-slate-200"
                  }`}
                  dir="ltr"
                >
                  {item.score.toFixed(4)}
                </span>
                <div
                  className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100"
                  title={`شباهت کسینوسی: ${scorePct.toFixed(1)}%`}
                >
                  <div
                    className={`h-full rounded-full transition-all duration-300 ${
                      item.score >= 0.999
                        ? "bg-emerald-500"
                        : "bg-gradient-to-l from-indigo-500 to-teal-500"
                    }`}
                    style={{ width: `${Math.max(4, scorePct)}%` }}
                  />
                </div>
              </div>
            </div>

            <p className="line-clamp-3 text-sm leading-7 text-slate-600 group-hover:text-slate-800">
              {snippetSegments.map((seg, idx) =>
                seg.highlighted ? (
                  <mark
                    key={idx}
                    className="rounded bg-amber-100/90 px-0.5 font-medium text-slate-900"
                  >
                    {seg.text}
                  </mark>
                ) : (
                  <React.Fragment key={idx}>{seg.text}</React.Fragment>
                )
              )}
            </p>

            {/* Top matched terms preview */}
            {item.terms.length > 0 && (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {item.terms.slice(0, 4).map((t) => (
                  <span
                    key={t.term}
                    className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] text-slate-600"
                  >
                    {t.term}
                  </span>
                ))}
                {item.terms.length > 4 && (
                  <span className="rounded-md bg-slate-50 px-2 py-0.5 text-[11px] text-slate-400">
                    +{item.terms.length - 4} واژه دیگر
                  </span>
                )}
              </div>
            )}
          </button>
        );
      })}
    </div>
  );
};
