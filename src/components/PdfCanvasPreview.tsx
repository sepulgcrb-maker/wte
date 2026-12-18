import { useEffect, useRef, useState } from 'react';
import * as pdfjsLib from 'pdfjs-dist';
import type { PDFDocumentProxy, RenderTask } from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';
import { AlertCircle, FileText, Loader2, ZoomIn, ZoomOut } from 'lucide-react';

pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

interface PdfCanvasPreviewProps {
  blobUrl: string;
  title: string;
  zoom?: number;
}

interface PdfPageCanvasProps {
  pdfDoc: PDFDocumentProxy;
  pageNumber: number;
  targetWidth: number;
}

function PdfPageCanvas({ pdfDoc, pageNumber, targetWidth }: PdfPageCanvasProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [isVisible, setIsVisible] = useState(pageNumber <= 3);
  const [renderedSize, setRenderedSize] = useState<{ w: number; h: number }>({
    w: targetWidth,
    h: Math.round(targetWidth * 1.414),
  });
  const [pageError, setPageError] = useState(false);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setIsVisible(true);
        }
      },
      { rootMargin: '500px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!isVisible) return;
    let cancelled = false;
    let renderTask: RenderTask | null = null;

    (async () => {
      try {
        const page = await pdfDoc.getPage(pageNumber);
        if (cancelled) return;

        const baseViewport = page.getViewport({ scale: 1 });
        const scale = Math.max(0.25, targetWidth / Math.max(1, baseViewport.width));
        const viewport = page.getViewport({ scale });
        const dpr = Math.min(typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1, 2);

        const displayW = Math.round(viewport.width);
        const displayH = Math.round(viewport.height);
        setRenderedSize({ w: displayW, h: displayH });

        const canvas = canvasRef.current;
        if (!canvas || cancelled) return;

        canvas.width = Math.max(1, Math.floor(viewport.width * dpr));
        canvas.height = Math.max(1, Math.floor(viewport.height * dpr));
        canvas.style.width = `${displayW}px`;
        canvas.style.height = `${displayH}px`;

        const renderViewport = dpr !== 1 ? page.getViewport({ scale: scale * dpr }) : viewport;
        renderTask = page.render({
          canvas,
          viewport: renderViewport,
        });
        await renderTask.promise;
        if (!cancelled) {
          setPageError(false);
        }
      } catch (err) {
        if (!cancelled && (err as { name?: string })?.name !== 'RenderingCancelledException') {
          setPageError(true);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (renderTask) {
        try {
          renderTask.cancel();
        } catch {
          // ignore cancellation errors
        }
      }
    };
  }, [pdfDoc, pageNumber, targetWidth, isVisible]);

  return (
    <div ref={wrapperRef} className="flex flex-col items-center gap-1.5">
      <div
        className="relative bg-white rounded-lg shadow-md border border-slate-300 overflow-hidden"
        style={{
          width: `${renderedSize.w}px`,
          minHeight: `${renderedSize.h}px`,
        }}
      >
        {pageError ? (
          <div className="p-6 text-center text-xs text-red-600">
            Gagal merender halaman {pageNumber}.
          </div>
        ) : (
          <canvas ref={canvasRef} className="block" />
        )}
      </div>
      <span className="font-mono text-[11px] text-slate-600 tabular-nums">
        Halaman {pageNumber} / {pdfDoc.numPages}
      </span>
    </div>
  );
}

export function PdfCanvasPreview({ blobUrl, title, zoom }: PdfCanvasPreviewProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [internalZoom, setInternalZoom] = useState(1);
  const activeZoom = zoom ?? internalZoom;

  const [pdfDoc, setPdfDoc] = useState<PDFDocumentProxy | null>(null);
  const [loading, setLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [containerWidth, setContainerWidth] = useState(760);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const updateWidth = () => {
      const next = Math.max(260, Math.min(820, el.clientWidth - 40));
      setContainerWidth(next);
    };
    updateWidth();

    const observer = new ResizeObserver(updateWidth);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    let cancelled = false;
    let loadingTask: ReturnType<typeof pdfjsLib.getDocument> | null = null;
    setLoading(true);
    setErrorMsg(null);
    setPdfDoc(null);

    (async () => {
      try {
        const res = await fetch(blobUrl);
        if (!res.ok) {
          throw new Error('Gagal membaca data PDF untuk pratinjau.');
        }
        const buf = await res.arrayBuffer();
        if (cancelled) return;

        loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buf) });
        const loadedDoc = await loadingTask.promise;
        if (cancelled) {
          await loadingTask.destroy().catch(() => {});
          return;
        }
        setPdfDoc(loadedDoc);
      } catch (err) {
        if (!cancelled) {
          setErrorMsg(
            err instanceof Error ? err.message : 'Gagal memuat dokumen PDF di pratinjau.'
          );
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    })();

    return () => {
      cancelled = true;
      if (loadingTask) {
        loadingTask.destroy().catch(() => {});
      }
    };
  }, [blobUrl]);

  const pageTargetWidth = Math.round(containerWidth * activeZoom);

  return (
    <div className="relative w-full h-full flex flex-col overflow-hidden">
      {zoom === undefined && pdfDoc && (
        <div className="px-4 py-2 bg-slate-100 border-b border-slate-300 flex items-center justify-between text-xs text-slate-700 shrink-0">
          <span className="inline-flex items-center gap-1.5 font-semibold truncate">
            <FileText className="h-3.5 w-3.5 text-navy-900 shrink-0" />
            <span className="truncate">{title}</span>
            <span className="font-mono text-slate-500 shrink-0">({pdfDoc.numPages} hlm)</span>
          </span>
          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setInternalZoom((z) => Math.max(0.5, Number((z - 0.25).toFixed(2))))}
              className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
              aria-label="Perkecil PDF"
            >
              <ZoomOut className="h-3.5 w-3.5" />
            </button>
            <span className="font-mono tabular-nums px-1.5">{Math.round(activeZoom * 100)}%</span>
            <button
              type="button"
              onClick={() => setInternalZoom((z) => Math.min(2.25, Number((z + 0.25).toFixed(2))))}
              className="p-1 rounded border border-slate-300 bg-white hover:bg-slate-50 cursor-pointer"
              aria-label="Perbesar PDF"
            >
              <ZoomIn className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      <div
        ref={containerRef}
        className="flex-1 w-full overflow-auto cashflow-scrollbar p-4 sm:p-6"
      >
        {loading ? (
          <div className="h-full flex flex-col items-center justify-center gap-3 text-slate-600 text-xs">
            <Loader2 className="h-7 w-7 animate-spin text-navy-900" />
            <span>Memuat halaman dokumen PDF...</span>
          </div>
        ) : errorMsg || !pdfDoc ? (
          <div className="h-full flex items-center justify-center p-6">
            <div className="max-w-md w-full bg-white border border-slate-300 rounded-xl p-6 text-center space-y-3">
              <AlertCircle className="h-8 w-8 text-amber-600 mx-auto" />
              <p className="font-display font-bold text-sm text-navy-900">
                Gagal Menampilkan Pratinjau PDF
              </p>
              <p className="text-xs text-slate-600">
                {errorMsg || 'Dokumen PDF tidak dapat diproses pada pratinjau langsung.'}
              </p>
              <a
                href={blobUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-navy-900 text-white text-xs font-semibold hover:bg-navy-800"
              >
                Buka PDF di Tab Baru
              </a>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-5 min-w-max mx-auto">
            {Array.from({ length: pdfDoc.numPages }, (_, i) => i + 1).map((pageNumber) => (
              <PdfPageCanvas
                key={`${blobUrl}-${pageNumber}`}
                pdfDoc={pdfDoc}
                pageNumber={pageNumber}
                targetWidth={pageTargetWidth}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
