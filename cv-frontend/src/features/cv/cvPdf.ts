import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Cv } from './cvApi';
import { CvDocument } from './CvDocument';

// The on-screen CV preview (`.doc`) is the single source of truth. To download
// it we rasterize that exact DOM with html2canvas and place it into an A4 PDF
// with jsPDF — no separate PDF template that could drift from the preview.
//
// `.doc` is 794px wide, which is A4 width at 96 DPI, so the capture maps cleanly
// onto an A4 page. The same `CvDocument` component + global `styles.css` are used
// here as on the preview screen, so the result matches what the user sees.

const A4_WIDTH_MM = 210;
const A4_HEIGHT_MM = 297;
// Content can spill a few millimetres past one page purely from rounding when the
// capture is scaled to A4 width. Only start a second page once the leftover is
// clearly real content, otherwise a one-page CV gets a blank trailing page.
const PAGE_OVERFLOW_TOLERANCE_MM = 12;
// `.doc` native width in CSS pixels (see styles.css `.doc { width: 794px }`).
const DOC_WIDTH_PX = 794;
const WATERMARK_FILE_SUFFIX = 'watermarked';
const WATERMARK_TEXT = 'CV MANAGER';
const ZIP_GENERAL_PURPOSE_UTF8_FLAG = 0x0800;
const ZIP_STORE_METHOD = 0;
const ZIP_VERSION_NEEDED = 20;

type ZipFile = {
  name: string;
  data: Uint8Array;
  modifiedAt?: Date;
};

