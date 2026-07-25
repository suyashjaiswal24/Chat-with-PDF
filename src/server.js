// ---------------------------------------------------------------------------
// server.js
// Express entry point. Exposes two routes:
//
//   POST /upload  -> Indexing Phase   (see src/indexing/indexer.js)
//   POST /query   -> Query Phase/CRAG (see src/query/cragLoop.js)
// ---------------------------------------------------------------------------
import express from "express";
import multer from "multer";
import { CONFIG } from "./config.js";
import { indexPdf } from "./indexing/indexer.js";
import { answerQuery } from "./query/cragLoop.js";

const app = express();
app.use(express.json());

// Store uploaded PDFs in memory only (no need to save to disk for this flow).
const upload = multer({ storage: multer.memoryStorage() });

// -------------------------------------------------------------------------
// INDEXING PHASE: upload a PDF -> extract, chunk, embed, store in Qdrant
// -------------------------------------------------------------------------
app.post("/upload", upload.single("pdf"), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: "No PDF file uploaded (field name must be 'pdf')." });
    }

    const result = await indexPdf(req.file.buffer, req.file.originalname);
    res.json({ message: "PDF indexed successfully.", ...result });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

// -------------------------------------------------------------------------
// QUERY PHASE: user question -> query translation -> RRF retrieval ->
// generation -> grading -> CRAG retry loop -> final answer
// -------------------------------------------------------------------------
app.post("/query", async (req, res) => {
  try {
    const { query } = req.body;
    if (!query || typeof query !== "string") {
      return res.status(400).json({ error: "Request body must include a 'query' string." });
    }

    const result = await answerQuery(query);
    res.json(result);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: err.message });
  }
});

app.listen(CONFIG.port, () => {
  console.log(`Server running on http://localhost:${CONFIG.port}`);
});
