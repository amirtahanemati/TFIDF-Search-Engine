import React, { useEffect, useState } from "react";
import {
  fetchDocument,
  fetchStats,
  searchByDocId,
  searchByText,
} from "./api";
import { DocumentDetail } from "./components/DocumentDetail";
import { ResultsList } from "./components/ResultsList";
import { SearchBar } from "./components/SearchBar";
import type {
  CorpusStats,
  SearchMode,
  SearchResponse,
  SearchResult,
} from "./types";

export default function App() {
  const [stats, setStats] = useState<CorpusStats | null>(null);
  const [statsError, setStatsError] = useState<string | null>(null);

  const [mode, setMode] = useState<SearchMode>("text");
  const [queryText, setQueryText] = useState("");
  const [docIdInput, setDocIdInput] = useState("");

  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [response, setResponse] = useState<SearchResponse | null>(null);

  const [selectedResult, setSelectedResult] = useState<SearchResult | null>(
    null
  );
  const [fullDocText, setFullDocText] = useState<string | null>(null);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [docError, setDocError] = useState<string | null>(null);

  useEffect(() => {
    fetchStats()
      .then(setStats)
      .catch((err: unknown) => {
        setStatsError(
          err instanceof Error ? err.message : "خطا در دریافت آمار پیکره"
        );
      });
  }, []);

  const handleSelectResult = async (result: SearchResult) => {
    setSelectedResult(result);
    setFullDocText(null);
    setDocError(null);
    setLoadingDoc(true);
    try {
      const doc = await fetchDocument(result.doc_id);
      setFullDocText(doc.text);
    } catch (err: unknown) {
      setDocError(
        err instanceof Error ? err.message : "خطا در بارگذاری متن سند"
      );
    } finally {
      setLoadingDoc(false);
    }
  };

  const handleSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setSearchError(null);
    setSelectedResult(null);
    setFullDocText(null);
    setDocError(null);

    if (mode === "text") {
      if (!queryText.trim()) {
        setSearchError("لطفاً متن پرس‌وجو را وارد کنید.");
        return;
      }
    } else {
      const parsedId = Number.parseInt(docIdInput.trim(), 10);
      if (!Number.isInteger(parsedId) || parsedId < 1) {
        setSearchError("لطفاً یک شناسه سند معتبر (عدد صحیح مثبت) وارد کنید.");
        return;
      }
    }

    setSearching(true);
    try {
      const data =
        mode === "text"
          ? await searchByText(queryText)
          : await searchByDocId(Number.parseInt(docIdInput.trim(), 10));
      setResponse(data);
      if (data.results.length > 0) {
        void handleSelectResult(data.results[0]);
      }
    } catch (err: unknown) {
      setResponse(null);
      setSearchError(err instanceof Error ? err.message : "خطا در اجرای جستجو");
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4">
          <div>
            <h1 className="text-xl font-bold text-slate-900">
              موتور جستجوی TF-IDF پیکره همشهری
            </h1>
            <p className="text-xs text-slate-500">
              پروژه درس بازیابی اطلاعات — مدل فضای برداری و شباهت کسینوسی
            </p>
          </div>

          {stats ? (
            <div className="flex flex-wrap gap-3 text-xs">
              <div className="rounded-lg bg-slate-100 px-3 py-1.5">
                تعداد اسناد (N):{" "}
                <span className="font-mono font-bold text-slate-900">
                  {stats.n_docs.toLocaleString("en-US")}
                </span>
              </div>
              <div className="rounded-lg bg-slate-100 px-3 py-1.5">
                اندازه واژگان:{" "}
                <span className="font-mono font-bold text-slate-900">
                  {stats.vocab_size.toLocaleString("en-US")}
                </span>
              </div>
              <div className="rounded-lg bg-slate-100 px-3 py-1.5">
                زمان ساخت ایندکس:{" "}
                <span className="font-mono font-bold text-slate-900">
                  {stats.build_time_seconds.toFixed(2)}s
                </span>
              </div>
            </div>
          ) : statsError ? (
            <div className="rounded-lg bg-rose-50 px-3 py-1.5 text-xs text-rose-700">
              {statsError}
            </div>
          ) : (
            <div className="text-xs text-slate-400">در حال دریافت آمار...</div>
          )}
        </div>
      </header>

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-6">
        <SearchBar
          mode={mode}
          onModeChange={setMode}
          queryText={queryText}
          onQueryTextChange={setQueryText}
          docIdInput={docIdInput}
          onDocIdInputChange={setDocIdInput}
          loading={searching}
          onSubmit={handleSearch}
        />

        {searchError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
            {searchError}
          </div>
        )}

        {searching && (
          <div className="rounded-xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
            در حال محاسبه شباهت کسینوسی و رتبه‌بندی اسناد...
          </div>
        )}

        {!searching && response && (
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
              <div>
                تعداد نتایج برتر:{" "}
                <span className="font-bold text-slate-900">
                  {response.results.length}
                </span>
                {response.unknown_terms.length > 0 && (
                  <span className="mr-3 text-amber-700">
                    واژگان ناشناخته نادیده گرفته‌شده:{" "}
                    {response.unknown_terms.join("، ")}
                  </span>
                )}
              </div>
              <div className="rounded-lg bg-indigo-50 px-3 py-1 font-mono font-semibold text-indigo-700">
                زمان جستجو: {response.time_ms.toFixed(2)} ms
              </div>
            </div>

            {response.results.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-500">
                {response.known_terms.length === 0
                  ? "هیچ‌یک از واژه‌های پرس‌وجو در واژگان ایندکس یافت نشد."
                  : "سندی با امتیاز شباهت غیرصفر یافت نشد."}
              </div>
            ) : (
              <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                <div className="lg:col-span-5">
                  <ResultsList
                    results={response.results}
                    selectedDocId={selectedResult?.doc_id ?? null}
                    onSelect={handleSelectResult}
                  />
                </div>
                <div className="lg:col-span-7">
                  {selectedResult ? (
                    <DocumentDetail
                      result={selectedResult}
                      fullText={fullDocText}
                      loadingText={loadingDoc}
                      textError={docError}
                    />
                  ) : (
                    <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center text-sm text-slate-400">
                      برای مشاهده متن کامل و جدول جزئیات محاسبات، یکی از نتایج را
                      انتخاب کنید.
                    </div>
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
