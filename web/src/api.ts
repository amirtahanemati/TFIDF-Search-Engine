import type {
  CorpusStats,
  DocumentDetailResponse,
  SearchResponse,
} from "./types";

const API_BASE = "";

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

function translateErrorDetail(detail: string, status: number): string {
  const normalized = detail.trim();

  if (normalized.includes("Query text cannot be empty")) {
    return "متن پرس‌وجو نمی‌تواند خالی باشد.";
  }
  if (normalized.includes("no valid searchable tokens")) {
    return "پرس‌وجو شامل هیچ واژه قابل جستجویی نیست (فقط علائم یا فاصله وارد شده است).";
  }
  if (normalized.includes("is empty in the corpus")) {
    return "خط انتخاب‌شده در پیکره خالی است و سندی در این شماره خط وجود ندارد.";
  }
  if (normalized.includes("Invalid doc_id")) {
    return "شناسه سند (doc_id) نامعتبر یا خارج از محدوده پیکره است.";
  }
  if (normalized.includes("Search index is not loaded")) {
    return "ایندکس جستجو روی سرور بارگذاری نشده است. ابتدا دستور python cli.py build را اجرا کنید.";
  }
  if (normalized.includes("Corpus file not found")) {
    return "فایل پیکره روی سرور پیدا نشد.";
  }
  if (normalized.includes("Provide exactly one of")) {
    return "لطفاً فقط متن پرس‌وجو یا شناسه سند را وارد کنید.";
  }

  if (status === 503) {
    return "سرویس جستجو آماده نیست (ایندکس بارگذاری نشده است).";
  }
  if (status === 404) {
    return "سند مورد نظر یافت نشد.";
  }
  if (status >= 500) {
    return `خطای داخلی سرور (${status}). لطفاً وضعیت بک‌اند را بررسی کنید.`;
  }

  return normalized || `خطای سرور (${status})`;
}

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let detail = "";
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        detail = data.detail;
      }
    } catch {
      // Ignore non-JSON error bodies.
    }
    throw new ApiError(translateErrorDetail(detail, res.status), res.status);
  }
  return (await res.json()) as T;
}

async function safeFetch<T>(
  url: string,
  init?: RequestInit
): Promise<T> {
  try {
    const res = await fetch(url, init);
    return await handleResponse<T>(res);
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw err;
    }
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(
      "ارتباط با سرور بک‌اند برقرار نشد. از اجرای FastAPI روی پورت 8000 مطمئن شوید.",
      0
    );
  }
}

export async function fetchStats(signal?: AbortSignal): Promise<CorpusStats> {
  return safeFetch<CorpusStats>(`${API_BASE}/api/stats`, { signal });
}

export async function searchByText(
  query: string,
  topK = 10,
  signal?: AbortSignal
): Promise<SearchResponse> {
  return safeFetch<SearchResponse>(`${API_BASE}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query, top_k: topK }),
    signal,
  });
}

export async function searchByDocId(
  docId: number,
  topK = 10,
  signal?: AbortSignal
): Promise<SearchResponse> {
  return safeFetch<SearchResponse>(`${API_BASE}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc_id: docId, top_k: topK }),
    signal,
  });
}

export async function fetchDocument(
  docId: number,
  signal?: AbortSignal
): Promise<DocumentDetailResponse> {
  return safeFetch<DocumentDetailResponse>(
    `${API_BASE}/api/documents/${docId}`,
    { signal }
  );
}
