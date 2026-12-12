import React from "react";
import type { SearchResult } from "../types";

interface DocumentDetailProps {
  result: SearchResult;
  fullText: string | null;
  loadingText: boolean;
  textError: string | null;
}

export const DocumentDetail: React.FC<DocumentDetailProps> = ({
  result,
  fullText,
  loadingText,
  textError,
}) => {
  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            جزئیات سند شماره {result.doc_id}
          </h2>
          <p className="text-xs text-slate-500">
            رتبه {result.rank} — امتیاز شباهت کسینوسی:{" "}
            <span className="font-mono font-semibold text-emerald-700">
              {result.score.toFixed(4)}
            </span>
          </p>
        </div>
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          متن کامل سند
        </h3>
        {loadingText ? (
          <div className="rounded-xl bg-slate-50 p-4 text-sm text-slate-500">
            در حال بارگذاری متن سند...
          </div>
        ) : textError ? (
          <div className="rounded-xl bg-rose-50 p-4 text-sm text-rose-700">
            {textError}
          </div>
        ) : (
          <div className="max-h-72 overflow-y-auto whitespace-pre-wrap rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm leading-7 text-slate-800">
            {fullText}
          </div>
        )}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-800">
          جدول جزئیات محاسبات TF-IDF و سهم هر واژه در شباهت کسینوسی
        </h3>
        <div className="overflow-x-auto rounded-xl border border-slate-200">
          <table className="min-w-full divide-y divide-slate-200 text-xs">
            <thead className="bg-slate-100 text-slate-700">
              <tr>
                <th className="px-3 py-2.5 text-right font-semibold">واژه</th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  tf_q
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  tf_d
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  df
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  idf
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  w_q
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  w_d
                </th>
                <th className="px-3 py-2.5 text-center font-mono font-semibold">
                  contribution
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 bg-white">
              {result.terms.map((t) => (
                <tr key={t.term} className="hover:bg-slate-50">
                  <td className="px-3 py-2 font-medium text-slate-900">
                    {t.term}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.tf_q}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.tf_d}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.df.toLocaleString("en-US")}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.idf.toFixed(4)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.w_q.toFixed(4)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono text-slate-700">
                    {t.w_d.toFixed(4)}
                  </td>
                  <td className="px-3 py-2 text-center font-mono font-semibold text-indigo-700">
                    {t.contribution.toFixed(4)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
