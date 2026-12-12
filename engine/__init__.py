"""Core Persian TF-IDF search engine package."""

from engine.formulas import (
    cosine_similarity,
    cosine_similarity_array,
    idf,
    tf_weight,
    tfidf_weight,
    tfidf_weight_array,
)
from engine.indexer import build_index, load_index
from engine.preprocess import normalize, tokenize
from engine.searcher import (
    EmptyQueryError,
    IndexNotFoundError,
    InvalidDocIdError,
    SearchEngine,
    SearchResponse,
    SearchResult,
    TermDetail,
)

__all__ = [
    "normalize",
    "tokenize",
    "tf_weight",
    "idf",
    "tfidf_weight",
    "tfidf_weight_array",
    "cosine_similarity",
    "cosine_similarity_array",
    "build_index",
    "load_index",
    "SearchEngine",
    "SearchResponse",
    "SearchResult",
    "TermDetail",
    "EmptyQueryError",
    "InvalidDocIdError",
    "IndexNotFoundError",
]
