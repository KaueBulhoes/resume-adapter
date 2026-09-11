import mammoth from "mammoth";
// Must be imported before "pdf-parse" so the worker/canvas factory is
// registered. Without it serverless runtimes throw "DOMMatrix is not defined".
import "pdf-parse/worker";
import { PDFParse } from "pdf-parse";

export async function extractDocumentText(bytes: Uint8Array, mimeType: string) {
  if (
    mimeType ===
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    return result.value.trim();
  }

  if (mimeType === "application/pdf") {
    const parser = new PDFParse({ data: bytes });
    try {
      const result = await parser.getText();
      return result.text.trim();
    } finally {
      await parser.destroy();
    }
  }

  throw new Error("unsupported_document_type");
}
