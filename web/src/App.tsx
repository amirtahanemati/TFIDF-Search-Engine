import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  fetchDocument,
  fetchStats,
  searchByDocId,
  searchByText,
} from "./api";
import { DocumentDetail } from "./components/DocumentDetail";
import {
  AlertIcon,
  ClockIcon,
  DatabaseIcon,
  DocumentIcon,
  RefreshIcon,
  SearchIcon,
} from "./components/Icons";
import { MathFormula } from "./components/MathFormula";
import { ResultsList } from "./components/ResultsList";
import { SearchBar } from "./components/SearchBar";
import type {
  CorpusStats,
  SearchMode,
  SearchResponse,
  SearchResult,
} from "./types";
import { formatPersianNumber, toAsciiDigits } from "./utils/highlight";

export default function App() {
  const [stats, setStats] = useState<CorpusStats | null>(null);
  const [loadingStats, setLoadingStats] = useState(true);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [mode, setMode] = useState<SearchMode>("text");
  const [queryText, setQueryText] = useState("");
  const [docIdInput, setDocIdInput] = useState("");
  const [topK, setTopK] = useState(10);

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [response, setResponse] = useState<SearchResponse | null>(null);

  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(
    null
  );
  const [fullDocText, setFullDocText] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  const docCacheRef = useRef<Map<number, string>>(new Map());
  const searchAbortRef = useRef<AbortController | null>(null);
  const docAbortRef = useRef<AbortController | null>(null);
  const resultsRef = useRef<HTMLDivElement | null>(null);
  const detailRef = useRef<HTMLDivElement | null>(null);

  const loadStats = useCallback(() => {
    setLoadingStats(true);
    setStatsError(null);
    const controller = new AbortController();

    fetchStats(controller.signal)
      .then((data) => {
        setStats(data);
        setStatsError(null);
      })
      .catch((err: unknown) => {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setStats(null);
        setStatsError(
          err instanceof Error ? err.message : "خطا در دریافت آمار پیکره"
        );
      })
      .finally(() => {
        setLoadingStats(false);
      });

    return () => controller.abort();
  }, []);

  useEffect(() => {
    return loadStats();
  }, [loadStats]);

  useEffect(() => {
    return () => {
      searchAbortRef.current?.abort();
      docAbortRef.current?.abort();
    };
  }, []);

  const loadDocumentText = useCallback(
    async (docId: number, forceReload = false) => {
      docAbortRef.current?.abort();

      if (!forceReload && docCacheRef.current.has(docId)) {
        setFullDocText(docCacheRef.current.get(docId) ?? null);
        setDocError(null);
        setLoadingDoc(false);
        return;
      }

      const controller = new AbortController();
      docAbortRef.current = controller;

      setFullDocText(null);
      setDocError(null);
      setLoadingDoc(true);

      try {
        const doc = await fetchDocument(docId, controller.signal);
        docCacheRef.current.set(docId, doc.text);
        if (!controller.signal.aborted) {
          setFullDocText(doc.text);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setDocError(
          err instanceof Error ? err.message : "خطا در بارگذاری متن سند"
        );
      } finally {
        if (!controller.signal.aborted) {
          setLoadingDoc(false);
        }
      }
    },
    []
  );

  const handleSelectResult = useCallback(
    (result: SearchResult) => {
      setSelectedResult(result);
      void loadDocumentText(result.doc_id);
      if (window.innerWidth < 1024) {
        window.requestAnimationFrame(() => {
          detailRef.current?.scrollIntoView({
            behavior: "smooth",
            block: "start",
          });
        });
      }
    },
    [loadDocumentText]
  );

  const handleBackToResults = useCallback(() => {
    resultsRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  }, []);

  const executeSearch = useCallback(
    async (
      targetMode: SearchMode,
      rawValue: string,
      requestedTopK: number
    ) => {
      setSearchError(null);

      let parsedDocId: number | null = null;
      if (targetMode === "text") {
        if (!rawValue.trim()) {
          setSearchError("لطفاً متن پرس‌وجو را وارد کنید.");
          return;
        }
      } else {
        const ascii = toAsciiDigits(rawValue.trim());
        parsedDocId = Number.parseInt(ascii, 10);
        if (
          !/^\d+$/.test(ascii) ||
          !Number.isInteger(parsedDocId) ||
          parsedDocId < 1
        ) {
          setSearchError(
            "لطفاً یک شناسه سند معتبر (عدد صحیح مثبت) وارد کنید."
          );
          return;
        }
      }

      searchAbortRef.current?.abort();
      docAbortRef.current?.abort();

      const controller = new AbortController();
      searchAbortRef.current = controller;

      setSelectedResult(null);
      setFullDocText(null);
      setDocError(null);
      setSearching(true);

      try {
        const data =
          targetMode === "text"
            ? await searchByText(rawValue, requestedTopK, controller.signal)
            : await searchByDocId(
                parsedDocId as number,
                requestedTopK,
                controller.signal
              );

        if (controller.signal.aborted) return;

        setResponse(data);
        if (data.results.length > 0) {
          const first = data.results[0];
          setSelectedResult(first);
          void loadDocumentText(first.doc_id);
        }
      } catch (err: unknown) {
        if (err instanceof DOMException && err.name === "AbortError") return;
        setResponse(null);
        setSearchError(
          err instanceof Error ? err.message : "خطا در اجرای جستجو"
        );
      } finally {
        if (!controller.signal.aborted) {
          setSearching(false);
        }
      }
    },
    [loadDocumentText]
  );

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void executeSearch(
      mode,
      mode === "text" ? queryText : docIdInput,
      topK
    );
  };

  const handleQuickSearch = (targetMode: SearchMode, value: string) => {
    setMode(targetMode);
    if (targetMode === "text") {
      setQueryText(value);
    } else {
      setDocIdInput(value);
    }
    void executeSearch(targetMode, value, topK);
  };

  const handleSearchSimilar = (docId: number) => {
    const idStr = String(docId);
    setMode("doc_id");
    setDocIdInput(idStr);
    window.scrollTo({ top: 0, behavior: "smooth" });
    void executeSearch("doc_id", idStr, topK);
  };

  return (
    <div className="min-h-screen overflow-x-clip bg-[#f4f6fb] text-slate-900">
      {/* Compact Modern Header */}
      <header className="relative overflow-hidden bg-gradient-to-bl from-slate-950 via-indigo-950 to-slate-900 pb-14 pt-6 text-white sm:pb-16 sm:pt-7">
        <div
          className="pointer-events-none absolute -left-24 -top-24 h-64 w-64 rounded-full bg-indigo-500/20 blur-3xl"
          aria-hidden="true"
        />
        <div
          className="pointer-events-none absolute -bottom-24 right-10 h-56 w-56 rounded-full bg-teal-500/15 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative mx-auto max-w-6xl px-4">
          <div className="flex flex-wrap items-center justify-between gap-5">
            <div className="space-y-2">
              <div className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/10 px-3 py-0.5 text-[11px] font-medium text-indigo-100 backdrop-blur">
                <span
                  className={`h-2 w-2 rounded-full ${
                    stats
                      ? "bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.8)]"
                      : statsError
                        ? "bg-rose-400"
                        : "animate-pulse bg-amber-300"
                  }`}
                />
                {stats ? "متصل" : statsError ? "قطع" : "در حال اتصال..."}
              </div>
              <h1 className="text-xl font-extrabold tracking-tight text-white sm:text-2xl">
                موتور جستجوی TF-IDF همشهری
              </h1>
            </div>

            {/* Stats cards */}
            <div className="w-full sm:w-auto">
              {loadingStats ? (
                <div className="grid grid-cols-3 gap-2 sm:flex sm:gap-2.5">
                  {[1, 2, 3].map((i) => (
                    <div
                      key={i}
                      className="h-14 animate-pulse rounded-2xl border border-white/10 bg-white/10 sm:w-28"
                    />
                  ))}
                </div>
              ) : stats ? (
                <div className="grid grid-cols-3 gap-2 sm:flex sm:items-center sm:gap-2.5">
                  <div className="rounded-2xl border border-white/15 bg-white/10 px-2.5 py-2 backdrop-blur sm:px-3.5">
                    <div className="flex items-center gap-1 text-[10px] text-indigo-200 sm:gap-1.5 sm:text-[11px]">
                      <DocumentIcon className="hidden h-3.5 w-3.5 sm:block" />
                      <span>اسناد</span>
                      <MathFormula tex="(N)" className="text-indigo-100" />
                    </div>
                    <div
                      className="mt-0.5 truncate font-mono text-xs font-bold text-white sm:text-sm"
                      dir="ltr"
                    >
                      {formatPersianNumber(stats.n_docs)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-white/10 px-2.5 py-2 backdrop-blur sm:px-3.5">
                    <div className="flex items-center gap-1 text-[10px] text-indigo-200 sm:gap-1.5 sm:text-[11px]">
                      <DatabaseIcon className="hidden h-3.5 w-3.5 sm:block" />
                      <span>واژگان</span>
                      <MathFormula tex="(|V|)" className="text-indigo-100" />
                    </div>
                    <div
                      className="mt-0.5 truncate font-mono text-xs font-bold text-white sm:text-sm"
                      dir="ltr"
                    >
                      {formatPersianNumber(stats.vocab_size)}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-white/15 bg-white/10 px-2.5 py-2 backdrop-blur sm:px-3.5">
                    <div className="flex items-center gap-1 text-[10px] text-indigo-200 sm:gap-1.5 sm:text-[11px]">
                      <ClockIcon className="hidden h-3.5 w-3.5 sm:block" />
                      <span>ساخت ایندکس</span>
                    </div>
                    <div
                      className="mt-0.5 truncate font-mono text-xs font-bold text-white sm:text-sm"
                      dir="ltr"
                    >
                      {stats.build_time_seconds.toFixed(2)}s
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex items-center gap-2.5 rounded-2xl border border-rose-400/30 bg-rose-500/15 px-3.5 py-2.5 text-xs text-rose-100 backdrop-blur">
                  <AlertIcon className="h-4 w-4 shrink-0 text-rose-300" />
                  <span className="max-w-xs">{statsError}</span>
                  <button
                    type="button"
                    onClick={loadStats}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-white/15 px-2.5 py-1 text-xs font-semibold text-white transition hover:bg-white/25"
                  >
                    <RefreshIcon className="h-3.5 w-3.5" />
                    تلاش مجدد
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="relative z-10 mx-auto -mt-10 max-w-6xl space-y-5 px-4 pb-12">
        <SearchBar
          mode={mode}
          onModeChange={(nextMode) => {
            setMode(nextMode);
            setSearchError(null);
          }}
          queryText={queryText}
          onQueryTextChange={setQueryText}
          docIdInput={docIdInput}
          onDocIdInputChange={setDocIdInput}
          topK={topK}
          onTopKChange={setTopK}
          loading={searching}
          onSubmit={handleSearch}
          onQuickSearch={handleQuickSearch}
        />

        {/* Error Alert */}
        {searchError && (
          <div className="animate-fade-up flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800 shadow-sm">
            <AlertIcon className="h-5 w-5 shrink-0 text-rose-500" />
            <span>{searchError}</span>
          </div>
        )}

        {/* Loading Skeleton */}
        {searching && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="space-y-3 lg:col-span-5">
              {[1, 2, 3, 4].map((i) => (
                <div
                  key={i}
                  className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="flex items-center justify-between">
                    <div className="h-5 w-28 animate-pulse rounded-lg bg-slate-200" />
                    <div className="h-5 w-16 animate-pulse rounded-lg bg-slate-200" />
                  </div>
                  <div className="space-y-2">
                    <div className="h-3.5 w-full animate-pulse rounded bg-slate-100" />
                    <div className="h-3.5 w-5/6 animate-pulse rounded bg-slate-100" />
                  </div>
                </div>
              ))}
            </div>
            <div className="lg:col-span-7">
              <div className="space-y-4 rounded-3xl border border-slate-200 bg-white p-6">
                <div className="h-6 w-48 animate-pulse rounded-lg bg-slate-200" />
                <div className="space-y-2.5 rounded-2xl bg-slate-50 p-4">
                  <div className="h-3.5 w-full animate-pulse rounded bg-slate-200" />
                  <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-200" />
                  <div className="h-3.5 w-3/4 animate-pulse rounded bg-slate-200" />
                </div>
                <div className="h-40 animate-pulse rounded-2xl bg-slate-100" />
              </div>
            </div>
          </div>
        )}

        {/* Search Results */}
        {!searching && response && (
          <section className="animate-fade-up space-y-4">
            {/* Query Diagnostics & Timing Bar */}
            <div className="rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
                  <span className="font-semibold text-slate-900">
                    {response.results.length} نتیجه
                  </span>
                  {response.query_doc_id !== null && (
                    <span className="rounded-lg bg-indigo-50 px-2.5 py-0.5 font-medium text-indigo-700 ring-1 ring-indigo-200/70">
                      سند #{formatPersianNumber(response.query_doc_id)}
                    </span>
                  )}
                </div>

                <div
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3 py-1 font-mono text-xs font-bold text-emerald-700 ring-1 ring-emerald-200/80"
                  dir="ltr"
                >
                  <ClockIcon className="h-3.5 w-3.5" />
                  {response.time_ms.toFixed(2)} ms
                </div>
              </div>

              {(response.known_terms.length > 0 ||
                response.unknown_terms.length > 0) && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-2.5 text-xs">
                  {response.known_terms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-slate-400">واژگان:</span>
                      {response.known_terms.slice(0, 12).map((term) => (
                        <span
                          key={term}
                          className="rounded-md bg-indigo-50 px-2 py-0.5 font-medium text-indigo-700"
                        >
                          {term}
                        </span>
                      ))}
                      {response.known_terms.length > 12 && (
                        <span className="text-slate-400">
                          +{response.known_terms.length - 12}
                        </span>
                      )}
                    </div>
                  )}

                  {response.unknown_terms.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-amber-700">ناشناخته:</span>
                      {response.unknown_terms.slice(0, 8).map((term) => (
                        <span
                          key={term}
                          className="rounded-md bg-amber-50 px-2 py-0.5 font-medium text-amber-800 ring-1 ring-amber-200/80"
                        >
                          {term}
                        </span>
                      ))}
                      {response.unknown_terms.length > 8 && (
                        <span className="text-amber-600">
                          +{response.unknown_terms.length - 8}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {response.results.length === 0 ? (
              <div className="rounded-3xl border border-slate-200 bg-white p-8 text-center shadow-sm">
                <div className="mx-auto mb-2.5 flex h-11 w-11 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                  <SearchIcon className="h-5 w-5" />
                </div>
                <p className="text-sm font-semibold text-slate-700">
                  {response.known_terms.length === 0
                    ? "هیچ‌یک از واژه‌های پرس‌وجو در ایندکس یافت نشد."
                    : "نتیجه‌ای یافت نشد."}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
                <div ref={resultsRef} className="scroll-mt-4 lg:col-span-5">
                  <ResultsList
                    results={response.results}
                    selectedDocId={selectedResult?.doc_id ?? null}
                    onSelect={handleSelectResult}
                  />
                </div>
                <div
                  ref={detailRef}
                  className="scroll-mt-4 lg:sticky lg:top-6 lg:col-span-7"
                >
                  {selectedResult && (
                    <DocumentDetail
                      result={selectedResult}
                      fullText={fullDocText}
                      loadingText={loadingDoc}
                      textError={docError}
                      onRetryText={() =>
                        void loadDocumentText(selectedResult.doc_id, true)
                      }
                      onSearchSimilar={handleSearchSimilar}
                      onBackToResults={handleBackToResults}
                    />
                  )}
                </div>
              </div>
            )}
          </section>
        )}
      </main>
    </div>
  );
}
