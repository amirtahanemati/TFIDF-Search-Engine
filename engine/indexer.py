"""Offline inverted index builder and loader for the Persian TF-IDF engine.

Streams a UTF-8 corpus file (one document per line) to build:
    - Inverted index: term -> (doc_ids: array('I'), tfs: array('I'))
    - Document L2 norms: numpy float64 array indexed by 1-based doc_id
    - Line byte offsets: numpy int64 array indexed by 1-based doc_id (-1 for empty lines)
    - Metadata JSON: N (non-empty doc count), max_doc_id, vocab_size, build_time_seconds, corpus_path
"""

from __future__ import annotations

import json
import pickle
import time
from array import array
from collections import Counter
from dataclasses import dataclass
from pathlib import Path

import numpy as np

from engine.formulas import idf, tfidf_weight_array
from engine.preprocess import tokenize

META_FILENAME = "meta.json"
POSTINGS_FILENAME = "postings.pkl"
DOC_NORMS_FILENAME = "doc_norms.npy"
LINE_OFFSETS_FILENAME = "line_offsets.npy"


@dataclass
class IndexData:
    """In-memory representation of the loaded TF-IDF index."""

    inverted_index: dict[str, tuple[array, array]]
    doc_norms: np.ndarray
    line_offsets: np.ndarray
    n_docs: int
    max_doc_id: int
    vocab_size: int
    build_time_seconds: float
    corpus_path: str


def build_index(
    corpus_path: str | Path,
    index_dir: str | Path,
    progress_every: int = 25_000,
) -> IndexData:
    """Stream the corpus file, build the inverted index, and persist it to disk."""
    corpus_file = Path(corpus_path).resolve()
    if not corpus_file.is_file():
        raise FileNotFoundError(f"Corpus file not found: {corpus_file}")

    out_dir = Path(index_dir)
    out_dir.mkdir(parents=True, exist_ok=True)

    start_time = time.perf_counter()

    # Inverted index: term -> (doc_ids, tfs) using compact 32-bit unsigned arrays.
    inverted_index: dict[str, tuple[array, array]] = {}

    # Compact 64-bit signed array for line byte offsets; index 0 is unused (-1).
    offsets_arr = array("q", [-1])
    n_docs = 0
    line_number = 0

    with corpus_file.open("rb") as fh:
        while True:
            byte_offset = fh.tell()
            raw_line = fh.readline()
            if not raw_line:
                break

            line_number += 1
            text = raw_line.decode("utf-8", errors="replace").strip()

            # Skip empty lines while preserving 1-based line numbering.
            if not text:
                offsets_arr.append(-1)
                continue

            n_docs += 1
            offsets_arr.append(byte_offset)

            tokens = tokenize(text)
            if tokens:
                for term, tf in Counter(tokens).items():
                    posting = inverted_index.get(term)
                    if posting is None:
                      inverted_index[term] = (array("I", [line_number]), array("I", [tf]))
                    else:
                      posting[0].append(line_number)
                      posting[1].append(tf)

            if progress_every > 0 and line_number % progress_every == 0:
                elapsed = time.perf_counter() - start_time
                print(
                    f"[indexer] Processed {line_number:,} lines "
                    f"({n_docs:,} docs, {len(inverted_index):,} terms) in {elapsed:.1f}s",
                    flush=True,
                )

    max_doc_id = line_number
    vocab_size = len(inverted_index)

    # Compute L2 norms for all documents using vectorized formulas from formulas.py.
    norm_sq = np.zeros(max_doc_id + 1, dtype=np.float64)
    if n_docs > 0:
        for doc_ids_arr, tfs_arr in inverted_index.values():
            df = len(doc_ids_arr)
            term_idf = idf(df, n_docs)
            if term_idf == 0.0:
                continue
            doc_ids_np = np.frombuffer(doc_ids_arr, dtype=np.uint32)
            tfs_np = np.frombuffer(tfs_arr, dtype=np.uint32)
            weights = tfidf_weight_array(tfs_np, term_idf)
            norm_sq[doc_ids_np] += weights * weights

    doc_norms = np.sqrt(norm_sq)
    line_offsets = np.frombuffer(offsets_arr, dtype=np.int64).copy()


    build_time_seconds = time.perf_counter() - start_time

    # Persist index artifacts to disk.
    np.save(out_dir / DOC_NORMS_FILENAME, doc_norms)
    np.save(out_dir / LINE_OFFSETS_FILENAME, line_offsets)
    with (out_dir / POSTINGS_FILENAME).open("wb") as pf:
        pickle.dump(inverted_index, pf, protocol=pickle.HIGHEST_PROTOCOL)

    meta = {
        "n_docs": n_docs,
        "max_doc_id": max_doc_id,
        "vocab_size": vocab_size,
        "build_time_seconds": round(build_time_seconds, 4),
        "corpus_path": str(corpus_file),
    }
    with (out_dir / META_FILENAME).open("w", encoding="utf-8") as mf:
        json.dump(meta, mf, ensure_ascii=False, indent=2)

    return IndexData(
        inverted_index=inverted_index,
        doc_norms=doc_norms,
        line_offsets=line_offsets,
        n_docs=n_docs,
        max_doc_id=max_doc_id,
        vocab_size=vocab_size,
        build_time_seconds=build_time_seconds,
        corpus_path=str(corpus_file),
    )


def load_index(index_dir: str | Path) -> IndexData:
    """Load a previously built TF-IDF index from disk."""
    idx_dir = Path(index_dir)
    meta_file = idx_dir / META_FILENAME
    postings_file = idx_dir / POSTINGS_FILENAME
    norms_file = idx_dir / DOC_NORMS_FILENAME
    offsets_file = idx_dir / LINE_OFFSETS_FILENAME

    for required in (meta_file, postings_file, norms_file, offsets_file):
        if not required.is_file():
            raise FileNotFoundError(
                f"Index artifact missing: {required}. Build the index first."
            )

    with meta_file.open("r", encoding="utf-8") as mf:
        meta = json.load(mf)

    doc_norms = np.load(norms_file)
    line_offsets = np.load(offsets_file)
    with postings_file.open("rb") as pf:
        inverted_index = pickle.load(pf)

    return IndexData(
        inverted_index=inverted_index,
        doc_norms=doc_norms,
        line_offsets=line_offsets,
        n_docs=int(meta["n_docs"]),
        max_doc_id=int(meta["max_doc_id"]),
        vocab_size=int(meta["vocab_size"]),
        build_time_seconds=float(meta["build_time_seconds"]),
        corpus_path=str(meta["corpus_path"]),
    )
