export interface TermDetail {
  term: string;
  tf_q: number;
  tf_d: number;
  df: number;
  idf: number;
  w_q: number;
  w_d: number;
  contribution: number;
}

export interface SearchResult {
  rank: number;
  doc_id: number;
  score: number;
  snippet: string;
  terms: TermDetail[];
}

export interface SearchResponse {
  time_ms: number;
  results: SearchResult[];
  known_terms: string[];
  unknown_terms: string[];
  query_doc_id: number | null;
}

export interface DocumentDetailResponse {
  doc_id: number;
  text: string;
}

export interface CorpusStats {
  n_docs: number;
  vocab_size: number;
  build_time_seconds: number;
}

export type SearchMode = "text" | "doc_id";
