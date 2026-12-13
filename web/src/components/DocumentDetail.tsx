import React, { useMemo, useState } from "react";
import type { SearchResult } from "../types";
import {
  formatPersianNumber,
  splitHighlightSegments,
} from "../utils/highlight";
import {
  AlertIcon,
  CheckIcon,
  CopyIcon,
  DocumentIcon,
  RefreshIcon,
  SearchIcon,
} from "./Icons";
import { MathFormula } from "./MathFormula";

interface DocumentDetailProps {
  result: SearchResult;
  fullText: string | null;
  loadingText: boolean;
  textError: string | null;
  onRetryText: () => void;
  onSearchSimilar: (docId: number) => void;
  onBackToResults?: () => void;
}

export const DocumentDetail: React.FC<DocumentDetailProps> = ({
  result,
  fullText,
  loadingText,
  textError,
  onRetryText,
  onSearchSimilar,
  onBackToResults,
}) => {
  const [highlightEnabled, setHighlightEnabled] = useState(true);
  const [copied, setCopied] = useState(false);

  const matchedTerms = useMemo(
    () => result.terms.map((t) => t.term),
    [result.terms]
  );

  const textSegments = useMemo(() => {
    if (!fullText) return [];
    if (!highlightEnabled) return [{ text: fullText, highlighted: false }];
    return splitHighlightSegments(fullText, matchedTerms);
  }, [fullText, highlightEnabled, matchedTerms]);

  const totalContribution = useMemo(
    () => result.terms.reduce((acc, item) => acc + item.contribution, 0),
    [result.terms]
  );

  const maxContribution = useMemo(
    () =>
      result.terms.reduce(
        (max, item) => (item.contribution > max ? item.contribution : max),
        0
      ),
    [result.terms]
  );

  const handleCopy = async () => {
    if (!fullText) return;
    try {
      await navigator.clipboard.writeText(fullText);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore when clipboard API is unavailable.
    }
  };

  return (
    <div className="animate-fade-up space-y-5 rounded-3xl border border-slate-200/90 bg-white p-4 shadow-sm sm:p-6">
      {onBackToResults && (
        <button
          type="button"
          onClick={onBackToResults}
          className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-700 transition hover:bg-slate-200 lg:hidden"
        >
          ↑ بازگشت به لیست نتایج
        </button>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-4">
        <div className="flex items-center gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-indigo-50 text-indigo-600 ring-1 ring-indigo-100">
            <DocumentIcon className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                سند{" "}
                <span className="font-mono" dir="ltr">
                  #{formatPersianNumber(result.doc_id)}
                </span>
              </h2>
              <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                رتبه {result.rank}
              </span>
            </div>
            <div className="mt-1 text-sm text-emerald-700">
              <MathFormula
                tex={`\\cos(\\vec{q},\\vec{d}) = ${result.score.toFixed(4)}`}
              />
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onSearchSimilar(result.doc_id)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/70 px-3 py-1.5 text-xs font-semibold text-indigo-700 transition hover:bg-indigo-100"
          >
            <SearchIcon className="h-3.5 w-3.5" />
            اسناد مشابه
          </button>
          <button
            type="button"
            disabled={!fullText}
            onClick={handleCopy}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition hover:bg-slate-50 hover:text-slate-900 disabled:opacity-40"
          >
            {copied ? (
              <>
                <CheckIcon className="h-3.5 w-3.5 text-emerald-600" />
                <span className="text-emerald-700">کپی شد</span>
              </>
            ) : (
              <>
                <CopyIcon className="h-3.5 w-3.5" />
                کپی متن
              </>
            )}
          </button>
        </div>
      </div>

      {/* Full Document Text */}
      <div>
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-800">متن سند</h3>
          <label className="inline-flex cursor-pointer items-center gap-1.5 text-xs text-slate-500 select-none">
            <input
              type="checkbox"
              checked={highlightEnabled}
              onChange={(e) => setHighlightEnabled(e.target.checked)}
              className="h-3.5 w-3.5 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            هایلایت
          </label>
        </div>

        {loadingText ? (
          <div className="space-y-2.5 rounded-2xl border border-slate-100 bg-slate-50/70 p-4">
            <div className="h-3.5 w-11/12 animate-pulse rounded bg-slate-200" />
            <div className="h-3.5 w-full animate-pulse rounded bg-slate-200" />
            <div className="h-3.5 w-4/5 animate-pulse rounded bg-slate-200" />
          </div>
        ) : textError ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-700">
            <div className="flex items-center gap-2">
              <AlertIcon className="h-4 w-4 shrink-0" />
              <span>{textError}</span>
            </div>
            <button
              type="button"
              onClick={onRetryText}
              className="inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-rose-700 ring-1 ring-rose-200 transition hover:bg-rose-100"
            >
              <RefreshIcon className="h-3.5 w-3.5" />
              تلاش مجدد
            </button>
          </div>
        ) : (
          <div className="custom-scrollbar max-h-80 overflow-y-auto whitespace-pre-wrap rounded-2xl border border-slate-200/70 bg-slate-50/80 p-4 text-sm leading-8 text-slate-800">
            {textSegments.map((seg, idx) =>
              seg.highlighted ? (
                <mark
                  key={idx}
                  className="rounded bg-amber-200/80 px-1 py-0.5 font-semibold text-slate-950"
                >
                  {seg.text}
                </mark>
              ) : (
                <React.Fragment key={idx}>{seg.text}</React.Fragment>
              )
            )}
          </div>
        )}
      </div>

      {/* LaTeX Formulas & Breakdown Table */}
      <div className="space-y-3">
        <h3 className="text-sm font-bold text-slate-800">جزئیات محاسبات</h3>

        {/* Spacious display-fraction LaTeX formula grid */}
        <div
          dir="ltr"
          className="grid grid-cols-1 gap-2.5 sm:grid-cols-2"
        >
          <div className="flex items-center justify-center overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5 text-sm text-slate-800 sm:px-4 sm:py-3 sm:text-[15px]">
            <MathFormula tex="w_{\mathrm{tf}} = 1 + \log_{10}(\mathrm{tf})" />
          </div>
          <div className="flex items-center justify-center overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5 text-sm text-slate-800 sm:px-4 sm:py-3 sm:text-[15px]">
            <MathFormula tex="\mathrm{idf} = \log_{10}\!\left(\dfrac{N}{\mathrm{df}}\right)" />
          </div>
          <div className="flex items-center justify-center overflow-x-auto rounded-2xl border border-slate-200/80 bg-slate-50/90 px-3 py-2.5 text-sm text-slate-800 sm:px-4 sm:py-3 sm:text-[15px]">
            <MathFormula tex="w = w_{\mathrm{tf}} \cdot \mathrm{idf}" />
          </div>
          <div className="flex items-center justify-center overflow-x-auto rounded-2xl border border-indigo-200/80 bg-indigo-50/50 px-3 py-2.5 text-sm text-slate-900 sm:px-4 sm:py-3 sm:text-[15px]">
            <MathFormula tex="\cos(\vec{q}, \vec{d}) = \dfrac{\sum w_q \, w_d}{|\vec{q}|\,|\vec{d}|}" />
          </div>
        </div>

        <div className="custom-scrollbar overflow-x-auto rounded-2xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                <th className="px-3.5 py-3 text-right font-bold">واژه</th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="\mathrm{tf}_q" />
                </th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="\mathrm{tf}_d" />
                </th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="\mathrm{df}" />
                </th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="\mathrm{idf}" />
                </th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="w_q" />
                </th>
                <th className="px-2.5 py-3 text-center text-[13px]">
                  <MathFormula tex="w_d" />
                </th>
                <th className="px-3.5 py-3 text-left text-[14px]">
                  <MathFormula tex="\dfrac{w_q \, w_d}{|\vec{q}|\,|\vec{d}|}" />
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {result.terms.map((t) => {
                const relWidth =
                  maxContribution > 0
                    ? Math.max(6, (t.contribution / maxContribution) * 100)
                    : 0;
                return (
                  <tr
                    key={t.term}
                    className="transition-colors hover:bg-indigo-50/40"
                  >
                    <td className="px-3.5 py-2.5 font-semibold text-slate-900">
                      {t.term}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-600">
                      {t.tf_q}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-600">
                      {t.tf_d}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-600">
                      {formatPersianNumber(t.df)}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-600">
                      {t.idf.toFixed(4)}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-700">
                      {t.w_q.toFixed(4)}
                    </td>
                    <td className="px-2.5 py-2.5 text-center font-mono text-slate-700">
                      {t.w_d.toFixed(4)}
                    </td>
                    <td className="px-3.5 py-2.5" dir="ltr">
                      <div className="flex items-center gap-2">
                        <span className="w-14 font-mono font-bold text-indigo-700">
                          {t.contribution.toFixed(4)}
                        </span>
                        <div className="h-1.5 w-16 overflow-hidden rounded-full bg-slate-100">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-teal-500"
                            style={{ width: `${relWidth}%` }}
                          />
                        </div>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            {result.terms.length > 0 && (
              <tfoot className="border-t-2 border-slate-200 bg-slate-50/90">
                <tr>
                  <td
                    colSpan={7}
                    className="px-3.5 py-3 text-left text-[15px] text-slate-700"
                    dir="ltr"
                  >
                    <MathFormula tex="\cos(\vec{q}, \vec{d}) = \sum \dfrac{w_q \, w_d}{|\vec{q}|\,|\vec{d}|}" />
                  </td>
                  <td
                    className="px-3.5 py-3 font-mono text-sm font-bold text-emerald-700"
                    dir="ltr"
                  >
                    {totalContribution.toFixed(4)}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};
