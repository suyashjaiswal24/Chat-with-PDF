# Advance RAG over PDFs (Express + OpenAI + Qdrant)

A beginner-friendly, "plain SDK" implementation of an advanced RAG pipeline:
Query Translation + HyDE + Reciprocal Rank Fusion (RRF) + Corrective RAG (CRAG) retry loop.

## Setup

1. Start Qdrant locally (Docker Desktop must be running):
   ```
   npm run qdrant:up
   ```
   (stop it later with `npm run qdrant:down`)
2. Copy `.env.example` to `.env` and fill in your `OPENAI_API_KEY`.
3. Install dependencies:
   ```
   npm install
   ```
4. Run the server:
   ```
   npm start
   ```

## API

### `POST /upload` (Indexing Phase)
Upload a PDF (multipart form field name: `pdf`).
```
curl -F "pdf=@mydoc.pdf" http://localhost:3000/upload
```

### `POST /query` (Query Phase)
```
curl -X POST http://localhost:3000/query \
  -H "Content-Type: application/json" \
  -d '{"query": "What does the document say about refund policy?"}'
```

## File Map (flow order)

**Indexing Phase** — `POST /upload` calls `src/indexing/indexer.js`, which runs:
1. `pdfLoader.js` — PDF buffer -> plain text
2. `chunker.js` — plain text -> overlapping fixed-size chunks
3. `embeddings.js` — chunks -> vector embeddings (OpenAI)
4. `indexer.js` — stores `{ text, vector }` pairs as points in Qdrant

**Query Phase** — `POST /query` calls `src/query/cragLoop.js`, which runs:
1. `queryTranslation.js` — raw query -> `rewritten`, `stepBack`, `subQueries`, and a `hyde` passage
2. `retriever.js` — embeds every variant, searches Qdrant for each, fuses all ranked lists with **Reciprocal Rank Fusion (RRF)**, returns top 5 chunks
3. `generator.js` — LLM answers the ORIGINAL query using those top 5 chunks
4. `grader.js` — a cheap "mini" model scores the answer 1-10, and if it scores low, extracts keywords describing what's missing
5. Back in `cragLoop.js`: if score > threshold, return the answer. Otherwise, feed the grader's keywords back into step 1 (to steer a new HyDE passage) and repeat, up to `CONFIG.maxCragRetries` (default 3) times. Returns the best-scoring answer seen.

## Config

All tunables (chunk size/overlap, score threshold, retry count, models, etc.) live in `src/config.js`.
