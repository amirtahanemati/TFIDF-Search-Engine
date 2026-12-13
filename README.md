# Persian TF-IDF Search Engine (`persian-tfidf-search`)

An Information Retrieval course project implementing a TF-IDF vector space search engine over the **Hamshahri Persian corpus** (`HAM2-corpus-all.txt`, ~457.5 MB, `129,883` non-empty documents), built from scratch without external search libraries.

## Features

- **Streaming Inverted Index:** Processes the full ~500 MB UTF-8 corpus line-by-line (1-based `doc_id` = line number), skipping empty lines while preserving line numbering and storing byte offsets for instant document retrieval.
- **Unified Persian Preprocessing:** Identical normalization and tokenization for documents and queries — Arabic Yeh/Kaf (`ي`/`ك`) to Persian (`ی`/`ک`), Persian/Arabic digits to ASCII, removal of diacritics (`U+064B–U+0652`), Tatweel (`U+0640`), and ZWNJ (`U+200C`), Latin lowercasing, no stemming, and no stop-word removal.
- **Exact Course Formulas (`ltc.ltc`):** Log-frequency TF, base-10 IDF, TF-IDF weighting, and cosine similarity with zero-norm protection.
- **Term-at-a-Time (TAAT) Scoring:** Fast vectorized dot-product accumulation with `numpy` and compact `array('I')` posting lists; top-$k$ ranking sorted descending by score (ascending `doc_id` tie-breaker) with zero-score exclusion.
- **CLI, Thin FastAPI & Offline RTL Web UI:** Command-line interface, thin REST API, and a responsive Persian RTL React + TypeScript + Tailwind UI with locally bundled `Vazirmatn` font and offline `KaTeX` LaTeX formula rendering.

## Project Structure

```text
engine/
  __init__.py     # Public package exports
  preprocess.py   # Persian/Arabic normalization & tokenization
  formulas.py     # Scalar & vectorized TF, IDF, TF-IDF, cosine similarity
  indexer.py      # Streaming inverted index builder, L2 norms & disk persistence
  searcher.py     # Term-at-a-time (TAAT) search, ranking & term breakdown
api/
  main.py         # Thin FastAPI layer (delegates all logic to engine/)
web/
  public/         # Custom SVG favicon
  src/            # Offline RTL React + TypeScript + Vite + Tailwind + KaTeX UI
    components/   # SearchBar, ResultsList, DocumentDetail, MathFormula, Icons
    utils/        # Persian-aware term highlighter
tests/
  test_engine.py  # Unit, acceptance (0.827, self-query=1.0), and API tests
cli.py            # Command-line interface (build / search / doc)
requirements.txt
data/             # Corpus file HAM2-corpus-all.txt (gitignored)
index/            # Built index artifacts (gitignored)
```

## Mathematical Formulas

All formulas live in `engine/formulas.py` and are applied identically to both documents and queries:

$$w_{\mathrm{tf}} = \begin{cases} 1 + \log_{10}(\mathrm{tf}) & \mathrm{tf} > 0 \\ 0 & \mathrm{tf} = 0 \end{cases}$$

$$\mathrm{idf} = \log_{10}\!\left(\frac{N}{\mathrm{df}}\right), \qquad w = w_{\mathrm{tf}} \cdot \mathrm{idf}$$

$$\cos(\vec{q}, \vec{d}) = \frac{\sum w_q \, w_d}{|\vec{q}|\,|\vec{d}|}$$

(Returns `0.0` if $|\vec{q}| = 0$ or $|\vec{d}| = 0$.)

## Setup & Usage

### 1. Install Python Dependencies

```bash
pip install -r requirements.txt
```

### 2. Build the Index (One-Time Offline Step)

Place `HAM2-corpus-all.txt` inside `data/`, then run:

```bash
python cli.py build
```

This creates four artifacts in `index/`: `postings.pkl`, `doc_norms.npy`, `line_offsets.npy`, and `meta.json`.

### 3. Search via CLI

```bash
# Free-text query
python cli.py search "تیم ملی والیبال المپیک سیدنی"

# Search using an existing document as the query (by 1-based line number)
python cli.py doc 1
```

### 4. Run Automated Tests

```bash
python -m pytest -v
```

### 5. Run the FastAPI Server

```bash
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

**Endpoints:**
- `POST /api/search` — body `{ "query": "...", "top_k": 10 }` or `{ "doc_id": 1, "top_k": 10 }`  
  Returns `time_ms`, `results` (`rank`, `doc_id`, `score`, `snippet`, `terms`), `known_terms`, `unknown_terms`, and `query_doc_id`.
- `GET /api/documents/{doc_id}` — returns the full raw text of document `doc_id`.
- `GET /api/stats` — returns `n_docs`, `vocab_size`, and `build_time_seconds`.

### 6. Run the Offline Web UI (Port `3000`)

```bash
cd web
npm install
npm run dev
```

Open `http://localhost:3000` in your browser. Vite proxies `/api/*` requests to `http://127.0.0.1:8000`. All fonts (`Vazirmatn` and `KaTeX`) and icons are bundled locally so the UI works completely offline on both desktop and mobile.

## Full Corpus Benchmarks (`HAM2-corpus-all.txt`)

- **Corpus size:** `457.5 MB` (`129,883` non-empty documents)
- **Vocabulary size (`|V|`):** `268,512` unique terms
- **Index build time:** `~62 s`
- **Index size on disk:** `~203 MB` (`postings.pkl`, `doc_norms.npy`, `line_offsets.npy`, `meta.json`)
- **Index load time:** `~0.8 s`
- **Memory usage (loaded index):** `~466 MB` RSS (`~616 MB` peak)
- **Query latency:** `~8–13 ms` (free-text queries), `~93 ms` (full-document query)
