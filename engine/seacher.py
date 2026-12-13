"""Term-at-a-time (TAAT) TF-IDF search and ranking engine."""

from __future__ import annotations

import math
import time
from bisect import bisect_left
from collections import Counter
from dataclasses import dataclass, field
from pathlib import Path
from typing import BinaryIO

import numpy as np

from engine.formulas import (
    cosine_similarity_array,
    idf,
    tfidf_weight,
    tfidf_weight_array,
)
from engine.indexer import IndexData, load_index
from engine.preprocess import tokenize


class IndexNotFoundError(FileNotFoundError):
    """Raised when the index directory or its files are missing."""


class EmptyQueryError(ValueError):
    """Raised when a query is empty or contains no valid tokens."""


class InvalidDocIdError(ValueError):
    """Raised when a requested doc_id does not correspond to a valid document."""


@dataclass
class TermDetail:
    """Per-term TF-IDF breakdown for a matched document."""

    term: str
    tf_q: int
    tf_d: int
    df: int
    idf: float
    w_q: float
    w_d: float
    contribution: float


@dataclass
class SearchResult:
    """Single ranked document result."""

    rank: int
    doc_id: int
    score: float
    snippet: str
    terms: list[TermDetail] = field(default_factory=list)


@dataclass
class SearchResponse:
    """Complete search output including timing and diagnostics."""

    time_ms: float
    results: list[SearchResult]
    known_terms: list[str]
    unknown_terms: list[str]
    query_doc_id: int | None = None


def _make_snippet(text: str, max_length: int = 240) -> str:
    """Create a clean preview snippet from a document."""
    cleaned = " ".join(text.split())
    if len(cleaned) <= max_length:
        return cleaned
    cut = cleaned[:max_length].rsplit(" ", 1)[0]
    return (cut if cut else cleaned[:max_length]) + "..."


