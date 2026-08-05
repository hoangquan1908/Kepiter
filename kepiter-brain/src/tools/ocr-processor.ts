import Tesseract from "tesseract.js";

/**
 * Process an image using Tesseract.js OCR to extract text
 */
export async function processOCR(imageUrl: string): Promise<string> {
  try {
    console.log("🔍 Starting OCR processing for:", imageUrl);

    const result = await Tesseract.recognize(imageUrl, "eng+vie", {
      logger: (info) => {
        if (info.status === "recognizing text") {
          console.log(
            `  OCR Progress: ${Math.round((info.progress || 0) * 100)}%`
          );
        }
      },
    });

    const extractedText = result.data.text.trim();

    if (!extractedText) {
      throw new Error("No text could be extracted from the image");
    }

    console.log("✅ OCR complete. Extracted", extractedText.length, "chars");

    return extractedText;
  } catch (error) {
    console.error("OCR processing failed:", error);
    throw new Error(
      `OCR failed: ${error instanceof Error ? error.message : "Unknown error"}`
    );
  }
}