function sanitizeFilename(name: string) {
  const cleaned = name
    .replace(/[\\/:*?"<>|]/g, ' ') // characters not allowed in file systems
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'cv';
}

function createCrc32Table() {
  const table = new Uint32Array(256);
  for (let i = 0; i < table.length; i += 1) {
    let crc = i;
    for (let bit = 0; bit < 8; bit += 1) {
      crc = crc & 1 ? 0xedb88320 ^ (crc >>> 1) : crc >>> 1;
    }
    table[i] = crc >>> 0;
  }
  return table;
}

const CRC32_TABLE = createCrc32Table();

function crc32(data: Uint8Array) {
  let crc = 0xffffffff;
  for (const byte of data) {
    crc = CRC32_TABLE[(crc ^ byte) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

function uint16(value: number) {
  const bytes = new Uint8Array(2);
  new DataView(bytes.buffer).setUint16(0, value, true);
  return bytes;
}

function uint32(value: number) {
  const bytes = new Uint8Array(4);
  new DataView(bytes.buffer).setUint32(0, value, true);
  return bytes;
}

function concatBytes(parts: Uint8Array[]) {
  const totalLength = parts.reduce((sum, part) => sum + part.length, 0);
  const output = new Uint8Array(totalLength);
  let offset = 0;
  for (const part of parts) {
    output.set(part, offset);
    offset += part.length;
  }
  return output;
}

function getDosDateTime(date: Date) {
  const year = Math.min(2107, Math.max(1980, date.getFullYear()));
  return {
    dosTime: (date.getHours() << 11) | (date.getMinutes() << 5) | Math.floor(date.getSeconds() / 2),
    dosDate: ((year - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate()
  };
}

function createZipBlob(files: ZipFile[]) {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;
  const fallbackModifiedAt = new Date();

  for (const file of files) {
    const filenameBytes = encoder.encode(file.name);
    const { dosDate, dosTime } = getDosDateTime(file.modifiedAt ?? fallbackModifiedAt);
    const checksum = crc32(file.data);

    const localHeader = concatBytes([
      uint32(0x04034b50),
      uint16(ZIP_VERSION_NEEDED),
      uint16(ZIP_GENERAL_PURPOSE_UTF8_FLAG),
      uint16(ZIP_STORE_METHOD),
      uint16(dosTime),
      uint16(dosDate),
      uint32(checksum),
      uint32(file.data.length),
      uint32(file.data.length),
      uint16(filenameBytes.length),
      uint16(0),
      filenameBytes
    ]);

    const centralHeader = concatBytes([
      uint32(0x02014b50),
      uint16(ZIP_VERSION_NEEDED),
      uint16(ZIP_VERSION_NEEDED),
      uint16(ZIP_GENERAL_PURPOSE_UTF8_FLAG),
      uint16(ZIP_STORE_METHOD),
      uint16(dosTime),
      uint16(dosDate),
      uint32(checksum),
      uint32(file.data.length),
      uint32(file.data.length),
      uint16(filenameBytes.length),
      uint16(0),
      uint16(0),
      uint16(0),
      uint16(0),
      uint32(0),
      uint32(localOffset),
      filenameBytes
    ]);

    localParts.push(localHeader, file.data);
    centralParts.push(centralHeader);
    localOffset += localHeader.length + file.data.length;
  }

  const centralDirectory = concatBytes(centralParts);
  const endOfCentralDirectory = concatBytes([
    uint32(0x06054b50),
    uint16(0),
    uint16(0),
    uint16(files.length),
    uint16(files.length),
    uint32(centralDirectory.length),
    uint32(localOffset),
    uint16(0)
  ]);

  return new Blob([...localParts, centralDirectory, endOfCentralDirectory], { type: 'application/zip' });
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

async function waitForAssets(node: HTMLElement) {
  // Make sure fonts are loaded so text is measured/rendered correctly.
  if (document.fonts?.ready) {
    await document.fonts.ready;
  }
  // Make sure any images inside the preview have finished loading.
  const images = Array.from(node.querySelectorAll('img'));
  await Promise.all(
    images.map((img) =>
      img.complete
        ? Promise.resolve()
        : new Promise<void>((resolve) => {
            img.addEventListener('load', () => resolve(), { once: true });
            img.addEventListener('error', () => resolve(), { once: true });
          })
    )
  );
}

function addWatermark(pdf: jsPDF) {
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(32);
  pdf.setTextColor(210, 215, 222);

  for (let y = 55; y < A4_HEIGHT_MM + 70; y += 70) {
    for (let x = -20; x < A4_WIDTH_MM + 90; x += 95) {
      pdf.text(WATERMARK_TEXT, x, y, { angle: -35, align: 'center' });
    }
  }
}

function createPdfFromCanvas(canvas: HTMLCanvasElement, options?: { watermarked?: boolean }) {
  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const imgWidth = A4_WIDTH_MM;
  const imgHeight = (canvas.height * imgWidth) / canvas.width;
  const imgData = canvas.toDataURL('image/png');

  // Place the capture at full A4 width; if it is taller than one page, add
  // further pages by shifting the same image up by one page height each time.
  let heightLeft = imgHeight;
  let position = 0;
  pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
  if (options?.watermarked) addWatermark(pdf);
  heightLeft -= A4_HEIGHT_MM;

  while (heightLeft > PAGE_OVERFLOW_TOLERANCE_MM) {
    position -= A4_HEIGHT_MM;
    pdf.addPage();
    pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
    if (options?.watermarked) addWatermark(pdf);
    heightLeft -= A4_HEIGHT_MM;
  }

  return pdf;
}

function pdfBytes(pdf: jsPDF) {
  return new Uint8Array(pdf.output('arraybuffer'));
}

/**
 * Render the CV preview off-screen, capture it, and trigger an immediate
 * download of a ZIP containing matching A4 PDFs. Used by both the dashboard
 * overflow menu and the CV preview screen so the output is identical from
 * either entry point.
 */
export async function downloadCvPdf(cv: Cv): Promise<void> {
  // Off-screen host so the capture is unaffected by page scroll/layout. It still
  // lives in the document, so the global `styles.css` rules for `.doc` apply.
  const host = document.createElement('div');
  host.style.position = 'fixed';
  host.style.left = '-10000px';
  host.style.top = '0';
  host.style.width = `${DOC_WIDTH_PX}px`;
  host.style.background = '#ffffff';
  document.body.appendChild(host);

  const root = createRoot(host);

  try {
    await new Promise<void>((resolve) => {
      root.render(createElement(CvDocument, { title: cv.title, content: cv.content }));
      // Two frames lets React commit and the browser lay the document out.
      requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
    });

    const docNode = (host.querySelector('.doc') as HTMLElement) ?? host;
    await waitForAssets(docNode);

    const canvas = await html2canvas(docNode, {
      scale: 2, // sharper text/lines than the default 1x
      backgroundColor: '#ffffff', // include the paper background
      useCORS: true,
      logging: false
    });

    const baseFilename = sanitizeFilename(cv.title);
    const regularFilename = `${baseFilename}.pdf`;
    const watermarkedFilename = `${baseFilename}-${WATERMARK_FILE_SUFFIX}.pdf`;
    const zip = createZipBlob([
      { name: regularFilename, data: pdfBytes(createPdfFromCanvas(canvas)) },
      { name: watermarkedFilename, data: pdfBytes(createPdfFromCanvas(canvas, { watermarked: true })) }
    ]);
    downloadBlob(zip, `${baseFilename}.zip`);
  } finally {
    root.unmount();
    host.remove();
  }
}
