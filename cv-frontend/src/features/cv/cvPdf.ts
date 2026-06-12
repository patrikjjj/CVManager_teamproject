import { createElement } from 'react';
import { createRoot } from 'react-dom/client';
import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import { Cv } from './cvApi';
import { CvDocument } from './CvDocument';
import type { CvAccent } from './cvTheme';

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
const SECOND_DOWNLOAD_DELAY_MS = 300;

function sanitizeFilename(name: string) {
  const cleaned = name
    .replace(/[\\/:*?"<>|]/g, ' ') // characters not allowed in file systems
    .replace(/\s+/g, ' ')
    .trim();
  return cleaned || 'cv';
}

function wait(ms: number) {
  return new Promise<void>((resolve) => window.setTimeout(resolve, ms));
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

/**
 * Render the CV preview off-screen, capture it, and trigger an immediate
 * download of matching A4 PDFs. Used by both the dashboard overflow menu and
 * the CV preview screen so the output is identical from either entry point.
 */
export async function downloadCvPdf(cv: Cv, accent: CvAccent = 'blue'): Promise<void> {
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
      root.render(createElement(CvDocument, { title: cv.title, content: cv.content, accent }));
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
    createPdfFromCanvas(canvas).save(`${baseFilename}.pdf`);
    await wait(SECOND_DOWNLOAD_DELAY_MS);
    createPdfFromCanvas(canvas, { watermarked: true }).save(`${baseFilename}-${WATERMARK_FILE_SUFFIX}.pdf`);
  } finally {
    root.unmount();
    host.remove();
  }
}
