// ---------------------------------------------------------------------------
// pdfLoader.js
// STEP 1 of Indexing Phase: take a raw PDF file buffer and extract plain text.
// ---------------------------------------------------------------------------
import pdfParse from "pdf-parse";

/**
 * Extract raw text from a PDF file buffer.
 * @param {Buffer} pdfBuffer - the uploaded PDF file's binary content
 * @returns {Promise<string>} full plain text of the PDF
 */
export async function extractTextFromPdf(pdfBuffer) {
  const data = await pdfParse(pdfBuffer);
  return data.text;
}
