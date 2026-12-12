import type {
  CorpusStats,
  DocumentDetailResponse,
  SearchResponse,
} from "./types";

const API_BASE = "";

async function handleResponse<T>(res: Response): Promise<T> {
  if (!res.ok) {
    let message = `خطای سرور (${res.status})`;
    try {
      const data = await res.json();
      if (typeof data?.detail === "string") {
        message = data.detail;
      }
    } catch {
      // Fall back to status text when response body is not JSON.
    }
    throw new Error(message);
  }
  return (await res.json()) as T;
}

export async function fetchStats(): Promise<CorpusStats> {
  const res = await fetch(`${API_BASE}/api/stats`);
  return handleResponse<CorpusStats>(res);
}

export async function searchByText(query: string): Promise<SearchResponse> {
  const res = await fetch(`${API_BASE}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ query }),
  });
  return handleResponse<SearchResponse>(res);
}

export async function searchByDocId(docId: number): Promise<SearchResponse> {
  const res = await fetch(`${API_BASE}/api/search`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ doc_id: docId }),
  });
  return handleResponse<SearchResponse>(res);
}

export async function fetchDocument(
  docId: number
): Promise<DocumentDetailResponse> {
  const res = await fetch(`${API_BASE}/api/documents/${docId}`);
  return handleResponse<DocumentDetailResponse>(res);
}
