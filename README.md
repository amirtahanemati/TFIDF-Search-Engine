# Persian TF-IDF Search Engine (`persian-tfidf-search`)

An Information Retrieval course project implementing a TF-IDF vector space search engine over the Hamshahri Persian corpus (`HAM2-corpus-all.txt`, ~457 MB, 129,883 documents).

## Project Structure

```text
engine/
  preprocess.py   # Persian/Arabic normalization & tokenization
  formulas.py     # TF, IDF, TF-IDF, and cosine similarity formulas
  indexer.py      # Streaming inverted index builder & disk persistence
  searcher.py     # Term-at-a-time (TAAT) search and ranking engine
api/
  main.py         # Thin FastAPI layer (no scoring/business logic)
web/
  src/            # Offline Persian RTL React + TypeScript + Vite + Tailwind UI
tests/
  test_engine.py  # Unit, acceptance, and API tests
cli.py            # Command-line interface
requirements.txt
```

## Formulas

All weights are computed identically for documents and queries in `engine/formulas.py`:

- **Log-frequency TF weight:** `w_tf = 1 + log10(tf)` if `tf > 0` else `0`
- **Inverse document frequency:** `idf = log10(N / df)`
- **TF-IDF weight:** `w = w_tf * idf`
- **Cosine similarity:** `cos(q, d) = sum(w_q * w_d) / (|q| * |d|)` (returns `0.0` if either norm is zero)

## Setup

### 1. Python Backend & CLI

```bash
pip install -r requirements.txt
```

### 2. Build the Index

Place `HAM2-corpus-all.txt` inside `data/`, then build the index once:

```bash
python cli.py build
```

### 3. Search via CLI

```bash
# Free-text query
python cli.py search "تیم ملی والیبال المپیک سیدنی"

# Search using an existing document (by 1-based line number)
python cli.py doc 1
```

### 4. Run Tests

```bash
python -m pytest -v
```

### 5. Run FastAPI Server

```bash
uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Endpoints:
- `POST /api/search` — body `{ "query": "..." }` or `{ "doc_id": 1 }`
- `GET /api/documents/{id}` — full text of document `id`
- `GET /api/stats` — `n_docs`, `vocab_size`, `build_time_seconds`

### 6. Run Offline React UI

```bash
cd web
npm install
npm run dev
```

The UI bundles the `Vazirmatn` Persian font locally via `@fontsource/vazirmatn` and runs completely offline.

## Full Corpus Benchmarks (`HAM2-corpus-all.txt`)

- **Corpus size:** 457.5 MB (`129,883` non-empty documents)
- **Vocabulary size:** `268,512` unique terms
- **Index build time:** `62.14 s`
- **Index size on disk:** `203.0 MB` (`postings.pkl`, `doc_norms.npy`, `line_offsets.npy`, `meta.json`)
- **Index load time:** `0.77 s`
- **Memory usage (loaded index):** `466.0 MB` RSS (`615.8 MB` peak)
- **Query latency:** `~8–13 ms` (free-text queries), `~93 ms` (full-document query)