class SearchEngine:
    """In-memory TF-IDF search engine backed by an inverted index on disk."""

    def __init__(self, index: IndexData, corpus_path: str | Path | None = None) -> None:
        self.index = index
        self.corpus_path = (
            Path(corpus_path) if corpus_path is not None else Path(index.corpus_path)
        )

    @classmethod
    def load(
        cls,
        index_dir: str | Path,
        corpus_path: str | Path | None = None,
    ) -> SearchEngine:
        """Load the index from disk and return a ready SearchEngine instance."""
        try:
            index = load_index(index_dir)
        except FileNotFoundError as exc:
            raise IndexNotFoundError(str(exc)) from exc
        return cls(index=index, corpus_path=corpus_path)

    def get_stats(self) -> dict[str, int | float]:
        """Return corpus and index statistics."""
        return {
            "n_docs": self.index.n_docs,
            "vocab_size": self.index.vocab_size,
            "build_time_seconds": self.index.build_time_seconds,
        }

    def _validate_doc_id(self, doc_id: int) -> int:
        """Validate 1-based doc_id and return its byte offset in the corpus."""
        if (
            isinstance(doc_id, bool)
            or not isinstance(doc_id, int)
            or doc_id < 1
            or doc_id > self.index.max_doc_id
        ):
            raise InvalidDocIdError(
                f"Invalid doc_id: {doc_id}. Must be between 1 and {self.index.max_doc_id}."
            )

        offset = int(self.index.line_offsets[doc_id])
        if offset < 0:
            raise InvalidDocIdError(
                f"Invalid doc_id: {doc_id}. Line {doc_id} is empty in the corpus."
            )
        return offset

    @staticmethod
    def _read_line_at(fh: BinaryIO, offset: int) -> str:
        """Read and decode a single UTF-8 line from an already-open corpus file."""
        fh.seek(offset)
        return fh.readline().decode("utf-8", errors="replace").strip()

    def get_document(self, doc_id: int) -> str:
        """Fetch the full raw text of a document by its 1-based doc_id."""
        offset = self._validate_doc_id(doc_id)
        if not self.corpus_path.is_file():
            raise FileNotFoundError(f"Corpus file not found: {self.corpus_path}")

        with self.corpus_path.open("rb") as fh:
            return self._read_line_at(fh, offset)

    def search_by_doc_id(self, doc_id: int, top_k: int = 10) -> SearchResponse:
        """Search using an existing corpus document as the query."""
        doc_text = self.get_document(doc_id)
        response = self.search_text(doc_text, top_k=top_k)
        response.query_doc_id = doc_id
        return response

    def search_text(self, query: str, top_k: int = 10) -> SearchResponse:
        """Run a term-at-a-time TF-IDF cosine similarity search for free text."""
        start_time = time.perf_counter()

        if not query or not query.strip():
            raise EmptyQueryError("Query text cannot be empty.")

        tokens = tokenize(query)
        if not tokens:
            raise EmptyQueryError("Query contains no valid searchable tokens.")

        query_tf = Counter(tokens)
        n_docs = self.index.n_docs
        inverted_index = self.index.inverted_index

        known_terms: list[str] = []
        unknown_terms: list[str] = []
        # term -> (tf_q, df, term_idf, w_q)
        query_weights: dict[str, tuple[int, int, float, float]] = {}

        query_norm_sq = 0.0
        for term, tf_q in query_tf.items():
            posting = inverted_index.get(term)
            if posting is None:
                unknown_terms.append(term)
                continue
            known_terms.append(term)
            df = len(posting[0])
            term_idf = idf(df, n_docs)
            w_q = tfidf_weight(tf_q, df, n_docs)
            query_weights[term] = (tf_q, df, term_idf, w_q)
            query_norm_sq += w_q * w_q

        query_norm = math.sqrt(query_norm_sq)

        if not known_terms or query_norm == 0.0:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return SearchResponse(
                time_ms=round(elapsed_ms, 3),
                results=[],
                known_terms=known_terms,
                unknown_terms=unknown_terms,
            )

        # Term-at-a-time (TAAT) dot product accumulation across posting lists.
        dot_products = np.zeros(self.index.max_doc_id + 1, dtype=np.float64)
        for term, (_, _, term_idf, w_q) in query_weights.items():
            if w_q == 0.0:
                continue
            doc_ids_arr, tfs_arr = inverted_index[term]
            doc_ids_np = np.frombuffer(doc_ids_arr, dtype=np.uint32)
            tfs_np = np.frombuffer(tfs_arr, dtype=np.uint32)
            w_d = tfidf_weight_array(tfs_np, term_idf)
            dot_products[doc_ids_np] += w_q * w_d

        # Vectorized cosine similarity on non-zero candidates via formulas.py.
        candidate_ids = np.nonzero(dot_products > 0.0)[0]
        doc_norms = self.index.doc_norms
        candidate_scores = cosine_similarity_array(
            dot_products[candidate_ids],
            query_norm,
            doc_norms[candidate_ids],
        )

        # Exclude zero-score documents and sort descending by score, ascending by doc_id.
        positive_mask = candidate_scores > 0.0
        valid_ids = candidate_ids[positive_mask]
        valid_scores = candidate_scores[positive_mask]

        if valid_ids.size == 0:
            elapsed_ms = (time.perf_counter() - start_time) * 1000.0
            return SearchResponse(
                time_ms=round(elapsed_ms, 3),
                results=[],
                known_terms=known_terms,
                unknown_terms=unknown_terms,
            )

        order = np.lexsort((valid_ids, -valid_scores))[:top_k]

        if not self.corpus_path.is_file():
            raise FileNotFoundError(f"Corpus file not found: {self.corpus_path}")

        results: list[SearchResult] = []
        with self.corpus_path.open("rb") as fh:
            for rank, idx in enumerate(order, start=1):
                doc_id = int(valid_ids[idx])
                score = float(valid_scores[idx])
                doc_text = self._read_line_at(fh, int(self.index.line_offsets[doc_id]))
                doc_norm = float(doc_norms[doc_id])
                denom = query_norm * doc_norm

                term_details: list[TermDetail] = []
                for term, (tf_q, df, term_idf, w_q) in query_weights.items():
                    doc_ids_arr, tfs_arr = inverted_index[term]
                    pos = bisect_left(doc_ids_arr, doc_id)
                    if pos < len(doc_ids_arr) and doc_ids_arr[pos] == doc_id:
                        tf_d = int(tfs_arr[pos])
                        w_d = tfidf_weight(tf_d, df, n_docs)
                        contribution = (w_q * w_d / denom) if denom > 0.0 else 0.0
                        term_details.append(
                            TermDetail(
                                term=term,
                                tf_q=tf_q,
                                tf_d=tf_d,
                                df=df,
                                idf=term_idf,
                                w_q=w_q,
                                w_d=w_d,
                                contribution=contribution,
                            )
                        )

                term_details.sort(key=lambda td: (-td.contribution, td.term))
                results.append(
                    SearchResult(
                        rank=rank,
                        doc_id=doc_id,
                        score=score,
                        snippet=_make_snippet(doc_text),
                        terms=term_details,
                    )
                )

        elapsed_ms = (time.perf_counter() - start_time) * 1000.0
        return SearchResponse(
            time_ms=round(elapsed_ms, 3),
            results=results,
            known_terms=known_terms,
            unknown_terms=unknown_terms,
        )