import React from 'react';
import { ExternalLink, FileDown, Printer, X } from 'lucide-react';

interface PrintFallbackModalProps {
  open: boolean;
  appUrl: string;
  isExportingPdf: boolean;
  onDownloadPdf: () => void;
  onClose: () => void;
}

export const PrintFallbackModal: React.FC<PrintFallbackModalProps> = ({
  open,
  appUrl,
  isExportingPdf,
  onDownloadPdf,
  onClose,
}) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 no-print"
      role="dialog"
      aria-modal="true"
      aria-labelledby="print-fallback-title"
    >
      <div className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-md border border-slate-200 bg-slate-100 text-slate-900">
              <Printer className="h-5 w-5" />
            </div>
            <div>
              <h3
                id="print-fallback-title"
                className="text-base font-semibold text-slate-900"
              >
                กรอบแสดงตัวอย่างบล็อกหน้าต่างพิมพ์
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-slate-600">
                เบราว์เซอร์ไม่อนุญาตให้สั่งพิมพ์โดยตรงจากในกรอบ Preview นี้ คุณสามารถบันทึกเป็นไฟล์ PDF ความคมชัดสูงเพื่อสั่งพิมพ์ได้ทันที หรือเปิดหน้าเว็บแอปจริงเพื่อกดพิมพ์แล้วขึ้นหน้าสั่งพิมพ์ได้เลยโดยไม่ต้องเปิดแท็บใหม่ทุกครั้ง
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
            aria-label="ปิด"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="mt-5 flex flex-col gap-2.5">
          <button
            type="button"
            onClick={() => {
              onDownloadPdf();
              onClose();
            }}
            disabled={isExportingPdf}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md bg-slate-900 px-4 py-2.5 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50 transition-colors"
          >
            <FileDown className="h-4 w-4" />
            {isExportingPdf
              ? 'กำลังสร้างไฟล์ PDF...'
              : 'บันทึกเป็นไฟล์ PDF เพื่อสั่งพิมพ์ (A4)'}
          </button>

          <a
            href={appUrl}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onClose}
            className="inline-flex w-full items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50"
          >
            <ExternalLink className="h-3.5 w-3.5" />
            เปิดหน้าแอปจริงนอกกรอบ Preview (กดพิมพ์ขึ้นทันที)
          </a>
        </div>
      </div>
    </div>
  );
};
