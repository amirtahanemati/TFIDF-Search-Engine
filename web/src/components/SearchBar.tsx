import React from "react";
import type { SearchMode } from "../types";

interface SearchBarProps {
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  queryText: string;
  onQueryTextChange: (value: string) => void;
  docIdInput: string;
  onDocIdInputChange: (value: string) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
}

export const SearchBar: React.FC<SearchBarProps> = ({
  mode,
  onModeChange,
  queryText,
  onQueryTextChange,
  docIdInput,
  onDocIdInputChange,
  loading,
  onSubmit,
}) => {
  return (
    <form
      onSubmit={onSubmit}
      className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
    >
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => onModeChange("text")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            mode === "text"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          جستجوی متنی / سند
        </button>
        <button
          type="button"
          onClick={() => onModeChange("doc_id")}
          className={`rounded-lg px-4 py-2 text-sm font-medium transition ${
            mode === "doc_id"
              ? "bg-indigo-600 text-white shadow-sm"
              : "bg-slate-100 text-slate-700 hover:bg-slate-200"
          }`}
        >
          جستجو با شناسه سند (doc_id)
        </button>
      </div>

      <div className="flex flex-col gap-3 sm:flex-row">
        {mode === "text" ? (
          <textarea
            rows={2}
            value={queryText}
            onChange={(e) => onQueryTextChange(e.target.value)}
            placeholder="عبارت جستجو یا متن سند را وارد کنید (مثلاً: تیم ملی والیبال المپیک سیدنی)..."
            className="w-full resize-y rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
          />
        ) : (
          <input
            type="number"
            min={1}
            value={docIdInput}
            onChange={(e) => onDocIdInputChange(e.target.value)}
            placeholder="شماره خط سند در پیکره را وارد کنید (مثلاً: 1)"
            className="w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder-slate-400 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
            dir="ltr"
          />
        )}

        <button
          type="submit"
          disabled={loading}
          className="shrink-0 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {loading ? "در حال جستجو..." : "جستجو"}
        </button>
      </div>
    </form>
  );
};
