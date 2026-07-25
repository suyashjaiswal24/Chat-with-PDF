// ---------------------------------------------------------------------------
// chunker.js
// STEP 2 of Indexing Phase: split the full PDF text into overlapping,
// fixed-size chunks. Overlap keeps sentences that straddle a chunk boundary
// from losing context.
// ---------------------------------------------------------------------------
import { CONFIG } from "../config.js";

/**
 * Split text into fixed-size chunks with overlap.
 * @param {string} text - full text to split
 * @returns {string[]} array of chunk strings
 */
export function chunkText(text) {
  const cleaned = text.replace(/\s+/g, " ").trim();
  const { chunkSize, chunkOverlap } = CONFIG;

  const chunks = [];
  let start = 0;

  while (start < cleaned.length) {
    const end = Math.min(start + chunkSize, cleaned.length);
    chunks.push(cleaned.slice(start, end));

    if (end === cleaned.length) break;
    // move the window forward, but re-include the last `chunkOverlap` chars
    start = end - chunkOverlap;
  }

  return chunks;
}
