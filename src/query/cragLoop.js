// ---------------------------------------------------------------------------
// cragLoop.js
// Orchestrates the ENTIRE Query Phase, in order:
//
//   1. translateQuery()      -> build query variants (rewritten, stepBack,
//                                subQueries, HyDE) from the raw user query
//   2. retrieveWithFusion()  -> embed + search each variant, fuse with RRF,
//                                get top 5 documents
//   3. generateAnswer()      -> LLM answers the ORIGINAL query using those
//                                top 5 documents
//   4. gradeAnswer()         -> mini model scores the answer 1-10
//
//   CRAG (Corrective RAG) loop:
//   If score > threshold -> done, return the answer.
//   If score <= threshold -> take the grader's improvementKeywords, use them
//   to steer a NEW HyDE passage + retrieval round, regenerate the answer,
//   and grade again. Repeat up to CONFIG.maxCragRetries times, then return
//   the best answer found even if it never crossed the threshold.
// ---------------------------------------------------------------------------
import { CONFIG } from "../config.js";
import { translateQuery } from "./queryTranslation.js";
import { retrieveWithFusion } from "./retriever.js";
import { generateAnswer } from "./generator.js";
import { gradeAnswer } from "./grader.js";

/**
 * Run the full CRAG query pipeline for one user question.
 * @param {string} rawQuery - the user's original question
 * @returns {Promise<{answer: string, score: number, attempts: number}>}
 */
export async function answerQuery(rawQuery) {
  let bestAnswer = null;
  let bestScore = -1;
  let improvementKeywords = [];

  for (let attempt = 1; attempt <= CONFIG.maxCragRetries; attempt++) {
    // 1) Query Translation (+ HyDE) -- steered by keywords from a prior
    //    failed attempt, if any.
    const variants = await translateQuery(rawQuery, improvementKeywords);

    // 2) Retrieve top documents via multi-query search + RRF
    const topDocs = await retrieveWithFusion(variants);

    // 3) Generate the answer to the ORIGINAL query using those documents
    const answer = await generateAnswer(rawQuery, topDocs);

    // 4) Grade the answer with the mini model
    const { score, improvementKeywords: newKeywords } = await gradeAnswer(rawQuery, answer);

    if (score > bestScore) {
      bestAnswer = answer;
      bestScore = score;
    }

    // Good enough -> stop looping and return immediately.
    if (score > CONFIG.scoreThreshold) {
      return { answer, score, attempts: attempt };
    }

    // Not good enough -> feed the grader's keywords into the next loop
    // iteration so retrieval/HyDE can target the missing information.
    improvementKeywords = newKeywords;
  }

  // Exhausted all retries -- return the best answer we saw, even though it
  // never crossed the score threshold.
  return { answer: bestAnswer, score: bestScore, attempts: CONFIG.maxCragRetries };
}
