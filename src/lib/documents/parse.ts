import "server-only";

/** Page texts from an uploaded file. An empty result means the file is a scan that needs OCR. */
export async function extractPages(bytes: ArrayBuffer, mime: string): Promise<string[]> {
  let pages: string[] = [];
  if (mime === "application/pdf") {
    const { extractText, getDocumentProxy } = await import("unpdf");
    const pdf = await getDocumentProxy(new Uint8Array(bytes));
    if (pdf.numPages > 100) throw new Error("Documents are limited to 100 pages.");
    pages = (await extractText(pdf, { mergePages: false })).text;
  } else if (mime === "application/vnd.openxmlformats-officedocument.wordprocessingml.document") {
    const mammoth = await import("mammoth");
    const { value } = await mammoth.extractRawText({ buffer: Buffer.from(bytes) });
    pages = paginate(value);
  } else if (mime === "text/plain") {
    pages = paginate(new TextDecoder().decode(bytes));
  }
  return pages.some((p) => p.trim().length > 20) ? pages : [];
}

/** Word and text files have no pages, so they are cut at form feeds or about 3,000 characters. */
export function paginate(text: string, size = 3000): string[] {
  return text.split("\f").flatMap((part) => {
    const pages: string[] = [""];
    for (const paragraph of part.split(/\n{2,}/)) {
      if (pages[pages.length - 1].length + paragraph.length > size && pages[pages.length - 1]) pages.push("");
      pages[pages.length - 1] += `${paragraph}\n\n`;
    }
    return pages.map((p) => p.trim()).filter(Boolean);
  });
}
