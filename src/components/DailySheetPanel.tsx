import React, { useState } from 'react';
import {
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  FileSpreadsheet,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Trash2,
} from 'lucide-react';
import {
  DailyCheckInRow,
  DailyCheckOutRow,
  DailyIncomeRow,
  DailySheetOrientation,
  DailySheetSizeMode,
  OtaPrefixRule,
  SheetDataState,
} from '../types/registration';
import { getTodayISO } from '../lib/defaults';
import { DEFAULT_OTA_PREFIX_RULES } from '../lib/otaCodes';
import { DailyDateFormat } from './PrintableDailySheet';

interface DailySheetPanelProps {
  selectedDate: string;
  onChangeDate: (date: string) => void;
  dateFormat: DailyDateFormat;
  onChangeDateFormat: (fmt: DailyDateFormat) => void;
  orientation: DailySheetOrientation;
  onChangeOrientation: (orientation: DailySheetOrientation) => void;
  sizeMode: DailySheetSizeMode;
  onChangeSizeMode: (sizeMode: DailySheetSizeMode) => void;
  useHotelLogo: boolean;
  onChangeUseHotelLogo: (useHotelLogo: boolean) => void;
  showIncomeTable: boolean;
  onChangeShowIncomeTable: (show: boolean) => void;
  incomeRows: DailyIncomeRow[];
  onChangeIncomeRows: (rows: DailyIncomeRow[]) => void;
  minRows: number;
  onChangeMinRows: (rows: number) => void;
  checkInNameFontSize: number;
  onChangeCheckInNameFontSize: (size: number) => void;
  isSheetConnected: boolean;
  sheetData: SheetDataState | null;
  isLoadingSheet: boolean;
  onRefreshSheet: () => void;
  onOpenSheetsTab: () => void;
  useSamplePreview: boolean;
  onToggleSamplePreview: (val: boolean) => void;
  checkIns: DailyCheckInRow[];
  checkOuts: DailyCheckOutRow[];
  hasManualEdits: boolean;
  onChangeCheckIns: (rows: DailyCheckInRow[]) => void;
  onChangeCheckOuts: (rows: DailyCheckOutRow[]) => void;
  onResetManualEdits: () => void;
  otaRules: OtaPrefixRule[];
  onChangeOtaRules: (rules: OtaPrefixRule[]) => void;
  onPrint: () => void;
  onSaveLocal?: () => void;
  justSaved?: boolean;
}

