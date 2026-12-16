import React, { useMemo, useState } from 'react';
import {
  Ban,
  Check,
  FileSpreadsheet,
  Printer,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  X,
} from 'lucide-react';
import {
  GuestRegistration,
  MappedFieldKey,
  SheetColumnMapping,
  SheetDataState,
} from '../types/registration';
import {
  isBookingCancelledStatus,
  isSheetRowCancelled,
} from '../lib/googleSheets';
import { formatDisplayDate, getTodayISO } from '../lib/defaults';

export interface SampleBookingRecord {
  id: string;
  bookingRef: string;
  guestName: string;
  roomNumber: string;
  otaChannel: string;
  checkInDate: string;
  checkOutDate: string;
  paymentStatus: string;
  roomRate: string;
  currency: string;
  isCancelled: boolean;
}

export const INITIAL_SAMPLE_BOOKINGS: SampleBookingRecord[] = [
  {
    id: 'sample-cancel-1',
    bookingRef: '4829101234',
    guestName: 'Natthinan Nusri',
    roomNumber: '1',
    otaChannel: 'Booking.com',
    checkInDate: getTodayISO(0),
    checkOutDate: getTodayISO(2),
    paymentStatus: 'Paid Online',
    roomRate: '5,800',
    currency: 'THB',
    isCancelled: false,
  },
  {
    id: 'sample-cancel-2',
    bookingRef: '5519024821',
    guestName: 'Michael Anderson',
    roomNumber: '2',
    otaChannel: 'Agoda.com',
    checkInDate: getTodayISO(0),
    checkOutDate: getTodayISO(3),
    paymentStatus: 'AGO Paid',
    roomRate: '7,200',
    currency: 'THB',
    isCancelled: false,
  },
  {
    id: 'sample-cancel-3',
    bookingRef: '3048129052',
    guestName: 'Suthida Charoenporn',
    roomNumber: '3',
    otaChannel: 'Trip.com',
    checkInDate: getTodayISO(0),
    checkOutDate: getTodayISO(4),
    paymentStatus: 'TIP Paid',
    roomRate: '6,400',
    currency: 'THB',
    isCancelled: false,
  },
  {
    id: 'sample-cancel-4',
    bookingRef: '7734197734',
    guestName: 'Hannah Becker',
    roomNumber: '5',
    otaChannel: 'Traveloka',
    checkInDate: getTodayISO(0),
    checkOutDate: getTodayISO(5),
    paymentStatus: 'TRK-Paid',
    roomRate: '8,100',
    currency: 'THB',
    isCancelled: false,
  },
  {
    id: 'sample-cancel-5',
    bookingRef: '9941024821',
    guestName: 'Somchai Pattana',
    roomNumber: '7',
    otaChannel: 'Booking.com',
    checkInDate: getTodayISO(0),
    checkOutDate: getTodayISO(2),
    paymentStatus: 'Paid Online',
    roomRate: '4,900',
    currency: 'THB',
    isCancelled: true,
  },
];

interface CancellationManagerPanelProps {
  isSheetConnected: boolean;
  sheetData: SheetDataState | null;
  mapping: SheetColumnMapping;
  isLoadingSheet: boolean;
  onRefreshSheet: () => void;
  onOpenSheetsTab: () => void;
  useSamplePreview: boolean;
  onToggleSamplePreview: (val: boolean) => void;
  sampleBookings: SampleBookingRecord[];
  onToggleSampleCancel: (id: string, cancelled: boolean) => void;
  onInspectSampleBooking: (sample: SampleBookingRecord) => void;
  onSelectSheetGuestRow: (rowIndexZeroBased: number) => void;
  onRequestCancelSheetRow: (rowIndexZeroBased: number) => void;
  onRequestRestoreSheetRow: (rowIndexZeroBased: number) => void;
  activeGuest: GuestRegistration;
  onSaveLocal?: () => void;
  justSaved?: boolean;
}

type StatusFilter = 'all' | 'active' | 'cancelled';

