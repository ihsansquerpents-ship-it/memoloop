import * as pdfjsLib from "pdfjs-dist";
import Tesseract from "tesseract.js";

export interface LocalExtractResult {
  extractedText: string;
  text: string;
  lowConfidenceTerms: string[];
  sourceNote?: string;
}

export async function extractTextLocally(
  file: File,
  onProgress?: (progress: number, status?: string) => void
): Promise<LocalExtractResult> {
  const isPdf =
    file.type === "application/pdf" || file.name.toLowerCase().endsWith(".pdf");

  if (isPdf) {
    onProgress?.(10, "Membaca dokumen PDF...");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const totalPages = pdf.numPages;
    const pageTexts: string[] = [];

    for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const content = await page.getTextContent();
      const strings = content.items
        .map((item) => ("str" in item ? item.str : ""))
        .filter(Boolean);
      pageTexts.push(strings.join(" "));
      onProgress?.(
        Math.round((pageNum / totalPages) * 80),
        `Mengekstrak halaman ${pageNum} dari ${totalPages}...`
      );
    }

    const combinedText = pageTexts
      .join("\n\n")
      .replace(/[ \t]+/g, " ")
      .trim();

    if (combinedText.length > 20) {
      onProgress?.(100, "Selesai");
      return {
        extractedText: combinedText,
        text: combinedText,
        lowConfidenceTerms: [],
        sourceNote: `PDF (${totalPages} halaman) diproses lokal di browser`,
      };
    }

    // Cadangan OCR jika PDF berupa gambar hasil scan
    onProgress?.(30, "PDF hasil scan terdeteksi, memindai OCR...");
    const firstPage = await pdf.getPage(1);
    const viewport = firstPage.getViewport({ scale: 2.0 });
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    canvas.height = viewport.height;
    canvas.width = viewport.width;

    if (context) {
      await firstPage.render({
        canvasContext: context,
        viewport,
        canvas,
      } as Parameters<typeof firstPage.render>[0]).promise;

      const blob = await new Promise<Blob | null>((resolve) =>
        canvas.toBlob(resolve, "image/png")
      );
      if (blob) {
        const scanFile = new File([blob], "scan-page-1.png", {
          type: "image/png",
        });
        return runImageOcr(scanFile, onProgress);
      }
    }

    return {
      extractedText: "",
      text: "",
      lowConfidenceTerms: [],
      sourceNote: "Tidak ada teks yang terbaca dari dokumen PDF",
    };
  }

  return runImageOcr(file, onProgress);
}

async function runImageOcr(
  file: File,
  onProgress?: (progress: number, status?: string) => void
): Promise<LocalExtractResult> {
  const result = await Tesseract.recognize(file, "ind+eng", {
    logger: (info) => {
      if (info.status === "recognizing text") {
        const pct = Math.round((info.progress || 0) * 100);
        onProgress?.(pct, `Memindai teks... ${pct}%`);
      }
    },
  });

  const extractedText = (result.data.text || "").trim();
  const lowConfidenceSet = new Set<string>();

  const words =
    (
      result.data as unknown as {
        words?: Array<{ text: string; confidence: number }>;
      }
    ).words || [];

  for (const w of words) {
    const cleanWord = w.text.replace(/[^a-zA-Z0-9\u00C0-\u024F-]/g, "");
    if (w.confidence < 75 && cleanWord.length > 2) {
      lowConfidenceSet.add(cleanWord);
    }
  }

  onProgress?.(100, "Selesai");
  return {
    extractedText,
    text: extractedText,
    lowConfidenceTerms: Array.from(lowConfidenceSet),
    sourceNote: "Gambar dipindai lokal di browser (OCR)",
  };
}