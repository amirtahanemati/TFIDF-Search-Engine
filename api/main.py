"""Thin FastAPI wrapper around the Persian TF-IDF SearchEngine.

Contains no search or scoring logic; all retrieval delegates to engine.searcher.
"""

from __future__ import annotations

import os
from contextlib import asynccontextmanager
from dataclasses import asdict
from pathlib import Path
from typing import AsyncIterator

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from engine.searcher import (
    EmptyQueryError,
    IndexNotFoundError,
    InvalidDocIdError,
    SearchEngine,
)

INDEX_DIR = Path(os.environ.get("TFIDF_INDEX_DIR", "index"))
CORPUS_PATH = os.environ.get("TFIDF_CORPUS_PATH")

ALLOWED_ORIGINS = [
    "http://localhost:3000",
    "http://127.0.0.1:3000",
    "http://localhost:5173",
    "http://127.0.0.1:5173",
    "http://localhost:4173",
    "http://127.0.0.1:4173",
]

_engine: SearchEngine | None = None
_load_error: str | None = None


def _get_engine() -> SearchEngine:
    """Return the loaded SearchEngine or raise HTTP 503 if unavailable."""
    if _engine is None:
        detail = _load_error or "Search index is not loaded. Run `python cli.py build` first."
        raise HTTPException(status_code=503, detail=detail)
    return _engine


@asynccontextmanager
async def lifespan(_app: FastAPI) -> AsyncIterator[None]:
    """Load the TF-IDF index once when the API starts."""
    global _engine, _load_error
    try:
        _engine = SearchEngine.load(index_dir=INDEX_DIR, corpus_path=CORPUS_PATH)
        _load_error = None
    except IndexNotFoundError as exc:
        _engine = None
        _load_error = str(exc)
    yield
    _engine = None


app = FastAPI(
    title="Persian TF-IDF Search Engine API",
    version="1.0.0",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=ALLOWED_ORIGINS,
    allow_credentials=False,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)


class SearchRequest(BaseModel):
    query: str | None = Field(default=None, max_length=200_000)
    doc_id: int | None = None
    top_k: int = Field(default=10, ge=1, le=100)


class TermDetailOut(BaseModel):
    term: str
    tf_q: int
    tf_d: int
    df: int
    idf: float
    w_q: float
    w_d: float
    contribution: float


class SearchResultOut(BaseModel):
    rank: int
    doc_id: int
    score: float
    snippet: str
    terms: list[TermDetailOut]


class SearchResponseOut(BaseModel):
    time_ms: float
    results: list[SearchResultOut]
    known_terms: list[str]
    unknown_terms: list[str]
    query_doc_id: int | None = None


class DocumentOut(BaseModel):
    doc_id: int
    text: str


class StatsOut(BaseModel):
    n_docs: int
    vocab_size: int
    build_time_seconds: float


@app.post("/api/search", response_model=SearchResponseOut)
def search(payload: SearchRequest) -> SearchResponseOut:
    """Search by free-text query or by corpus doc_id."""
    engine = _get_engine()

    try:
        match (payload.query, payload.doc_id):
            case (str() as query, None):
                response = engine.search_text(query, top_k=payload.top_k)
            case (None, int() as doc_id):
                response = engine.search_by_doc_id(doc_id, top_k=payload.top_k)
            case _:
                raise HTTPException(
                    status_code=400,
                    detail="Provide exactly one of 'query' or 'doc_id'.",
                )
    except EmptyQueryError as exc:
        raise HTTPException(status_code=400, detail=str(exc)) from exc
    except InvalidDocIdError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return SearchResponseOut(**asdict(response))


@app.get("/api/documents/{doc_id}", response_model=DocumentOut)
def get_document(doc_id: int) -> DocumentOut:
    """Return the full text of a single document by 1-based doc_id."""
    engine = _get_engine()
    try:
        text = engine.get_document(doc_id)
    except InvalidDocIdError as exc:
        raise HTTPException(status_code=404, detail=str(exc)) from exc
    except FileNotFoundError as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    return DocumentOut(doc_id=doc_id, text=text)


@app.get("/api/stats", response_model=StatsOut)
def get_stats() -> StatsOut:
    """Return corpus size (N), vocabulary size, and index build time."""
    engine = _get_engine()
    return StatsOut(**engine.get_stats())
