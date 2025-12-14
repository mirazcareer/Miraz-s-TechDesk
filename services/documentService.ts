import * as pdfjsLib from 'pdfjs-dist';
import * as mammoth from 'mammoth';

// Handle ES module vs CommonJS export structure for pdfjs-dist
// @ts-ignore
const pdfjs = pdfjsLib.default ? pdfjsLib.default : pdfjsLib;

// Initialize PDF.js worker
if (pdfjs.GlobalWorkerOptions) {
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://unpkg.com/pdfjs-dist@3.11.174/build/pdf.worker.min.js';
}

export const extractTextFromPdf = async (arrayBuffer: ArrayBuffer): Promise<string> => {
  try {
    const loadingTask = pdfjs.getDocument({ data: arrayBuffer });
    const pdf = await loadingTask.promise;
    let fullText = '';
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n\n';
    }
    return fullText;
  } catch (e) {
    console.error("PDF Extraction Error:", e);
    throw new Error("Could not parse PDF file.");
  }
};

export const extractTextFromDocx = async (arrayBuffer: ArrayBuffer): Promise<string> => {
  try {
    const result = await mammoth.extractRawText({ arrayBuffer });
    return result.value;
  } catch (e) {
    console.error("DOCX Extraction Error:", e);
    throw new Error("Could not parse DOCX file.");
  }
};