import React, { useMemo, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Ban,
  Calendar,
  Check,
  ChevronDown,
  ChevronUp,
  ExternalLink,
  FilePlus2,
  Link2,
  LogOut,
  Pencil,
  Printer,
  RefreshCw,
  Save,
  Search,
  SlidersHorizontal,
  UploadCloud,
  UserCheck,
  X,
} from 'lucide-react';
import {
  MappedFieldKey,
  SheetColumnMapping,
  SheetDataState,
} from '../types/registration';
import { isSheetRowCancelled, normalizeSheetDate } from '../lib/googleSheets';
import { getTodayISO } from '../lib/defaults';

interface GoogleSheetsPanelProps {
  user: User | null;
  hasToken: boolean;
  isAuthenticating: boolean;
  onSignIn: () => void;
  onSignOut: () => void;
  sheetData: SheetDataState | null;
  isLoadingSheet: boolean;
  sheetError: string | null;
  mapping: SheetColumnMapping;
  onChangeMapping: (mapping: SheetColumnMapping) => void;
  onConnectSpreadsheet: (urlOrId: string) => void;
  onCreateSpreadsheet: () => void;
  onSelectTab: (tabName: string) => void;
  onRefreshSheet: () => void;
  onDisconnectSheet: () => void;
  onSelectGuestRow: (rowIndexZeroBased: number) => void;
  onEditGuestRow?: (rowIndexZeroBased: number) => void;
  onRequestSaveCurrentGuest: () => void;
  selectedRowNumber?: number;
  selectedBatchIndices: number[];
  onChangeBatchIndices: (indices: number[]) => void;
  onBatchPrint: (indices: number[]) => void;
  onRequestCancelRow?: (rowIndexZeroBased: number) => void;
  onRequestRestoreRow?: (rowIndexZeroBased: number) => void;
  onSaveLocal?: () => void;
  justSaved?: boolean;
}

const MAPPING_LABELS: Array<{ key: MappedFieldKey; label: string }> = [
  { key: 'guestName', label: 'ชื่อลูกค้า (Guest Name)' },
  { key: 'phone', label: 'เบอร์ติดต่อ (Phone)' },
  { key: 'email', label: 'อีเมล (Email)' },
  { key: 'checkInDate', label: 'วันที่เช็คอิน (Check-in)' },
  { key: 'checkOutDate', label: 'วันที่เช็คเอาท์ (Check-out)' },
  { key: 'roomNumber', label: 'หมายเลขห้องพัก (Room No.)' },
  { key: 'adults', label: 'จำนวนผู้ใหญ่ (Adults)' },
  { key: 'children', label: 'จำนวนเด็ก (Children)' },
  { key: 'roomRate', label: 'ค่าห้องพัก (Room Rate)' },
  { key: 'currency', label: 'สกุลเงิน (Currency)' },
  { key: 'otaChannel', label: 'ชื่อ OTA (Channel)' },
  { key: 'bookingRef', label: 'รหัสการจอง (Booking Ref)' },
  { key: 'paymentStatus', label: 'สถานะการชำระเงิน' },
  { key: 'bookingStatus', label: 'สถานะการจอง (Cancel)' },
  { key: 'idOrPassport', label: 'บัตรประชาชน / พาสปอร์ต' },
  { key: 'roomType', label: 'ประเภทห้องพัก' },
  { key: 'registrationNo', label: 'เลขที่ใบลงทะเบียน' },
  { key: 'specialRequests', label: 'หมายเหตุ' },
];

