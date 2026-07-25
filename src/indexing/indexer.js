// ---------------------------------------------------------------------------
// indexer.js
// Orchestrates the full Indexing Phase:
//   PDF buffer -> extract text -> chunk -> embed chunks -> store in Qdrant
// This is the only file the server route needs to call for indexing.
// ---------------------------------------------------------------------------
import { v4 as uuidv4 } from "uuid";
import { qdrant, CONFIG } from "../config.js";
import { extractTextFromPdf } from "./pdfLoader.js";
import { chunkText } from "./chunker.js";
import { embedBatch } from "../embeddings.js";

/**
 * Make sure the Qdrant collection exists before we write to it.
 * Safe to call every time; it no-ops if the collection is already there.
 */
async function ensureCollection() {
  const { collections } = await qdrant.getCollections();
  const exists = collections.some((c) => c.name === CONFIG.qdrantCollection);

  if (!exists) {
    await qdrant.createCollection(CONFIG.qdrantCollection, {
      vectors: { size: CONFIG.embeddingDims, distance: "Cosine" },
    });
  }
}

/**
 * Full indexing pipeline for one uploaded PDF.
 * @param {Buffer} pdfBuffer - uploaded file content
 * @param {string} fileName - original file name (stored as metadata)
 * @returns {Promise<{chunksIndexed: number}>}
 */
export async function indexPdf(pdfBuffer, fileName) {
  // 1) PDF -> raw text
  const fullText = await extractTextFromPdf(pdfBuffer);

  // 2) raw text -> overlapping chunks
  const chunks = chunkText(fullText);
  if (chunks.length === 0) {
    throw new Error("No text could be extracted from this PDF.");
  }

  // 3) chunks -> vector embeddings (batched for speed/cost)
  const vectors = await embedBatch(chunks);

  // 4) make sure the vector DB collection exists
  await ensureCollection();

  // 5) store each (chunk text + vector) pair as a point in Qdrant
  const points = chunks.map((chunkContent, i) => ({
    id: uuidv4(),
    vector: vectors[i],
    payload: {
      text: chunkContent,
      fileName,
      chunkIndex: i,
    },
  }));

  await qdrant.upsert(CONFIG.qdrantCollection, { points });

  return { chunksIndexed: points.length };
}
