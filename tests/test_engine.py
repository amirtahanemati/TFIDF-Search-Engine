"""Unit and acceptance tests for the Persian TF-IDF search engine."""

from __future__ import annotations

import math
from collections import Counter
from pathlib import Path

import pytest

from engine.formulas import cosine_similarity, idf, tf_weight, tfidf_weight
from engine.indexer import build_index
from engine.preprocess import normalize, tokenize
from engine.searcher import (
    EmptyQueryError,
    IndexNotFoundError,
    InvalidDocIdError,
    SearchEngine,
)


def test_tf_weight_acceptance_values() -> None:
    """Acceptance: tf_weight for tf = 0, 1, 10, 1000 must be 0, 1, 2, 4."""
    assert tf_weight(0) == 0.0
    assert tf_weight(1) == pytest.approx(1.0)
    assert tf_weight(10) == pytest.approx(2.0)
    assert tf_weight(1000) == pytest.approx(4.0)


def test_cosine_similarity_zero_norm_returns_zero() -> None:
    assert cosine_similarity(5.0, 0.0, 2.0) == 0.0
    assert cosine_similarity(5.0, 2.0, 0.0) == 0.0
    assert cosine_similarity(0.0, 0.0, 0.0) == 0.0


def test_idf_validation() -> None:
    with pytest.raises(ValueError):
        idf(0, 100)
    with pytest.raises(ValueError):
        idf(10, 0)


def test_lecture_example_cosine_0827() -> None:
    """Acceptance: N=1_000_000 with given dfs must give cosine = 0.827."""
    n = 1_000_000
    dfs = {
        "auto": 5_000,
        "best": 50_000,
        "car": 10_000,
        "insurance": 1_000,
    }
    query_tf = Counter(tokenize("best car insurance"))
    doc_tf = Counter(tokenize("car insurance auto insurance"))

    q_weights = {t: tfidf_weight(tf, dfs[t], n) for t, tf in query_tf.items()}
    d_weights = {t: tfidf_weight(tf, dfs[t], n) for t, tf in doc_tf.items()}

    q_norm = math.sqrt(sum(w * w for w in q_weights.values()))
    d_norm = math.sqrt(sum(w * w for w in d_weights.values()))
    dot = sum(q_weights[t] * d_weights.get(t, 0.0) for t in q_weights)

    score = cosine_similarity(dot, q_norm, d_norm)
    assert round(score, 3) == 0.827


def test_preprocess_arabic_persian_and_digits() -> None:
    """Acceptance: Arabic vs Persian Yeh/Kaf, digits, diacritics, tatweel, ZWNJ."""
    arabic_text = "كِتابِ عَلِي در سال ١٣٩٩ می‌ـرود! Hello, WORLD."
    persian_text = "کتاب علی در سال ۱۳۹۹ میرود hello world"

    assert tokenize(arabic_text) == tokenize(persian_text)
    assert tokenize(arabic_text) == [
        "کتاب",
        "علی",
        "در",
        "سال",
        "1399",
        "میرود",
        "hello",
        "world",
    ]
    assert normalize("٠١٢٣٤٥٦٧٨٩") == "0123456789"
    assert normalize("۰۱۲۳۴۵۶۷۸۹") == "0123456789"


def test_empty_lines_skipped_and_doc_id_preserved(tmp_path: Path) -> None:
    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text(
        "تیم ملی فوتبال ایران\n"
        "\n"
        "مسابقات والیبال المپیک سیدنی\n"
        "   \n"
        "فوتبال ایران در جام جهانی\n",
        encoding="utf-8",
    )
    index_dir = tmp_path / "index"
    index_data = build_index(corpus_file, index_dir, progress_every=0)

    # 3 non-empty documents across 5 lines.
    assert index_data.n_docs == 3
    assert index_data.max_doc_id == 5

    engine = SearchEngine.load(index_dir)
    assert engine.get_document(1) == "تیم ملی فوتبال ایران"
    assert engine.get_document(3) == "مسابقات والیبال المپیک سیدنی"
    assert engine.get_document(5) == "فوتبال ایران در جام جهانی"

    with pytest.raises(InvalidDocIdError):
        engine.get_document(2)
    with pytest.raises(InvalidDocIdError):
        engine.get_document(4)
    with pytest.raises(InvalidDocIdError):
        engine.get_document(0)
    with pytest.raises(InvalidDocIdError):
        engine.get_document(6)


