// ---------------------------------------------------------------------------
// retriever.js
// STEP 2 of Query Phase: take all query variants from queryTranslation.js,
// embed each one, search Qdrant for each, then fuse the separate ranked
// lists into one final ranked list using Reciprocal Rank Fusion (RRF).
//
// Why RRF? Each query variant returns its own ranking of chunks. A chunk
// that appears near the top across MULTIPLE variants is more likely to be
// truly relevant than a chunk that only one variant happened to surface.
// RRF rewards documents that rank well consistently, without needing to
// compare raw similarity scores (which aren't directly comparable across
// different query variants).
// ---------------------------------------------------------------------------
import { qdrant, CONFIG } from "../config.js";
import { embedBatch } from "../embeddings.js";

const RRF_K = 60; // standard smoothing constant used in RRF formula

/**
 * Search Qdrant for the single closest chunks to one embedding vector.
 * @param {number[]} vector
 * @returns {Promise<Array<{id: string, text: string, score: number}>>}
 */
async function searchByVector(vector) {
  const results = await qdrant.search(CONFIG.qdrantCollection, {
    vector,
    limit: CONFIG.topKPerQueryVariant,
    with_payload: true,
  });

  return results.map((r) => ({
    id: r.id,
    text: r.payload.text,
    score: r.score,
  }));
}

/**
 * Combine several ranked lists of documents into one list using
 * Reciprocal Rank Fusion: score(doc) = sum over lists of 1 / (k + rank).
 * @param {Array<Array<{id: string, text: string}>>} rankedLists
 * @returns {Array<{id: string, text: string, rrfScore: number}>} sorted descending by rrfScore
 */
function reciprocalRankFusion(rankedLists) {
  const fused = new Map(); // id -> { text, rrfScore }

  for (const list of rankedLists) {
    list.forEach((doc, rank) => {
      const contribution = 1 / (RRF_K + rank + 1); // rank is 0-indexed, +1 makes it 1-indexed
      const existing = fused.get(doc.id);
      if (existing) {
        existing.rrfScore += contribution;
      } else {
        fused.set(doc.id, { id: doc.id, text: doc.text, rrfScore: contribution });
      }
    });
  }

  return [...fused.values()].sort((a, b) => b.rrfScore - a.rrfScore);
}

/**
 * Given all query variants (original, rewritten, stepBack, subQueries, hyde),
 * search the vector DB with each and fuse the results.
 * @param {{original: string, rewritten: string, stepBack: string, subQueries: string[], hyde: string}} variants
 * @returns {Promise<Array<{id: string, text: string, rrfScore: number}>>} top documents after RRF
 */
export async function retrieveWithFusion(variants) {
  // Flatten every text variant we want to search with into one array.
  const searchTexts = [
    variants.original,
    variants.rewritten,
    variants.stepBack,
    ...variants.subQueries,
    variants.hyde,
  ];

  // Embed all variants in one batched call, then search each in parallel.
  const vectors = await embedBatch(searchTexts);
  const rankedLists = await Promise.all(vectors.map((v) => searchByVector(v)));

  // Fuse the N ranked lists into one, then keep only the final top K.
  const fused = reciprocalRankFusion(rankedLists);
  return fused.slice(0, CONFIG.finalTopK);
}
