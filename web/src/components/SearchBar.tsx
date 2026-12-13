import React, { useEffect, useRef } from "react";
import type { SearchMode } from "../types";
import { CloseIcon, HashIcon, SearchIcon } from "./Icons";

interface SearchBarProps {
  mode: SearchMode;
  onModeChange: (mode: SearchMode) => void;
  queryText: string;
  onQueryTextChange: (value: string) => void;
  docIdInput: string;
  onDocIdInputChange: (value: string) => void;
  topK: number;
  onTopKChange: (value: number) => void;
  loading: boolean;
  onSubmit: (e: React.FormEvent) => void;
  onQuickSearch: (mode: SearchMode, value: string) => void;
}

const SAMPLE_TEXT_QUERIES = [
  "تیم ملی فوتبال ایران جام جهانی",
  "اقتصاد تورم بانک مرکزی",
  "دانشگاه تهران فناوری اطلاعات",
  "سینما جشنواره فیلم فجر",
];

const SAMPLE_DOC_IDS = ["1", "100", "2500"];

export const SearchBar: React.FC<SearchBarProps> = ({
  mode,
  onModeChange,
  queryText,
  onQueryTextChange,
  docIdInput,
  onDocIdInputChange,
  topK,
  onTopKChange,
  loading,
  onSubmit,
  onQuickSearch,
}) => {
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  // Auto-grow textarea cleanly from single-line (40px) up to ~5 lines (140px)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el || mode !== "text") return;
    el.style.height = "40px";
    const nextHeight = Math.min(Math.max(el.scrollHeight, 40), 140);
    el.style.height = `${nextHeight}px`;
  }, [queryText, mode]);

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (!loading) {
        onSubmit(e);
      }
    }
  };

  const hasInput =
    mode === "text" ? queryText.trim().length > 0 : docIdInput.trim().length > 0;

  return (
    <form
      onSubmit={onSubmit}
      className="rounded-3xl border border-slate-200/80 bg-white/95 p-5 shadow-xl shadow-slate-900/5 backdrop-blur sm:p-6"
    >
      {/* Mode tabs + top_k */}
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2.5 sm:gap-3">
        <div
          className="inline-flex w-full rounded-xl bg-slate-100 p-1 sm:w-auto"
          role="tablist"
          aria-label="حالت جستجو"
        >
          <button
            type="button"
            role="tab"
            aria-selected={mode === "text"}
            onClick={() => onModeChange("text")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-3.5 sm:text-sm ${
              mode === "text"
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <SearchIcon className="h-4 w-4" />
            جستجوی متنی
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === "doc_id"}
            onClick={() => onModeChange("doc_id")}
            className={`inline-flex flex-1 items-center justify-center gap-2 rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:flex-none sm:px-3.5 sm:text-sm ${
              mode === "doc_id"
                ? "bg-white text-indigo-700 shadow-sm ring-1 ring-slate-200/80"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <HashIcon className="h-4 w-4" />
            شناسه سند
          </button>
        </div>

        <div className="flex items-center gap-2 text-xs text-slate-500">
          <label htmlFor="topk-select" className="font-medium">
            تعداد نتایج:
          </label>
          <select
            id="topk-select"
            value={topK}
            onChange={(e) => onTopKChange(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-xs font-semibold text-slate-800 focus:border-indigo-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-200"
          >
            <option value={10}>10</option>
            <option value={20}>20</option>
            <option value={50}>50</option>
          </select>
        </div>
      </div>

      {/* Unified custom search bar */}
      <div className="flex items-center gap-1.5 rounded-2xl border border-slate-200 bg-slate-50/80 p-1.5 transition focus-within:border-indigo-500 focus-within:bg-white focus-within:ring-4 focus-within:ring-indigo-100 sm:gap-2">
        <div className="hidden h-10 w-9 shrink-0 items-center justify-center text-slate-400 sm:flex">
          {mode === "text" ? (
            <SearchIcon className="h-4 w-4" />
          ) : (
            <HashIcon className="h-4 w-4" />
          )}
        </div>

        {mode === "text" ? (
          <textarea
            ref={textareaRef}
            rows={1}
            value={queryText}
            onChange={(e) => onQueryTextChange(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="عبارت جستجو یا متن سند..."
            className="custom-scrollbar h-10 max-h-[140px] min-w-0 flex-1 resize-none bg-transparent py-2 pr-2 text-sm leading-6 text-slate-900 placeholder-slate-400 focus:outline-none sm:pr-0"
          />
        ) : (
          <input
            type="text"
            inputMode="numeric"
            value={docIdInput}
            onChange={(e) => onDocIdInputChange(e.target.value)}
            placeholder="doc_id (مثلاً: 1)"
            className="h-10 min-w-0 flex-1 bg-transparent px-2 font-mono text-sm text-slate-900 placeholder-slate-400 focus:outline-none sm:px-1"
            dir="ltr"
          />
        )}

        {hasInput && (
          <button
            type="button"
            onClick={() =>
              mode === "text" ? onQueryTextChange("") : onDocIdInputChange("")
            }
            title="پاک کردن"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl text-slate-400 transition hover:bg-slate-200/70 hover:text-slate-700"
          >
            <CloseIcon className="h-4 w-4" />
          </button>
        )}

        <button
          type="submit"
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 text-xs font-semibold text-white shadow-sm transition hover:bg-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 disabled:cursor-not-allowed disabled:opacity-60 sm:px-5 sm:text-sm"
        >
          {loading ? (
            <>
              <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              جستجو...
            </>
          ) : (
            <>
              <SearchIcon className="h-4 w-4" />
              جستجو
            </>
          )}
        </button>
      </div>

      {/* Quick samples */}
      <div className="custom-scrollbar mt-3 flex flex-nowrap items-center gap-1.5 overflow-x-auto pb-1 text-xs sm:flex-wrap sm:overflow-visible sm:pb-0">
        {mode === "text"
          ? SAMPLE_TEXT_QUERIES.map((sample) => (
              <button
                key={sample}
                type="button"
                disabled={loading}
                onClick={() => onQuickSearch("text", sample)}
                className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              >
                {sample}
              </button>
            ))
          : SAMPLE_DOC_IDS.map((sampleId) => (
              <button
                key={sampleId}
                type="button"
                disabled={loading}
                onClick={() => onQuickSearch("doc_id", sampleId)}
                className="shrink-0 whitespace-nowrap rounded-full border border-slate-200 bg-slate-50 px-2.5 py-1 font-mono text-slate-600 transition hover:border-indigo-300 hover:bg-indigo-50 hover:text-indigo-700 disabled:opacity-50"
              >
                <span dir="ltr">#{sampleId}</span>
              </button>
            ))}
      </div>
    </form>
  );
};