export const CancellationManagerPanel: React.FC<CancellationManagerPanelProps> = ({
  isSheetConnected,
  sheetData,
  mapping,
  isLoadingSheet,
  onRefreshSheet,
  onOpenSheetsTab,
  useSamplePreview,
  onToggleSamplePreview,
  sampleBookings,
  onToggleSampleCancel,
  onInspectSampleBooking,
  onSelectSheetGuestRow,
  onRequestCancelSheetRow,
  onRequestRestoreSheetRow,
  activeGuest,
  onSaveLocal,
  justSaved = false,
}) => {
  const [bookingSearch, setBookingSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const showingSample = !isSheetConnected || useSamplePreview;

  const getCell = (row: string[], field: MappedFieldKey): string => {
    if (!sheetData) return '';
    const header = mapping[field];
    if (!header) return '';
    const idx = sheetData.headers.indexOf(header);
    if (idx === -1) return '';
    return String(row[idx] ?? '').trim();
  };

  const normalizedItems = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();

    if (showingSample) {
      return sampleBookings
        .map((s) => ({
          key: s.id,
          isSample: true as const,
          sample: s,
          rowIdx: -1,
          sheetRowNumber: undefined,
          bookingRef: s.bookingRef,
          guestName: s.guestName,
          roomNumber: s.roomNumber,
          otaChannel: s.otaChannel,
          checkInDate: s.checkInDate,
          checkOutDate: s.checkOutDate,
          paymentStatus: s.paymentStatus,
          isCancelled: s.isCancelled,
        }))
        .filter((item) => {
          if (statusFilter === 'active' && item.isCancelled) return false;
          if (statusFilter === 'cancelled' && !item.isCancelled) return false;
          if (!q) return true;
          return (
            item.bookingRef.toLowerCase().includes(q) ||
            item.guestName.toLowerCase().includes(q) ||
            item.roomNumber.toLowerCase().includes(q) ||
            item.otaChannel.toLowerCase().includes(q)
          );
        });
    }

    if (!sheetData) return [];

    return sheetData.rows
      .map((row, idx) => {
        const sheetRowNumber = idx + 2;
        const bookingRef = getCell(row, 'bookingRef');
        const guestName = getCell(row, 'guestName') || row[0] || `แถวที่ ${sheetRowNumber}`;
        const roomNumber = getCell(row, 'roomNumber');
        const otaChannel = getCell(row, 'otaChannel');
        const checkInDate = getCell(row, 'checkInDate');
        const checkOutDate = getCell(row, 'checkOutDate');
        const paymentStatus = getCell(row, 'paymentStatus');
        const isCancelled = isSheetRowCancelled(row, sheetData.headers, mapping);
        return {
          key: `sheet-cancel-${sheetRowNumber}`,
          isSample: false as const,
          sample: undefined,
          rowIdx: idx,
          sheetRowNumber,
          bookingRef,
          guestName,
          roomNumber,
          otaChannel,
          checkInDate,
          checkOutDate,
          paymentStatus,
          isCancelled,
        };
      })
      .filter((item) => {
        if (statusFilter === 'active' && item.isCancelled) return false;
        if (statusFilter === 'cancelled' && !item.isCancelled) return false;
        if (!q) return true;
        return (
          item.bookingRef.toLowerCase().includes(q) ||
          item.guestName.toLowerCase().includes(q) ||
          item.roomNumber.toLowerCase().includes(q) ||
          item.otaChannel.toLowerCase().includes(q)
        );
      });
  }, [showingSample, sampleBookings, sheetData, mapping, bookingSearch, statusFilter]);

  const cancelledTotalCount = useMemo(() => {
    if (showingSample) {
      return sampleBookings.filter((s) => s.isCancelled).length;
    }
    if (!sheetData) return 0;
    return sheetData.rows.filter((row) =>
      isSheetRowCancelled(row, sheetData.headers, mapping)
    ).length;
  }, [showingSample, sampleBookings, sheetData, mapping]);

  return (
    <div className="space-y-5 pb-8">
      {/* Header */}
      <div className="border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-base font-semibold text-slate-900">
            ค้นหาและยกเลิกการจอง (Cancel)
          </h2>
          <div className="flex items-center gap-2">
            {cancelledTotalCount > 0 && (
              <span className="rounded border border-rose-300 bg-rose-50 px-2 py-0.5 text-xs font-bold text-rose-600">
                Cancel {cancelledTotalCount} รายการ
              </span>
            )}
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
        </div>
        <p className="mt-1 text-xs leading-relaxed text-slate-500">
          ค้นหาจากหมายเลขการจองเพื่อกดยกเลิกโดยไม่ต้องลบแถวใน Google Sheets ระบบจะบันทึกคำว่า{' '}
          <strong className="text-rose-600">ยกเลิก (ตัวสีแดง)</strong> ลงใน Google Sheets และซ่อนรายการนั้นจากหน้าปริ้น Registration Card ให้อัตโนมัติ
        </p>
      </div>

      {/* Data Source / Sample Preview Toggle */}
      {isSheetConnected && sheetData ? (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50/70 p-3 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <p className="text-xs font-semibold text-emerald-950 truncate">
                เชื่อมต่อ Google Sheet: {sheetData.spreadsheetTitle}
              </p>
              <p className="text-[11px] text-emerald-800">
                แท็บ: {sheetData.selectedTab} · ทั้งหมด {sheetData.rows.length} รายการ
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
              รีเฟรช
            </button>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onToggleSamplePreview(false)}
              className={`rounded px-2.5 py-1 text-[11px] font-medium transition-colors ${
                !useSamplePreview
                  ? 'bg-emerald-800 text-white'
                  : 'border border-emerald-300 bg-white text-emerald-900 hover:bg-emerald-50'
              }`}
            >
              ใช้ข้อมูลจริงจาก Google Sheet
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
              ดูตัวอย่าง (Sample Preview)
            </button>
          </div>
        </div>
      ) : (
        <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3 space-y-2">
          <p className="text-xs font-semibold text-amber-950">
            กำลังแสดง &ldquo;ตัวอย่างการทำงาน (Sample Preview)&rdquo;
          </p>
          <p className="text-[11px] leading-relaxed text-amber-900">
            ลองค้นหาด้วยหมายเลขการจอง (เช่น <span className="font-mono-tabular font-semibold">4829101234</span> หรือ <span className="font-mono-tabular font-semibold">9941024821</span>) แล้วกดปุ่มสีแดง{' '}
            <strong>ยกเลิกการจอง</strong> หรือกดดูหน้าปริ้น Registration Card เพื่อดูพฤติกรรมจริงก่อนเชื่อมต่อ Google Sheets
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

      {/* Search by Booking ID */}
      <div className="space-y-2.5">
        <label className="block text-xs font-semibold text-slate-800">
          ค้นหาจากหมายเลขการจอง (Booking ID / Booking Ref)
        </label>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={bookingSearch}
            onChange={(e) => setBookingSearch(e.target.value)}
            placeholder="พิมพ์หมายเลขการจอง เช่น 4829101234 หรือ ชื่อลูกค้า / ห้อง..."
            className="w-full rounded-md border border-slate-300 bg-white py-2 pl-9 pr-8 text-xs font-mono-tabular text-slate-900 placeholder:font-sans placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          {bookingSearch && (
            <button
              type="button"
              onClick={() => setBookingSearch('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-slate-700"
              aria-label="ล้างคำค้นหา"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {/* Status Filter */}
        <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
          {(
            [
              { id: 'all', label: 'ทั้งหมด' },
              { id: 'active', label: 'ปกติ (ยังไม่ยกเลิก)' },
              { id: 'cancelled', label: 'ยกเลิกแล้ว (Cancel)' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusFilter(tab.id)}
              className={`flex-1 rounded py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                statusFilter === tab.id
                  ? tab.id === 'cancelled'
                    ? 'bg-rose-600 text-white shadow-xs'
                    : 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* Results List */}
      {normalizedItems.length === 0 ? (
        <div className="rounded-lg border border-dashed border-slate-300 bg-slate-50 px-4 py-8 text-center">
          <p className="text-xs font-medium text-slate-700">
            ไม่พบหมายเลขการจองหรือรายการที่ตรงกับคำค้นหา
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {normalizedItems.map((item) => {
            const isInspecting = item.isSample
              ? activeGuest.bookingRef === item.bookingRef &&
                activeGuest.guestName === item.guestName
              : activeGuest.rowNumber === item.sheetRowNumber;

            return (
              <div
                key={item.key}
                className={`rounded-lg border p-3.5 transition-colors ${
                  item.isCancelled
                    ? 'border-rose-300 bg-rose-50/60'
                    : isInspecting
                    ? 'border-slate-900 bg-slate-50'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-tabular text-xs font-bold text-slate-900">
                        {item.bookingRef ? `#${item.bookingRef}` : 'ไม่มีเลขการจอง'}
                      </span>
                      {item.otaChannel && (
                        <span className="text-[11px] font-medium text-slate-500">
                          ({item.otaChannel})
                        </span>
                      )}
                      {item.isCancelled && (
                        <span className="rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[11px] font-bold text-rose-600">
                          สถานะ: Cancel (ยกเลิก)
                        </span>
                      )}
                    </div>

                    <p className="text-sm font-semibold text-slate-900 truncate">
                      {item.guestName}
                      {item.roomNumber ? (
                        <span className="ml-2 font-mono-tabular text-xs font-medium text-slate-600">
                          · ห้อง {item.roomNumber}
                        </span>
                      ) : null}
                    </p>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-slate-600">
                      {(item.checkInDate || item.checkOutDate) && (
                        <span className="font-mono-tabular">
                          {formatDisplayDate(item.checkInDate) || item.checkInDate || '—'}{' '}
                          →{' '}
                          {formatDisplayDate(item.checkOutDate) || item.checkOutDate || '—'}
                        </span>
                      )}
                      {item.paymentStatus && !isBookingCancelledStatus(item.paymentStatus) && (
                        <span>การชำระเงิน: {item.paymentStatus}</span>
                      )}
                    </div>

                    {item.isCancelled && (
                      <p className="pt-0.5 text-[11px] font-medium text-rose-600">
                        ไม่แสดงในหน้าปริ้น Registration Card (ข้อมูลยังคงอยู่ใน Google Sheets เป็นตัวสีแดง &ldquo;ยกเลิก&rdquo;)
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Buttons */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      if (item.isSample && item.sample) {
                        onInspectSampleBooking(item.sample);
                      } else {
                        onSelectSheetGuestRow(item.rowIdx);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    {item.isCancelled ? 'ดูข้อมูล (สถานะ Cancel)' : 'ดู / พิมพ์ Registration Card'}
                  </button>

                  {item.isCancelled ? (
                    <div className="flex items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-bold text-white shadow-xs whitespace-nowrap">
                        <Ban className="h-3.5 w-3.5" />
                        Cancel (ยกเลิกแล้ว)
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          if (item.isSample && item.sample) {
                            onToggleSampleCancel(item.sample.id, false);
                          } else {
                            onRequestRestoreSheetRow(item.rowIdx);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-100 whitespace-nowrap"
                        title="คืนสถานะกลับมาเป็นปกติ"
                      >
                        <RotateCcw className="h-3 w-3" />
                        คืนสถานะ
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        if (item.isSample && item.sample) {
                          onToggleSampleCancel(item.sample.id, true);
                        } else {
                          onRequestCancelSheetRow(item.rowIdx);
                        }
                      }}
                      className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-rose-700 transition-colors whitespace-nowrap"
                    >
                      <Ban className="h-3.5 w-3.5" />
                      ยกเลิกการจอง (Cancel)
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
