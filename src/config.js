// ---------------------------------------------------------------------------
// config.js
// Central place for env vars + shared clients (OpenAI, Qdrant).
// Every other file imports its clients from here instead of creating its own.
// ---------------------------------------------------------------------------
import "dotenv/config";
import OpenAI from "openai";
import { QdrantClient } from "@qdrant/js-client-rest";

export const CONFIG = {
  chatModel: process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini",
  graderModel: process.env.OPENAI_GRADER_MODEL || "gpt-4o-mini",
  embeddingModel:
    process.env.OPENAI_EMBEDDING_MODEL || "text-embedding-3-small",
  qdrantUrl: process.env.QDRANT_URL || "http://localhost:6333",
  qdrantCollection: process.env.QDRANT_COLLECTION || "pdf_chunks",
  port: process.env.PORT || 3000,

  // chunking
  chunkSize: 1000, // characters per chunk
  chunkOverlap: 200, // characters shared between consecutive chunks

  // embedding dimension for text-embedding-3-small
  embeddingDims: 1536,

  // CRAG loop
  maxCragRetries: 3,
  scoreThreshold: 6, // response must score > this to be accepted
  topKPerQueryVariant: 5, // how many docs to fetch per query variant before RRF
  finalTopK: 5, // how many docs survive after RRF
};

export const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

export const qdrant = new QdrantClient({ url: CONFIG.qdrantUrl });
