// ---------------------------------------------------------------------------
// embeddings.js
// Shared helper to turn text into vector embeddings via OpenAI.
// Used by BOTH the indexing phase (embed chunks) and the query phase
// (embed query variants + HyDE passage).
// ---------------------------------------------------------------------------
import { openai, CONFIG } from "./config.js";

/**
 * Embed a single string.
 * @param {string} text
 * @returns {Promise<number[]>} embedding vector
 */
export async function embedText(text) {
  const response = await openai.embeddings.create({
    model: CONFIG.embeddingModel,
    input: text,
  });
  return response.data[0].embedding;
}

/**
 * Embed multiple strings in one batched API call (cheaper/faster than
 * calling embedText in a loop).
 * @param {string[]} texts
 * @returns {Promise<number[][]>} array of embedding vectors, same order as input
 */
export async function embedBatch(texts) {
  const response = await openai.embeddings.create({
    model: CONFIG.embeddingModel,
    input: texts,
  });
  return response.data.map((d) => d.embedding);
}
