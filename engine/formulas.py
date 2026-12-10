"""Mathematical formulas for TF-IDF weighting and cosine similarity.

All weights use base-10 logarithms and are applied identically to both
documents and queries, matching the course specification:
    - w_tf = 1 + log10(tf) if tf > 0 else 0
    - idf  = log10(N / df)
    - w    = w_tf * idf
    - cos  = sum(w_q * w_d) / (|q| * |d|)
"""

from __future__ import annotations

import math

import numpy as np


def tf_weight(tf: int) -> float:
    """Compute log-frequency term weight: 1 + log10(tf) if tf > 0 else 0."""
    if tf <= 0:
        return 0.0
    return 1.0 + math.log10(tf)


def idf(df: int, n: int) -> float:
    """Compute inverse document frequency: log10(N / df)."""
    if n <= 0:
        raise ValueError(f"Total document count N must be positive, got {n}.")
    if df <= 0 or df > n:
        raise ValueError(
            f"Document frequency df must satisfy 1 <= df <= N ({n}), got {df}."
        )
    return math.log10(n / df)


def tfidf_weight(tf: int, df: int, n: int) -> float:
    """Compute scalar TF-IDF weight: tf_weight(tf) * idf(df, n)."""
    if tf <= 0:
        return 0.0
    return tf_weight(tf) * idf(df, n)


def tfidf_weight_array(tfs: np.ndarray, term_idf: float) -> np.ndarray:
    """Compute vectorized TF-IDF weights for an array of positive term frequencies."""
    return (1.0 + np.log10(tfs)) * term_idf


def cosine_similarity(
    dot_product: float,
    query_norm: float,
    doc_norm: float,
) -> float:
    """Compute scalar cosine similarity between a query and a document vector.

    Returns 0.0 if either vector norm is zero.
    """
    if query_norm == 0.0 or doc_norm == 0.0:
        return 0.0
    return dot_product / (query_norm * doc_norm)


def cosine_similarity_array(
    dot_products: np.ndarray,
    query_norm: float,
    doc_norms: np.ndarray,
) -> np.ndarray:
    """Compute vectorized cosine similarities with zero-norm protection."""
    if query_norm == 0.0:
        return np.zeros_like(dot_products, dtype=np.float64)

    denom = query_norm * doc_norms
    scores = np.divide(
        dot_products,
        denom,
        out=np.zeros_like(dot_products, dtype=np.float64),
        where=denom > 0.0,
    )
    # Clamp tiny IEEE-754 floating-point overshoot above 1.0.
    return np.minimum(scores, 1.0, out=scores)