export const DailySheetPanel: React.FC<DailySheetPanelProps> = ({
  selectedDate,
  onChangeDate,
  dateFormat,
  onChangeDateFormat,
  orientation,
  onChangeOrientation,
  sizeMode,
  onChangeSizeMode,
  useHotelLogo,
  onChangeUseHotelLogo,
  showIncomeTable,
  onChangeShowIncomeTable,
  incomeRows,
  onChangeIncomeRows,
  minRows,
  onChangeMinRows,
  checkInNameFontSize,
  onChangeCheckInNameFontSize,
  isSheetConnected,
  sheetData,
  isLoadingSheet,
  onRefreshSheet,
  onOpenSheetsTab,
  useSamplePreview,
  onToggleSamplePreview,
  checkIns,
  checkOuts,
  hasManualEdits,
  onChangeCheckIns,
  onChangeCheckOuts,
  onResetManualEdits,
  otaRules,
  onChangeOtaRules,
  onPrint,
  onSaveLocal,
  justSaved = false,
}) => {
  const [showOtaRules, setShowOtaRules] = useState(false);

  const addCheckInRow = () => {
    onChangeCheckIns([
      ...checkIns,
      {
        id: `ci-manual-${Date.now()}`,
        room: '',
        bookingId: '',
        name: '',
        payment: '',
      },
    ]);
  };

  const updateCheckInRow = (id: string, patch: Partial<DailyCheckInRow>) => {
    onChangeCheckIns(
      checkIns.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeCheckInRow = (id: string) => {
    onChangeCheckIns(checkIns.filter((row) => row.id !== id));
  };

  const addCheckOutRow = () => {
    onChangeCheckOuts([
      ...checkOuts,
      {
        id: `co-manual-${Date.now()}`,
        room: '',
        bookingId: '',
        payment: '',
        remarks: '',
      },
    ]);
  };

  const updateCheckOutRow = (id: string, patch: Partial<DailyCheckOutRow>) => {
    onChangeCheckOuts(
      checkOuts.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeCheckOutRow = (id: string) => {
    onChangeCheckOuts(checkOuts.filter((row) => row.id !== id));
  };

  const addIncomeRow = () => {
    onChangeIncomeRows([
      ...incomeRows,
      {
        id: `inc-manual-${Date.now()}`,
        room: '',
        bookingId: '',
        list: '',
        amount: '',
        payment: '',
        remarks: '',
      },
    ]);
  };

  const updateIncomeRow = (id: string, patch: Partial<DailyIncomeRow>) => {
    onChangeIncomeRows(
      incomeRows.map((row) => (row.id === id ? { ...row, ...patch } : row))
    );
  };

  const removeIncomeRow = (id: string) => {
    onChangeIncomeRows(incomeRows.filter((row) => row.id !== id));
  };

  const updateOtaRule = (id: string, patch: Partial<OtaPrefixRule>) => {
    onChangeOtaRules(
      otaRules.map((rule) => (rule.id === id ? { ...rule, ...patch } : rule))
    );
  };

  const addOtaRule = () => {
    onChangeOtaRules([
      ...otaRules,
      {
        id: `ota-${Date.now()}`,
        label: '',
        keywords: '',
        prefix: '',
      },
    ]);
  };

  const removeOtaRule = (id: string) => {
    onChangeOtaRules(otaRules.filter((rule) => rule.id !== id));
  };

  return (
    <div className="space-y-6 pb-8">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            ตาราง Check-In / Check-Out ประจำวัน
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            ดึงเฉพาะการจองสถานะปกติ (ไม่รวมรายการที่ยกเลิก / Cancel) จาก Google Sheets ตามวันที่เลือก พร้อมแปลงรหัส OTA อัตโนมัติ
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onSaveLocal && (
            <button
              type="button"
              onClick={onSaveLocal}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                justSaved
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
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
            onClick={onPrint}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <Printer className="h-3.5 w-3.5" />
            พิมพ์ตาราง A4
          </button>
        </div>
      </div>

      {/* Section 1: Date & Data Source */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-semibold text-slate-900">
          01. วันที่และแหล่งข้อมูล (Google Sheets / ตัวอย่าง)
        </h3>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-700">
              เลือกวันที่ของตาราง
            </span>
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => onChangeDate(getTodayISO(0))}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  selectedDate === getTodayISO(0)
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                วันนี้
              </button>
              <button
                type="button"
                onClick={() => onChangeDate(getTodayISO(1))}
                className={`rounded border px-2.5 py-1 text-[11px] font-medium whitespace-nowrap ${
                  selectedDate === getTodayISO(1)
                    ? 'border-slate-900 bg-slate-900 text-white'
                    : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                }`}
              >
                พรุ่งนี้
              </button>
            </div>
          </div>

          <div className="relative">
            <Calendar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => onChangeDate(e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-3 text-sm font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>

          {isSheetConnected && sheetData ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-950 truncate">
                    เชื่อมต่อ Google Sheet: {sheetData.spreadsheetTitle}
                  </p>
                  <p className="text-[11px] text-emerald-800">
                    แท็บ: {sheetData.selectedTab} · Check-In {checkIns.length} ห้อง · Check-Out{' '}
                    {checkOuts.length} ห้อง
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onRefreshSheet}
                  disabled={isLoadingSheet}
                  className="inline-flex items-center gap-1 rounded border border-emerald-300 bg-white px-2.5 py-1 text-[11px] font-medium text-emerald-900 hover:bg-emerald-50 disabled:opacity-50 whitespace-nowrap shrink-0"
                >
                  <RefreshCw
                    className={`h-3 w-3 ${isLoadingSheet ? 'animate-spin' : ''}`}
                  />
                  ดึงข้อมูลใหม่
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2 pt-0.5">
                <button
                  type="button"
                  onClick={() => onToggleSamplePreview(false)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    !useSamplePreview
                      ? 'bg-emerald-800 text-white'
                      : 'border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-50'
                  }`}
                >
                  ใช้ข้อมูลจาก Google Sheet
                </button>
                <button
                  type="button"
                  onClick={() => onToggleSamplePreview(true)}
                  className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                    useSamplePreview
                      ? 'bg-slate-900 text-white'
                      : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  ดูข้อมูลตัวอย่าง (Preview)
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-md border border-amber-200 bg-amber-50/80 p-3 space-y-2">
              <p className="text-xs font-semibold text-amber-950">
                กำลังแสดง &ldquo;ข้อมูลตัวอย่าง (Sample Preview)&rdquo;
              </p>
              <p className="text-[11px] leading-relaxed text-amber-900">
                ตอนนี้ยังไม่เชื่อมต่อ Google Sheets ระบบจึงแสดงตัวอย่างตามรูปแบบที่คุณกำหนด (เช่น ห้อง 1 / BK-1234 / Natthinan Nusri) เมื่อเชื่อมต่อ Sheet แล้ว ระบบจะดึงข้อมูล Check-In และ Check-Out ของวันที่เลือกมาแสดงให้อัตโนมัติ
              </p>
              <button
                type="button"
                onClick={onOpenSheetsTab}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800"
              >
                <FileSpreadsheet className="h-3.5 w-3.5" />
                ไปเชื่อมต่อ Google Sheets
              </button>
            </div>
          )}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 2: Paper Orientation & Layout */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-semibold text-slate-900">
          02. รูปแบบกระดาษ โลโก้ และขนาดตาราง
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1">
              แนวกระดาษ A4
            </span>
            <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => onChangeOrientation('portrait')}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  orientation === 'portrait'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แนวตั้ง (แนะนำ)
              </button>
              <button
                type="button"
                onClick={() => onChangeOrientation('landscape')}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  orientation === 'landscape'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แนวนอน
              </button>
            </div>
          </div>

          {orientation === 'portrait' && !showIncomeTable && (
            <div>
              <span className="block text-xs font-medium text-slate-700 mb-1">
                ความสูงตารางบน A4 แนวตั้ง
              </span>
              <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
                <button
                  type="button"
                  onClick={() => onChangeSizeMode('half_a4')}
                  className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    sizeMode === 'half_a4'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  ครึ่งหน้า (แนะนำ)
                </button>
                <button
                  type="button"
                  onClick={() => onChangeSizeMode('full_a4')}
                  className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    sizeMode === 'full_a4'
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  เต็มหน้า
                </button>
              </div>
            </div>
          )}

          {orientation === 'portrait' && (
            <div className="sm:col-span-2">
              <label className="inline-flex w-full items-center gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-800 cursor-pointer">
                <input
                  type="checkbox"
                  checked={showIncomeTable}
                  onChange={(e) => onChangeShowIncomeTable(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                />
                <span>
                  แสดงตารางครึ่งล่าง: <strong>รายรับ Guest inhouse and walk-in</strong>
                </span>
              </label>
            </div>
          )}

          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1">
              โลโก้หัวตาราง
            </span>
            <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
              <button
                type="button"
                onClick={() => onChangeUseHotelLogo(false)}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  !useHotelLogo
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                โลโก้แนวนอน
              </button>
              <button
                type="button"
                onClick={() => onChangeUseHotelLogo(true)}
                className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                  useHotelLogo
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                โลโก้หลักโรงแรม
              </button>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              รูปแบบวันที่ตรงหัวตาราง (Date:)
            </label>
            <select
              value={dateFormat}
              onChange={(e) => onChangeDateFormat(e.target.value as DailyDateFormat)}
              className="w-full rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="dmy">วัน/เดือน/ปี (15/12/2026)</option>
              <option value="en_short">สากล (15 Dec 2026)</option>
              <option value="blank">เว้นว่างไว้ (เขียนด้วยมือ)</option>
            </select>
          </div>

          <div className="sm:col-span-2">
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <span>จำนวนบรรทัดขั้นต่ำในตาราง</span>
              <span className="font-mono-tabular text-slate-600">{minRows} แถว</span>
            </div>
            <input
              type="range"
              min={8}
              max={18}
              step={1}
              value={minRows}
              onChange={(e) => onChangeMinRows(Number(e.target.value))}
              className="w-full accent-slate-900"
            />
          </div>

          <div className="sm:col-span-2 rounded-md border border-slate-200 bg-slate-50 p-3 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-medium text-slate-800">
                ขนาดตัวอักษรชื่อลูกค้า (Check-In Name)
              </span>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() =>
                    onChangeCheckInNameFontSize(
                      Math.max(7.5, Number((checkInNameFontSize - 0.5).toFixed(1)))
                    )
                  }
                  className="h-6 w-6 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                  aria-label="ลดขนาดตัวอักษรชื่อลูกค้า"
                >
                  −
                </button>
                <span className="min-w-[48px] text-center text-xs font-mono-tabular font-semibold text-slate-900">
                  {checkInNameFontSize} px
                </span>
                <button
                  type="button"
                  onClick={() =>
                    onChangeCheckInNameFontSize(
                      Math.min(15, Number((checkInNameFontSize + 0.5).toFixed(1)))
                    )
                  }
                  className="h-6 w-6 rounded border border-slate-300 bg-white text-xs font-bold text-slate-700 hover:bg-slate-100"
                  aria-label="เพิ่มขนาดตัวอักษรชื่อลูกค้า"
                >
                  +
                </button>
                {checkInNameFontSize !== 11.5 && (
                  <button
                    type="button"
                    onClick={() => onChangeCheckInNameFontSize(11.5)}
                    className="ml-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100"
                  >
                    ค่าเริ่มต้น
                  </button>
                )}
              </div>
            </div>
            <input
              type="range"
              min={7.5}
              max={15}
              step={0.5}
              value={checkInNameFontSize}
              onChange={(e) => onChangeCheckInNameFontSize(Number(e.target.value))}
              className="w-full accent-slate-900"
            />
            <p className="text-[11px] text-slate-500">
              ลดขนาดลงได้เมื่อชื่อลูกค้ายาวมาก (หรือปรับแยกเฉพาะรายชื่อได้ที่รายการด้านล่าง)
            </p>
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 3: Editable Check-In / Check-Out Lists */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              03. ข้อมูล Check-In &amp; Check-Out ที่จะพิมพ์
            </h3>
            <p className="text-xs text-slate-500">
              ช่อง Payment และ Remarks จะถูกเว้นว่างไว้โดยอัตโนมัติ (หรือแก้ไข/เพิ่มแถวชั่วคราวได้)
            </p>
          </div>
          {hasManualEdits && (
            <button
              type="button"
              onClick={onResetManualEdits}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
            >
              <RotateCcw className="h-3 w-3" />
              รีเซ็ตกลับตามต้นฉบับ
            </button>
          )}
        </div>

        {/* Check-In List */}
        <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-semibold text-slate-900">
                ฝั่งซ้าย: Check-In ({checkIns.length} รายการ)
              </span>
              <p className="text-[11px] text-slate-500">
                ปรับขนาดตัวอักษรเฉพาะรายชื่อที่ยาวมากได้จากช่องขนาดขวาสุด
              </p>
            </div>
            <button
              type="button"
              onClick={addCheckInRow}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3 w-3" />
              เพิ่มแถว
            </button>
          </div>

          <div className="space-y-2">
            {checkIns.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[54px_86px_1fr_62px_auto] gap-1.5 items-center"
              >
                <input
                  type="text"
                  value={row.room}
                  onChange={(e) => updateCheckInRow(row.id, { room: e.target.value })}
                  placeholder="Room"
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={row.bookingId}
                  onChange={(e) =>
                    updateCheckInRow(row.id, { bookingId: e.target.value })
                  }
                  placeholder="BK-1234"
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={row.name}
                  onChange={(e) => updateCheckInRow(row.id, { name: e.target.value })}
                  placeholder="Guest Name"
                  className="min-w-0 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <select
                  value={row.nameFontSize ?? ''}
                  onChange={(e) =>
                    updateCheckInRow(row.id, {
                      nameFontSize: e.target.value ? Number(e.target.value) : undefined,
                    })
                  }
                  title="ปรับขนาดตัวอักษรเฉพาะชื่อนี้ (px)"
                  className="rounded border border-slate-300 bg-slate-50 px-1 py-1 text-[11px] font-mono-tabular text-slate-700 focus:border-slate-900 focus:outline-none"
                >
                  <option value="">หลัก</option>
                  {[7.5, 8, 8.5, 9, 9.5, 10, 10.5, 11, 11.5, 12, 13, 14].map(
                    (sz) => (
                      <option key={sz} value={sz}>
                        {sz}px
                      </option>
                    )
                  )}
                </select>
                <button
                  type="button"
                  onClick={() => removeCheckInRow(row.id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="ลบแถว Check-In"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {checkIns.length === 0 && (
              <p className="py-2 text-center text-[11px] text-slate-400">
                ไม่มีรายการ Check-In ในวันที่เลือก
              </p>
            )}
          </div>
        </div>

        {/* Check-Out List */}
        <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-slate-900">
              ฝั่งขวา: Check-Out ({checkOuts.length} รายการ)
            </span>
            <button
              type="button"
              onClick={addCheckOutRow}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3 w-3" />
              เพิ่มแถว
            </button>
          </div>

          <div className="space-y-2">
            {checkOuts.map((row) => (
              <div
                key={row.id}
                className="grid grid-cols-[72px_1fr_auto] gap-1.5 items-center"
              >
                <input
                  type="text"
                  value={row.room}
                  onChange={(e) => updateCheckOutRow(row.id, { room: e.target.value })}
                  placeholder="Room"
                  className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={row.bookingId}
                  onChange={(e) =>
                    updateCheckOutRow(row.id, { bookingId: e.target.value })
                  }
                  placeholder="Booking ID (เช่น BK-1234)"
                  className="min-w-0 rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => removeCheckOutRow(row.id)}
                  className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                  aria-label="ลบแถว Check-Out"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
            {checkOuts.length === 0 && (
              <p className="py-2 text-center text-[11px] text-slate-400">
                ไม่มีรายการ Check-Out ในวันที่เลือก
              </p>
            )}
          </div>
        </div>
        {/* Inhouse & Walk-in Income List (Bottom Half) */}
        {orientation === 'portrait' && showIncomeTable && (
          <div className="rounded-md border border-slate-200 bg-white p-3 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <div>
                <span className="text-xs font-semibold text-slate-900">
                  ครึ่งล่าง: รายรับ Guest inhouse and walk-in ({incomeRows.length} รายการ)
                </span>
                <p className="text-[11px] text-slate-500">
                  เว้นว่างไว้เพื่อพิมพ์เป็นตารางเขียนมือ หรือกดเพิ่มรายการล่วงหน้าได้
                </p>
              </div>
              <button
                type="button"
                onClick={addIncomeRow}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
              >
                <Plus className="h-3 w-3" />
                เพิ่มรายการ
              </button>
            </div>

            {incomeRows.length > 0 && (
              <div className="space-y-2">
                {incomeRows.map((row) => (
                  <div
                    key={row.id}
                    className="grid grid-cols-[54px_86px_1fr_72px_auto] gap-1.5 items-center"
                  >
                    <input
                      type="text"
                      value={row.room}
                      onChange={(e) => updateIncomeRow(row.id, { room: e.target.value })}
                      placeholder="Room"
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.bookingId}
                      onChange={(e) =>
                        updateIncomeRow(row.id, { bookingId: e.target.value })
                      }
                      placeholder="BK-1234"
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.list}
                      onChange={(e) => updateIncomeRow(row.id, { list: e.target.value })}
                      placeholder="List"
                      className="min-w-0 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={row.amount}
                      onChange={(e) => updateIncomeRow(row.id, { amount: e.target.value })}
                      placeholder="Amount"
                      className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular text-slate-900 focus:border-slate-900 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => removeIncomeRow(row.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label="ลบรายการรายรับ"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      <hr className="border-slate-200" />

      {/* Section 4: OTA Prefix Mapping */}
      <section className="rounded-lg border border-slate-200 bg-white">
        <button
          type="button"
          onClick={() => setShowOtaRules((prev) => !prev)}
          className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-50"
        >
          <span>
            04. ตัวย่อ OTA หน้า Booking ID ({otaRules.length} ช่องทาง)
          </span>
          {showOtaRules ? (
            <ChevronUp className="h-4 w-4 text-slate-400" />
          ) : (
            <ChevronDown className="h-4 w-4 text-slate-400" />
          )}
        </button>

        {showOtaRules && (
          <div className="border-t border-slate-200 p-3.5 space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <p className="text-[11px] text-slate-500">
                ระบบจะนำตัวย่อ + เลข 4 ตัวท้ายของหมายเลขจองมาแสดง เช่น BK-1234
              </p>
              <button
                type="button"
                onClick={() => onChangeOtaRules(DEFAULT_OTA_PREFIX_RULES)}
                className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-50 whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-3 w-3" />
                ค่าเริ่มต้น
              </button>
            </div>

            <div className="space-y-2">
              {otaRules.map((rule) => (
                <div
                  key={rule.id}
                  className="grid grid-cols-[1fr_1.2fr_76px_auto] gap-1.5 items-center"
                >
                  <input
                    type="text"
                    value={rule.label}
                    onChange={(e) => updateOtaRule(rule.id, { label: e.target.value })}
                    placeholder="ชื่อ OTA"
                    className="min-w-0 rounded border border-slate-300 px-2 py-1 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={rule.keywords}
                    onChange={(e) =>
                      updateOtaRule(rule.id, { keywords: e.target.value })
                    }
                    placeholder="คำค้นหาในชีต"
                    className="min-w-0 rounded border border-slate-300 px-2 py-1 text-xs text-slate-600 focus:border-slate-900 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={rule.prefix}
                    onChange={(e) => updateOtaRule(rule.id, { prefix: e.target.value })}
                    placeholder="BK-"
                    className="rounded border border-slate-300 px-2 py-1 text-xs font-mono-tabular font-semibold text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => removeOtaRule(rule.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="ลบ OTA"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
            </div>

            <button
              type="button"
              onClick={addOtaRule}
              className="inline-flex items-center gap-1 rounded border border-slate-300 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100"
            >
              <Plus className="h-3 w-3" />
              เพิ่ม OTA ใหม่
            </button>
          </div>
        )}
      </section>
    </div>
  );
};