export const GoogleSheetsPanel: React.FC<GoogleSheetsPanelProps> = ({
  user,
  hasToken,
  isAuthenticating,
  onSignIn,
  onSignOut,
  sheetData,
  isLoadingSheet,
  sheetError,
  mapping,
  onChangeMapping,
  onConnectSpreadsheet,
  onCreateSpreadsheet,
  onSelectTab,
  onRefreshSheet,
  onDisconnectSheet,
  onSelectGuestRow,
  onEditGuestRow,
  onRequestSaveCurrentGuest,
  selectedRowNumber,
  selectedBatchIndices,
  onChangeBatchIndices,
  onBatchPrint,
  onRequestCancelRow,
  onRequestRestoreRow,
  onSaveLocal,
  justSaved = false,
}) => {
  const [urlInput, setUrlInput] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [checkInFilter, setCheckInFilter] = useState('');
  const [showMapping, setShowMapping] = useState(false);

  const getCell = (row: string[], field: MappedFieldKey): string => {
    if (!sheetData) return '';
    const header = mapping[field];
    if (!header) return '';
    const idx = sheetData.headers.indexOf(header);
    if (idx === -1) return '';
    return String(row[idx] ?? '').trim();
  };

  const filteredRows = useMemo(() => {
    if (!sheetData) return [];
    const q = searchQuery.trim().toLowerCase();
    return sheetData.rows
      .map((row, idx) => ({ row, idx, sheetRowNumber: idx + 2 }))
      .filter(({ row }) => {
        if (checkInFilter) {
          const rawDate = getCell(row, 'checkInDate');
          const normalized = normalizeSheetDate(rawDate);
          if (normalized !== checkInFilter) {
            return false;
          }
        }
        if (!q) return true;
        return row.some((cell) => String(cell ?? '').toLowerCase().includes(q));
      });
  }, [sheetData, searchQuery, checkInFilter, mapping]);

  const activeFilteredRows = useMemo(() => {
    if (!sheetData) return [];
    return filteredRows.filter(
      ({ row }) => !isSheetRowCancelled(row, sheetData.headers, mapping)
    );
  }, [filteredRows, sheetData, mapping]);

  const filteredIndexSet = useMemo(
    () => new Set(activeFilteredRows.map((item) => item.idx)),
    [activeFilteredRows]
  );

  const allFilteredSelected =
    activeFilteredRows.length > 0 &&
    activeFilteredRows.every((item) => selectedBatchIndices.includes(item.idx));

  const toggleRowCheckbox = (idx: number) => {
    if (selectedBatchIndices.includes(idx)) {
      onChangeBatchIndices(selectedBatchIndices.filter((i) => i !== idx));
    } else {
      onChangeBatchIndices([...selectedBatchIndices, idx].sort((a, b) => a - b));
    }
  };

  const handleToggleSelectAllFiltered = () => {
    if (allFilteredSelected) {
      onChangeBatchIndices(
        selectedBatchIndices.filter((idx) => !filteredIndexSet.has(idx))
      );
    } else {
      const merged = new Set([
        ...selectedBatchIndices,
        ...activeFilteredRows.map((item) => item.idx),
      ]);
      onChangeBatchIndices(Array.from(merged).sort((a, b) => a - b));
    }
  };

  if (!hasToken) {
    return (
      <div className="space-y-6 pb-8">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 pb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              เชื่อมต่อ Google Sheets
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-500">
              ลงชื่อเข้าใช้ด้วยบัญชี Google เพื่อดึงรายชื่อผู้เข้าพักจากสเปรดชีตมาพิมพ์ใบลงทะเบียน หรือบันทึกข้อมูลลูกค้าใหม่ลง Google Sheets โดยตรง
            </p>
          </div>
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
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50 p-6 text-center space-y-4">
          <div className="mx-auto max-w-sm space-y-1.5">
            <h3 className="text-sm font-semibold text-slate-900">
              {user
                ? 'กรุณายืนยันสิทธิ์เข้าถึง Google Sheets อีกครั้ง'
                : 'เข้าสู่ระบบด้วย Google Account'}
            </h3>
            <p className="text-xs leading-relaxed text-slate-600">
              {user
                ? `บัญชี ${user.email || ''} เชื่อมต่ออยู่แล้ว กรุณากดปุ่มด้านล่างเพื่อรับสิทธิ์อ่าน/เขียนสเปรดชีตในเซสชันนี้`
                : 'ระบบจะขอสิทธิ์เข้าถึงเฉพาะ Google Sheets ของคุณเท่านั้น เพื่ออ่านและบันทึกข้อมูลผู้เข้าพัก'}
            </p>
          </div>

          <div className="flex justify-center">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isAuthenticating}
              className="gsi-material-button"
            >
              <div className="gsi-material-button-state"></div>
              <div className="gsi-material-button-content-wrapper">
                <div className="gsi-material-button-icon">
                  <svg
                    version="1.1"
                    xmlns="http://www.w3.org/2000/svg"
                    viewBox="0 0 48 48"
                    style={{ display: 'block' }}
                  >
                    <path
                      fill="#EA4335"
                      d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                    ></path>
                    <path
                      fill="#4285F4"
                      d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                    ></path>
                    <path
                      fill="#FBBC05"
                      d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                    ></path>
                    <path
                      fill="#34A853"
                      d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                    ></path>
                    <path fill="none" d="M0 0h48v48H0z"></path>
                  </svg>
                </div>
                <span className="gsi-material-button-contents">
                  {isAuthenticating ? 'กำลังเข้าสู่ระบบ...' : 'Sign in with Google'}
                </span>
              </div>
            </button>
          </div>

          {sheetError && (
            <p className="rounded-md border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {sheetError}
            </p>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5 pb-8">
      {/* Connected Google Account Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="min-w-0">
          <div className="flex items-center gap-1.5 text-sm font-semibold text-slate-900">
            <UserCheck className="h-4 w-4 text-emerald-700 shrink-0" />
            <span className="truncate">{user?.displayName || 'Google Account'}</span>
          </div>
          <p className="text-xs text-slate-500 truncate">{user?.email || ''}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {onSaveLocal && (
            <button
              type="button"
              onClick={onSaveLocal}
              className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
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
            onClick={onSignOut}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <LogOut className="h-3.5 w-3.5" />
            ออกจากระบบ
          </button>
        </div>
      </div>

      {sheetError && (
        <div className="rounded-md border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 flex items-center justify-between gap-2">
          <span>{sheetError}</span>
          <button
            type="button"
            onClick={onSignIn}
            className="shrink-0 font-semibold underline hover:text-rose-950"
          >
            ยืนยันสิทธิ์ใหม่
          </button>
        </div>
      )}

      {/* Connect or Create Sheet */}
      {!sheetData ? (
        <div className="space-y-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              สร้างไฟล์ Google Sheet ใหม่สำหรับโรงแรม
            </h3>
            <p className="text-xs text-slate-500 leading-relaxed">
              ระบบจะสร้างสเปรดชีตใหม่ใน Google Drive ของคุณพร้อมหัวตารางข้อมูลลูกค้าครบทุกช่อง (ชื่อ, เช็คอิน-เช็คเอาท์, ห้อง, OTA, ค่าห้อง)
            </p>
            <button
              type="button"
              onClick={onCreateSpreadsheet}
              disabled={isLoadingSheet}
              className="inline-flex items-center gap-2 rounded-md bg-slate-900 px-4 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-50 whitespace-nowrap"
            >
              <FilePlus2 className="h-4 w-4" />
              {isLoadingSheet ? 'กำลังสร้างสเปรดชีต...' : 'สร้าง Google Sheet ใหม่'}
            </button>
          </div>

          <div className="rounded-lg border border-slate-200 bg-white p-4 space-y-3">
            <h3 className="text-sm font-semibold text-slate-900">
              หรือเชื่อมต่อสเปรดชีตที่มีอยู่แล้ว
            </h3>
            <p className="text-xs text-slate-500">
              วางลิงก์ (URL) หรือ Spreadsheet ID ของไฟล์ Google Sheets ที่มีรายการจองลูกค้า
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (urlInput.trim()) onConnectSpreadsheet(urlInput.trim());
              }}
              className="flex flex-col gap-2 sm:flex-row"
            >
              <input
                type="text"
                value={urlInput}
                onChange={(e) => setUrlInput(e.target.value)}
                placeholder="https://docs.google.com/spreadsheets/d/..."
                className="min-w-0 flex-1 rounded-md border border-slate-300 px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
              />
              <button
                type="submit"
                disabled={isLoadingSheet || !urlInput.trim()}
                className="inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-900 hover:bg-slate-50 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <Link2 className="h-3.5 w-3.5" />
                {isLoadingSheet ? 'กำลังโหลด...' : 'เชื่อมต่อ'}
              </button>
            </form>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {/* Active Spreadsheet Header */}
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5 space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="min-w-0">
                <p className="text-xs text-slate-500">สเปรดชีตที่เชื่อมต่อ</p>
                <a
                  href={sheetData.spreadsheetUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-semibold text-slate-900 hover:underline max-w-full"
                >
                  <span className="truncate">{sheetData.spreadsheetTitle}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0 text-slate-500" />
                </a>
              </div>
              <button
                type="button"
                onClick={onDisconnectSheet}
                className="text-xs font-medium text-slate-500 hover:text-slate-800 whitespace-nowrap"
              >
                เปลี่ยนไฟล์
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={sheetData.selectedTab}
                onChange={(e) => onSelectTab(e.target.value)}
                aria-label="เลือกแท็บชีต"
                className="min-w-[140px] flex-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
              >
                {sheetData.tabs.map((tab) => (
                  <option key={tab.sheetId} value={tab.title}>
                    แท็บ: {tab.title}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={onRefreshSheet}
                disabled={isLoadingSheet}
                className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
              >
                <RefreshCw
                  className={`h-3.5 w-3.5 ${isLoadingSheet ? 'animate-spin' : ''}`}
                />
                รีเฟรช
              </button>

              <button
                type="button"
                onClick={onRequestSaveCurrentGuest}
                className="inline-flex items-center gap-1.5 rounded-md bg-emerald-700 px-3 py-1.5 text-xs font-medium text-white hover:bg-emerald-800 whitespace-nowrap"
              >
                <UploadCloud className="h-3.5 w-3.5" />
                {selectedRowNumber ? `อัปเดตแถว ${selectedRowNumber}` : 'เพิ่มแขกปัจจุบันลงชีต'}
              </button>
            </div>
          </div>

          {/* Column Mapping Accordion */}
          <div className="rounded-lg border border-slate-200 bg-white">
            <button
              type="button"
              onClick={() => setShowMapping((prev) => !prev)}
              className="flex w-full items-center justify-between px-3.5 py-2.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
            >
              <span className="inline-flex items-center gap-1.5">
                <SlidersHorizontal className="h-3.5 w-3.5 text-slate-500" />
                ตั้งค่าจับคู่คอลัมน์ ({Object.values(mapping).filter(Boolean).length} ช่อง)
              </span>
              {showMapping ? (
                <ChevronUp className="h-4 w-4 text-slate-400" />
              ) : (
                <ChevronDown className="h-4 w-4 text-slate-400" />
              )}
            </button>

            {showMapping && (
              <div className="border-t border-slate-200 p-3.5 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {MAPPING_LABELS.map(({ key, label }) => (
                  <div key={key}>
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      {label}
                    </label>
                    <select
                      value={mapping[key]}
                      onChange={(e) =>
                        onChangeMapping({ ...mapping, [key]: e.target.value })
                      }
                      className="w-full rounded border border-slate-300 bg-white px-2 py-1 text-xs text-slate-800 focus:border-slate-900 focus:outline-none"
                    >
                      <option value="">— ไม่ได้จับคู่ —</option>
                      {sheetData.headers.map((h) => (
                        <option key={h} value={h}>
                          {h}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Search & Filter by Check-in Date */}
          <div className="space-y-2.5">
            <div className="flex flex-col gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-800">
                  ค้นหาและกรองตามวันที่เช็คอิน
                </span>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setCheckInFilter(getTodayISO(0))}
                    className={`rounded border px-2 py-0.5 text-[11px] font-medium transition-colors whitespace-nowrap ${
                      checkInFilter === getTodayISO(0)
                        ? 'border-slate-900 bg-slate-900 text-white'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    เช็คอินวันนี้
                  </button>
                  {checkInFilter && (
                    <button
                      type="button"
                      onClick={() => setCheckInFilter('')}
                      className="inline-flex items-center gap-0.5 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                    >
                      <X className="h-3 w-3" />
                      ทั้งหมด
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div className="relative">
                  <Calendar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="date"
                    value={checkInFilter}
                    onChange={(e) => setCheckInFilter(e.target.value)}
                    aria-label="กรองตามวันที่เช็คอิน"
                    className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-900 font-mono-tabular focus:border-slate-900 focus:outline-none"
                  />
                </div>

                <div className="relative">
                  <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="ค้นหาเลขการจอง / ชื่อ / ห้อง / OTA"
                    className="w-full rounded-md border border-slate-300 bg-white py-1.5 pl-8 pr-2.5 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Batch Select & Print Controls */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex items-center gap-2.5">
                <label className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={allFilteredSelected}
                    onChange={handleToggleSelectAllFiltered}
                    disabled={filteredRows.length === 0}
                    className="h-4 w-4 rounded border-slate-300 accent-slate-900"
                  />
                  <span>เลือกทั้งหมด ({filteredRows.length})</span>
                </label>
                {selectedBatchIndices.length > 0 && (
                  <button
                    type="button"
                    onClick={() => onChangeBatchIndices([])}
                    className="text-[11px] font-medium text-slate-500 hover:text-slate-900 underline"
                  >
                    ล้างที่เลือก
                  </button>
                )}
              </div>

              {selectedBatchIndices.length > 0 && (
                <button
                  type="button"
                  onClick={() => onBatchPrint(selectedBatchIndices)}
                  className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  พิมพ์ที่เลือก ({selectedBatchIndices.length} รายการ)
                </button>
              )}
            </div>

            {isLoadingSheet ? (
              <div className="space-y-2">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-11 animate-pulse rounded-md border border-slate-200 bg-slate-100"
                  />
                ))}
              </div>
            ) : filteredRows.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center space-y-2">
                <p className="text-xs font-medium text-slate-700">
                  {sheetData.rows.length === 0
                    ? 'ยังไม่มีข้อมูลผู้เข้าพักในแท็บนี้'
                    : 'ไม่พบรายการที่ตรงกับวันที่เช็คอินหรือคำค้นหา'}
                </p>
                {sheetData.rows.length === 0 && (
                  <p className="text-[11px] text-slate-500">
                    กรอกข้อมูลลูกค้าที่แท็บ &ldquo;ข้อมูลผู้เข้าพัก&rdquo; แล้วกด &ldquo;บันทึกลง Sheet&rdquo; เพื่อเริ่มต้น
                  </p>
                )}
              </div>
            ) : (
              <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
                <div className="border-b border-slate-100 bg-slate-50/70 px-3 py-1.5 text-[11px] text-slate-500">
                  คลิกที่ชื่อลูกค้าหรือปุ่ม <strong>แก้ไขข้อมูล</strong> เพื่อเปิดหน้าแก้ไขรายละเอียดได้ทันที
                </div>
                <div className="divide-y divide-slate-200 max-h-[340px] overflow-y-auto">
                  {filteredRows.map(({ row, idx, sheetRowNumber }) => {
                    const name =
                      getCell(row, 'guestName') || row[0] || `แถวที่ ${sheetRowNumber}`;
                    const room = getCell(row, 'roomNumber');
                    const bookingRef = getCell(row, 'bookingRef');
                    const checkIn = getCell(row, 'checkInDate');
                    const checkOut = getCell(row, 'checkOutDate');
                    const ota = getCell(row, 'otaChannel');
                    const rate = getCell(row, 'roomRate');
                    const isCancelled = isSheetRowCancelled(
                      row,
                      sheetData.headers,
                      mapping
                    );
                    const isSelected = selectedRowNumber === sheetRowNumber;
                    const isChecked = !isCancelled && selectedBatchIndices.includes(idx);
                    const openBookingEditor = () => {
                      if (onEditGuestRow) {
                        onEditGuestRow(idx);
                      } else {
                        onSelectGuestRow(idx);
                      }
                    };

                    return (
                      <div
                        key={sheetRowNumber}
                        className={`flex items-center justify-between gap-2.5 px-3 py-2.5 text-xs transition-colors ${
                          isCancelled
                            ? 'bg-rose-50/70'
                            : isChecked || isSelected
                            ? 'bg-slate-100/80'
                            : 'hover:bg-slate-50'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={isChecked}
                          disabled={isCancelled}
                          onChange={() => {
                            if (!isCancelled) toggleRowCheckbox(idx);
                          }}
                          title={
                            isCancelled
                              ? 'การจองนี้ถูกยกเลิกแล้ว ไม่สามารถพิมพ์ Registration Card'
                              : `เลือก ${name}`
                          }
                          aria-label={`เลือก ${name}`}
                          className="h-4 w-4 shrink-0 rounded border-slate-300 accent-slate-900 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                        />

                        <button
                          type="button"
                          onClick={openBookingEditor}
                          title="คลิกเพื่อเปิดหน้าแก้ไขข้อมูลผู้เข้าพัก"
                          className="min-w-0 flex-1 text-left cursor-pointer group"
                        >
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="font-semibold text-slate-900 truncate group-hover:underline">
                              {name}
                            </span>
                            {isCancelled && (
                              <span className="rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-bold text-rose-600 shrink-0">
                                Cancel
                              </span>
                            )}
                            {room && (
                              <span className="font-mono-tabular text-[11px] text-slate-600 shrink-0">
                                · ห้อง {room}
                              </span>
                            )}
                          </div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-slate-500 font-mono-tabular">
                            {bookingRef && (
                              <span className="font-semibold text-slate-700">
                                #{bookingRef}
                              </span>
                            )}
                            {(checkIn || checkOut) && (
                              <span>
                                {checkIn || '—'} → {checkOut || '—'}
                              </span>
                            )}
                            {ota && <span>· {ota}</span>}
                            {rate && <span>· {rate}</span>}
                          </div>
                        </button>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {isCancelled ? (
                            onRequestRestoreRow && (
                              <button
                                type="button"
                                onClick={() => onRequestRestoreRow(idx)}
                                className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-2 py-1.5 text-[11px] font-semibold text-white hover:bg-rose-700 whitespace-nowrap"
                                title="กดเพื่อกู้คืนสถานะการจอง"
                              >
                                <Ban className="h-3 w-3" />
                                ยกเลิกแล้ว
                              </button>
                            )
                          ) : (
                            onRequestCancelRow && (
                              <button
                                type="button"
                                onClick={() => onRequestCancelRow(idx)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-300 bg-rose-50 px-2 py-1.5 text-[11px] font-semibold text-rose-600 hover:bg-rose-600 hover:text-white transition-colors whitespace-nowrap"
                                title="ระบุการจองนี้ว่ายกเลิก (บันทึกตัวสีแดงใน Google Sheet)"
                              >
                                <Ban className="h-3 w-3" />
                                ยกเลิก
                              </button>
                            )
                          )}

                          <button
                            type="button"
                            onClick={openBookingEditor}
                            className={`inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium whitespace-nowrap ${
                              isSelected
                                ? 'bg-slate-900 text-white'
                                : 'border border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                            }`}
                          >
                            <Pencil className="h-3 w-3" />
                            {isCancelled
                              ? 'ดู / แก้ไข'
                              : isSelected
                              ? 'กำลังแก้ไข'
                              : 'แก้ไขข้อมูล'}
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