def test_document_as_query_scores_one(tmp_path: Path) -> None:
    """Acceptance: querying with a corpus document must yield score 1.0."""
    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text(
        "تیم والیبال کره جنوبی به المپیک سیدنی راه یافت\n"
        "اشمایکل یک باشگاه دانمارکی را خرید\n"
        "تیم ملی فوتبال ایران در مسابقات آسیایی پیروز شد\n",
        encoding="utf-8",
    )
    index_dir = tmp_path / "index"
    build_index(corpus_file, index_dir, progress_every=0)
    engine = SearchEngine.load(index_dir)

    resp_by_id = engine.search_by_doc_id(2)
    assert resp_by_id.results[0].doc_id == 2
    assert resp_by_id.results[0].score == pytest.approx(1.0, abs=1e-9)

    resp_by_text = engine.search_text(engine.get_document(1))
    assert resp_by_text.results[0].doc_id == 1
    assert resp_by_text.results[0].score == pytest.approx(1.0, abs=1e-9)


def test_arabic_and_persian_queries_identical_results(tmp_path: Path) -> None:
    """Acceptance: Arabic and Persian Yeh/Kaf must produce identical results."""
    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text(
        "کتاب علمی دانشگاه تهران\n"
        "مسابقات کشتی آزاد قهرمانی کشور\n"
        "نمایشگاه کتاب بین‌المللی تهران\n",
        encoding="utf-8",
    )
    index_dir = tmp_path / "index"
    build_index(corpus_file, index_dir, progress_every=0)
    engine = SearchEngine.load(index_dir)

    res_persian = engine.search_text("کتاب علمی")
    res_arabic = engine.search_text("كتاب علمي")

    assert [(r.doc_id, round(r.score, 9)) for r in res_persian.results] == [
        (r.doc_id, round(r.score, 9)) for r in res_arabic.results
    ]


def test_tie_breaking_and_zero_score_exclusion(tmp_path: Path) -> None:
    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text(
        "ایران فوتبال\n"
        "ایران فوتبال\n"
        "معماری سنتی\n",
        encoding="utf-8",
    )
    index_dir = tmp_path / "index"
    build_index(corpus_file, index_dir, progress_every=0)
    engine = SearchEngine.load(index_dir)

    resp = engine.search_text("فوتبال")
    assert [r.doc_id for r in resp.results] == [1, 2]
    assert resp.results[0].score == pytest.approx(resp.results[1].score)
    # Doc 3 has zero similarity and must be excluded.
    assert all(r.score > 0.0 for r in resp.results)


def test_error_conditions(tmp_path: Path) -> None:
    with pytest.raises(IndexNotFoundError):
        SearchEngine.load(tmp_path / "missing_index")

    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text("سلام دنیا\nکتاب فارسی\n", encoding="utf-8")
    index_dir = tmp_path / "index"
    build_index(corpus_file, index_dir, progress_every=0)
    engine = SearchEngine.load(index_dir)

    with pytest.raises(EmptyQueryError):
        engine.search_text("   ")

    with pytest.raises(EmptyQueryError):
        engine.search_text("... !!!")

    unknown_resp = engine.search_text("کلمه_ناشناخته_موجود_نیست")
    assert unknown_resp.results == []
    assert unknown_resp.known_terms == []


def test_fastapi_endpoints(tmp_path: Path, monkeypatch: pytest.MonkeyPatch) -> None:
    """Verify FastAPI thin layer endpoints without business logic."""
    from fastapi.testclient import TestClient
    import api.main as api_main

    corpus_file = tmp_path / "corpus.txt"
    corpus_file.write_text(
        "تیم والیبال کره جنوبی به المپیک سیدنی راه یافت\n"
        "اشمایکل یک باشگاه دانمارکی را خرید\n"
        "تیم ملی فوتبال ایران در جام جهانی\n",
        encoding="utf-8",
    )
    index_dir = tmp_path / "index"
    build_index(corpus_file, index_dir, progress_every=0)

    monkeypatch.setattr(api_main, "INDEX_DIR", index_dir)
    monkeypatch.setattr(api_main, "CORPUS_PATH", None)

    with TestClient(api_main.app) as client:
        stats_res = client.get("/api/stats")
        assert stats_res.status_code == 200
        stats_body = stats_res.json()
        assert stats_body["n_docs"] == 3
        assert stats_body["vocab_size"] > 0

        search_res = client.post("/api/search", json={"query": "والیبال المپیک"})
        assert search_res.status_code == 200
        search_body = search_res.json()
        assert search_body["results"][0]["doc_id"] == 1
        assert len(search_body["results"][0]["terms"]) == 2

        doc_search_res = client.post("/api/search", json={"doc_id": 2})
        assert doc_search_res.status_code == 200
        assert doc_search_res.json()["results"][0]["doc_id"] == 2
        assert doc_search_res.json()["results"][0]["score"] == pytest.approx(1.0)

        doc_res = client.get("/api/documents/1")
        assert doc_res.status_code == 200
        assert "والیبال" in doc_res.json()["text"]

        assert client.get("/api/documents/999").status_code == 404
        assert client.post("/api/search", json={}).status_code == 400
        assert client.post("/api/search", json={"query": "   "}).status_code == 400

