import React from 'react';
import {
  Ban,
  Check,
  PenTool,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  UploadCloud,
} from 'lucide-react';
import {
  DocumentMode,
  GuestRegistration,
  InvoiceLineItem,
  LanguageMode,
} from '../types/registration';
import {
  calculateNights,
  OTA_PRESETS,
  PAYMENT_STATUS_PRESETS,
  ROOM_TYPE_PRESETS,
} from '../lib/defaults';
import { isBookingCancelledStatus } from '../lib/googleSheets';

interface GuestEditorPanelProps {
  guest: GuestRegistration;
  documentMode?: DocumentMode;
  languageMode?: LanguageMode;
  savedDefaultNonRefundableText?: string;
  onResetNonRefundableDefault?: () => void;
  onChange: (updated: GuestRegistration) => void;
  onResetGuest: () => void;
  onSaveLocal?: () => void;
  justSaved?: boolean;
  onOpenSignaturePad: () => void;
  isSheetConnected: boolean;
  onRequestSaveToSheet: () => void;
  onRequestCancelCurrentGuest?: () => void;
  onRequestRestoreCurrentGuest?: () => void;
  onOpenHotelSection?: (sectionId: string) => void;
}

export const GuestEditorPanel: React.FC<GuestEditorPanelProps> = ({
  guest,
  documentMode = 'registration',
  languageMode = 'bilingual',
  savedDefaultNonRefundableText,
  onResetNonRefundableDefault,
  onChange,
  onResetGuest,
  onSaveLocal,
  justSaved = false,
  onOpenSignaturePad,
  isSheetConnected,
  onRequestSaveToSheet,
  onRequestCancelCurrentGuest,
  onRequestRestoreCurrentGuest,
  onOpenHotelSection,
}) => {
  const isConfirmation = documentMode === 'confirmation';
  const isInvoice = documentMode === 'invoice';
  const isCancelled = isBookingCancelledStatus(guest.bookingStatus);
  const nights = calculateNights(guest.checkInDate, guest.checkOutDate);

  const defaultNonRefundableText =
    languageMode === 'th'
      ? 'การจองและชำระเงินนี้ไม่สามารถขอคืนเงินได้ (Payment Non-Refundable)'
      : languageMode === 'en'
      ? 'Payment Non-Refundable (No refunds after check-in complete)'
      : 'การจองไม่คืนเงิน / Payment Non-Refundable (No refunds after check-in complete)';

  const effectiveDefaultNonRefundableText =
    savedDefaultNonRefundableText !== undefined
      ? savedDefaultNonRefundableText
      : defaultNonRefundableText;

  const updateField = <K extends keyof GuestRegistration>(
    field: K,
    value: GuestRegistration[K]
  ) => {
    onChange({ ...guest, [field]: value });
  };

  const invoiceItems = guest.invoiceItems || [];

  const addInvoiceItem = () => {
    const newItem: InvoiceLineItem = {
      id: `inv-item-${Date.now()}`,
      description: '',
      quantity: 1,
      unitPrice: '',
    };
    updateField('invoiceItems', [...invoiceItems, newItem]);
  };

  const updateInvoiceItem = (id: string, patch: Partial<InvoiceLineItem>) => {
    updateField(
      'invoiceItems',
      invoiceItems.map((item) => (item.id === id ? { ...item, ...patch } : item))
    );
  };

  const removeInvoiceItem = (id: string) => {
    updateField(
      'invoiceItems',
      invoiceItems.filter((item) => item.id !== id)
    );
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Top Action Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {isInvoice
              ? 'ใบแจ้งหนี้ / เรียกเก็บเงิน (Room Invoice)'
              : isConfirmation
              ? 'แบบยืนยันการจอง (Reservation Confirmation)'
              : 'ข้อมูลผู้เข้าพักและการจอง'}
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            {guest.rowNumber
              ? `กำลังแก้ไขข้อมูลจาก Google Sheets แถวที่ ${guest.rowNumber}`
              : isInvoice
              ? 'กรอกข้อมูลผู้เข้าพัก ค่าห้องพัก รายการเพิ่มเติม และมัดจำ เพื่อออก Invoice เรียกเก็บเงิน'
              : isConfirmation
              ? 'กรอกรายละเอียดการจองสำหรับส่งให้ลูกค้า Walk-in หรือจองตรง (ไม่มีช่องพาสปอร์ต เลขห้อง และช่องเซ็นชื่อ)'
              : 'กรอกรายละเอียดแขกเพื่ออัปเดตเอกสารใบลงทะเบียนแบบเรียลไทม์'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onSaveLocal && (
            <button
              type="button"
              onClick={onSaveLocal}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                justSaved
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-900 bg-slate-900 text-white hover:bg-slate-800'
              }`}
            >
              {justSaved ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  บันทึกแล้ว
                </>
              ) : (
                <>
                  <Save className="h-3.5 w-3.5" />
                  บันทึก
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={onResetGuest}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            สร้างแขกใหม่
          </button>
          {isSheetConnected && (
            <button
              type="button"
              onClick={onRequestSaveToSheet}
              className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap shrink-0"
            >
              <UploadCloud className="h-3.5 w-3.5" />
              {guest.rowNumber ? 'อัปเดตลง Sheet' : 'บันทึกลง Sheet'}
            </button>
          )}
          {guest.rowNumber && !isCancelled && onRequestCancelCurrentGuest && (
            <button
              type="button"
              onClick={onRequestCancelCurrentGuest}
              className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap shrink-0"
            >
              <Ban className="h-3.5 w-3.5" />
              ยกเลิกการจอง
            </button>
          )}
        </div>
      </div>

      {isCancelled && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-300 bg-rose-50 px-3.5 py-3">
          <div className="space-y-0.5">
            <p className="text-xs font-bold text-rose-600">
              สถานะการจอง: Cancel (ยกเลิกแล้ว)
            </p>
            <p className="text-[11px] text-rose-700">
              รายการนี้ถูกยกเลิกแล้ว จึงไม่แสดงในหน้าปริ้น Registration Card (ข้อมูลยังค้นหาได้ตามปกติ)
            </p>
          </div>
          {onRequestRestoreCurrentGuest && (
            <button
              type="button"
              onClick={onRequestRestoreCurrentGuest}
              className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
            >
              <Ban className="h-3.5 w-3.5" />
              ยกเลิกแล้ว (กดเพื่อคืนสถานะ)
            </button>
          )}
        </div>
      )}

      {/* Section 1: Guest Identity & Contact */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          01. ข้อมูลส่วนตัวและการติดต่อ
        </h3>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อ-นามสกุลผู้เข้าพัก (Guest Name)
            </label>
            <input
              type="text"
              value={guest.guestName}
              onChange={(e) => updateField('guestName', e.target.value)}
              placeholder="เช่น Somchai Rakthai / Ms. Emma Watson"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เบอร์โทรศัพท์ติดต่อ (Phone)
            </label>
            <input
              type="tel"
              value={guest.phone}
              onChange={(e) => updateField('phone', e.target.value)}
              placeholder="เช่น 081-234-5678"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              อีเมล (Email Address)
            </label>
            <input
              type="email"
              value={guest.email}
              onChange={(e) => updateField('email', e.target.value)}
              placeholder="guest@example.com"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {!isConfirmation && !isInvoice && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                เลขบัตรประชาชน / พาสปอร์ต
              </label>
              <input
                type="text"
                value={guest.idOrPassport}
                onChange={(e) => updateField('idOrPassport', e.target.value)}
                placeholder="เว้นว่างเพื่อให้ลูกค้ากรอกได้"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}

          {isInvoice ? (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  เลขที่ใบแจ้งหนี้ (Invoice No.)
                </label>
                <input
                  type="text"
                  value={guest.invoiceNo ?? ''}
                  onChange={(e) => updateField('invoiceNo', e.target.value)}
                  placeholder="INV-261214-001"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  วันครบกำหนดชำระ (Due Date)
                </label>
                <input
                  type="date"
                  value={guest.invoiceDueDate ?? ''}
                  onChange={(e) => updateField('invoiceDueDate', e.target.value)}
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
                />
              </div>
            </>
          ) : (
            <div className={isConfirmation ? 'sm:col-span-2' : ''}>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                {isConfirmation
                  ? 'เลขที่เอกสารยืนยัน (Confirmation No.)'
                  : 'เลขที่ใบลงทะเบียน (Reg. No.)'}
              </label>
              <input
                type="text"
                value={guest.registrationNo}
                onChange={(e) => updateField('registrationNo', e.target.value)}
                placeholder={isConfirmation ? 'CNF-261214-001' : 'REG-261213-001'}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 2: Stay Dates, Room & Guests */}
      <section className="space-y-4">
        <div className="flex items-baseline justify-between gap-2">
          <h3 className="text-sm font-semibold text-slate-900">
            02. วันเข้าพัก ห้องพัก และจำนวนผู้เข้าพัก
          </h3>
          <span className="text-xs font-medium text-slate-600 tabular-nums">
            รวม {nights} คืน
          </span>
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              วันที่เช็คอิน (Check-in)
            </label>
            <input
              type="date"
              value={guest.checkInDate}
              onChange={(e) => updateField('checkInDate', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              วันที่เช็คเอาท์ (Check-out)
            </label>
            <input
              type="date"
              value={guest.checkOutDate}
              onChange={(e) => updateField('checkOutDate', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
            />
          </div>

          {!isConfirmation && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                หมายเลขห้องพัก (Room No.)
              </label>
              <input
                type="text"
                value={guest.roomNumber}
                onChange={(e) => updateField('roomNumber', e.target.value)}
                placeholder="เช่น 204 หรือ Villa 3"
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
            </div>
          )}

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ประเภทห้องพัก (Room Type)
            </label>
            <div className="mb-2 flex flex-wrap gap-1.5">
              {ROOM_TYPE_PRESETS.map((preset) => {
                const active = guest.roomType === preset;
                return (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => updateField('roomType', active ? '' : preset)}
                    className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                    }`}
                  >
                    {preset}
                  </button>
                );
              })}
            </div>
            <input
              type="text"
              value={guest.roomType}
              onChange={(e) => updateField('roomType', e.target.value)}
              placeholder="เลือกด้านบน หรือพิมพ์ประเภทห้องพักเพิ่มเติม (เช่น Deluxe Villa)"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              จำนวนผู้เข้าพัก: ผู้ใหญ่ (Adults)
            </label>
            <input
              type="number"
              min={1}
              max={20}
              value={guest.adults}
              onChange={(e) =>
                updateField('adults', Math.max(1, parseInt(e.target.value || '1', 10)))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              จำนวนผู้เข้าพัก: เด็ก (Children)
            </label>
            <input
              type="number"
              min={0}
              max={20}
              value={guest.children}
              onChange={(e) =>
                updateField('children', Math.max(0, parseInt(e.target.value || '0', 10)))
              }
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 3: OTA Channel & Room Rate */}
      <section className="space-y-4">
        <h3 className="text-sm font-semibold text-slate-900">
          03. ช่องทาง OTA และค่าห้องพัก
        </h3>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1.5">
            ชื่อ OTA / ช่องทางการจอง (Booking Channel)
          </label>
          <div className="mb-2 flex flex-wrap gap-1.5">
            {OTA_PRESETS.map((preset) => {
              const active = guest.otaChannel === preset;
              return (
                <button
                  key={preset}
                  type="button"
                  onClick={() => updateField('otaChannel', preset)}
                  className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'border-slate-900 bg-slate-900 text-white'
                      : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  {preset}
                </button>
              );
            })}
          </div>
          <input
            type="text"
            value={guest.otaChannel}
            onChange={(e) => updateField('otaChannel', e.target.value)}
            placeholder="ระบุชื่อ OTA หรือช่องทางจองอื่น ๆ"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              จำนวนค่าห้องพัก (Room Rate)
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={guest.roomRate}
                onChange={(e) => updateField('roomRate', e.target.value)}
                placeholder="เช่น 4,500"
                className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              <select
                value={guest.currency}
                onChange={(e) => updateField('currency', e.target.value)}
                aria-label="สกุลเงิน"
                className="rounded-md border border-slate-300 bg-white px-2.5 py-2 text-sm text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
              >
                <option value="THB">THB</option>
                <option value="USD">USD</option>
                <option value="EUR">EUR</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รูปแบบราคา (Rate Basis)
            </label>
            <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => updateField('rateType', 'total')}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  guest.rateType === 'total'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ยอดรวมทั้งหมด
              </button>
              <button
                type="button"
                onClick={() => updateField('rateType', 'per_night')}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  guest.rateType === 'per_night'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ราคาต่อคืน
              </button>
            </div>
          </div>

          <div className={isInvoice ? 'sm:col-span-2' : ''}>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หมายเลขการจอง (Booking Ref.)
            </label>
            <input
              type="text"
              value={guest.bookingRef}
              onChange={(e) => updateField('bookingRef', e.target.value)}
              placeholder="เช่น AG-98234120"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {!isInvoice && (
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                สถานะการชำระเงิน
              </label>
              <select
                value={guest.paymentStatus}
                onChange={(e) => updateField('paymentStatus', e.target.value)}
                className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {guest.paymentStatus &&
                  !PAYMENT_STATUS_PRESETS.includes(guest.paymentStatus) && (
                    <option value={guest.paymentStatus}>{guest.paymentStatus}</option>
                  )}
                {PAYMENT_STATUS_PRESETS.map((status) => (
                  <option key={status} value={status}>
                    {status}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="sm:col-span-2 space-y-2">
            <label className="inline-flex items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 cursor-pointer">
              <input
                type="checkbox"
                checked={guest.isNonRefundable}
                onChange={(e) => updateField('isNonRefundable', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              <span>
                แสดงข้อความแจ้งแขก: <strong>Payment Non-Refundable</strong> (การจองไม่สามารถขอคืนเงินได้)
              </span>
            </label>

            {guest.isNonRefundable && (
              <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label className="block text-xs font-medium text-slate-700">
                    แก้ไขข้อความ Payment Non-Refundable (แสดงใน Registration / Confirmation / Invoice)
                  </label>
                  {(guest.invoiceNonRefundableText !== undefined ||
                    savedDefaultNonRefundableText !== undefined) && (
                    <button
                      type="button"
                      onClick={() => {
                        updateField('invoiceNonRefundableText', undefined);
                        onResetNonRefundableDefault?.();
                      }}
                      className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline whitespace-nowrap"
                    >
                      คืนค่าเริ่มต้น
                    </button>
                  )}
                </div>
                <textarea
                  rows={2}
                  value={
                    guest.invoiceNonRefundableText ?? effectiveDefaultNonRefundableText
                  }
                  onChange={(e) =>
                    updateField('invoiceNonRefundableText', e.target.value)
                  }
                  placeholder="พิมพ์ข้อความหรือเงื่อนไขเพิ่มเติม..."
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>
            )}
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            คำขอพิเศษ / หมายเหตุ (Special Requests / Notes)
          </label>
          <textarea
            rows={2}
            value={guest.specialRequests}
            onChange={(e) => updateField('specialRequests', e.target.value)}
            placeholder="เช่น เตียงเสริม 1 ชุด, แพ้อาหารทะเล, Early Check-in"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </section>

      {isInvoice ? (
        <>
          <hr className="border-slate-200" />

          {/* Section 4: Extra Charges, Discount & Deposit for Invoice */}
          <section className="space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  04. รายการเพิ่มเติม ส่วนลด และยอดมัดจำ (Invoice)
                </h3>
                <p className="text-xs text-slate-500">
                  เพิ่มรายการค่าใช้จ่ายอื่น ๆ (เช่น เตียงเสริม รถรับส่ง) หรือกรอกมัดจำที่ชำระแล้ว
                </p>
              </div>
              <button
                type="button"
                onClick={addInvoiceItem}
                className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3.5 w-3.5" />
                เพิ่มรายการ
              </button>
            </div>

            {invoiceItems.length > 0 && (
              <div className="space-y-2.5">
                {invoiceItems.map((item, idx) => (
                  <div
                    key={item.id}
                    className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-2"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-600 tabular-nums">
                        รายการที่ {idx + 2}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeInvoiceItem(item.id)}
                        className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        aria-label="ลบรายการ"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <input
                      type="text"
                      value={item.description}
                      onChange={(e) =>
                        updateInvoiceItem(item.id, { description: e.target.value })
                      }
                      placeholder="ชื่อรายการ เช่น Extra Bed / Airport Transfer / Breakfast"
                      className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                          จำนวน (Qty)
                        </label>
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            updateInvoiceItem(item.id, {
                              quantity: Math.max(
                                1,
                                parseInt(e.target.value || '1', 10)
                              ),
                            })
                          }
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                          ราคาต่อหน่วย ({guest.currency})
                        </label>
                        <input
                          type="text"
                          value={item.unitPrice}
                          onChange={(e) =>
                            updateInvoiceItem(item.id, { unitPrice: e.target.value })
                          }
                          placeholder="เช่น 1,000"
                          className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}

            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ส่วนลด ({guest.currency})
                </label>
                <input
                  type="text"
                  value={guest.invoiceDiscount ?? ''}
                  onChange={(e) => updateField('invoiceDiscount', e.target.value)}
                  placeholder="0"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชำระแล้ว / เงินมัดจำ ({guest.currency})
                </label>
                <input
                  type="text"
                  value={guest.invoiceDepositPaid ?? ''}
                  onChange={(e) => updateField('invoiceDepositPaid', e.target.value)}
                  placeholder="0"
                  className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 font-mono-tabular placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          </section>
        </>
      ) : !isConfirmation ? (
        <>
          <hr className="border-slate-200" />

          {/* Section 4: Optional On-Screen Guest Signature */}
          <section className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">
                  04. ลายเซ็นลูกค้า
                </h3>
                <p className="text-xs text-slate-500">
                  เว้นว่างไว้เพื่อพิมพ์ให้ลูกค้าเซ็นด้วยปากกา หรือเซ็นบนหน้าจอก่อนพิมพ์
                </p>
              </div>
              <div className="flex items-center gap-2">
                {guest.signatureDataUrl && (
                  <button
                    type="button"
                    onClick={() => updateField('signatureDataUrl', '')}
                    className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    ล้างลายเซ็น
                  </button>
                )}
                <button
                  type="button"
                  onClick={onOpenSignaturePad}
                  className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-50 whitespace-nowrap"
                >
                  <PenTool className="h-3.5 w-3.5" />
                  {guest.signatureDataUrl ? 'แก้ไขลายเซ็น' : 'เซ็นชื่อบนหน้าจอ'}
                </button>
              </div>
            </div>

            {guest.signatureDataUrl && (
              <div className="rounded-md border border-slate-200 bg-slate-50 p-3 flex items-center justify-center">
                <img
                  src={guest.signatureDataUrl}
                  alt="Guest Signature Preview"
                  className="max-h-16 object-contain"
                  referrerPolicy="no-referrer"
                />
              </div>
            )}
          </section>
        </>
      ) : null}

      {onOpenHotelSection && (
        <div className="rounded-md border border-slate-200 bg-slate-50 px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs text-slate-600">
            {isInvoice
              ? 'ต้องการแก้ไขหัวข้อ หรือข้อความท้าย Invoice?'
              : isConfirmation
              ? 'ต้องการเพิ่ม / แก้ไขหัวข้อเงื่อนไขใน Confirmation?'
              : 'ต้องการเพิ่ม / ลบ / แก้ไข Hotel Information & Services หรือกฎ 1–10?'}
          </div>
          <div className="flex flex-wrap items-center gap-1.5">
            {!isConfirmation && !isInvoice && (
              <>
                <button
                  type="button"
                  onClick={() => onOpenHotelSection('hotel-section-custom-info')}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  แก้ไข Hotel Info &amp; Services
                </button>
                <button
                  type="button"
                  onClick={() => onOpenHotelSection('hotel-section-policies')}
                  className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                >
                  แก้ไขกฎระเบียบ
                </button>
              </>
            )}
            {isConfirmation && (
              <button
                type="button"
                onClick={() => onOpenHotelSection('hotel-section-confirmation')}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                เพิ่ม / แก้ไขหัวข้อ Confirmation
              </button>
            )}
            {isInvoice && (
              <button
                type="button"
                onClick={() => onOpenHotelSection('hotel-section-invoice')}
                className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
              >
                แก้ไขหัวข้อ / ข้อความ Invoice
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
