import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import {
  DailyCheckInRow,
  DailyCheckOutRow,
  DailyIncomeRow,
  DailySheetOrientation,
  DailySheetSizeMode,
  HotelSettings,
} from '../types/registration';

export type DailyDateFormat = 'dmy' | 'en_short' | 'blank';

export const DAILY_SHEET_DEFAULT_LOGO = '/assets/aistudio/image_02bd42b4.png';

interface PrintableDailySheetProps {
  settings: HotelSettings;
  selectedDate: string;
  dateFormat: DailyDateFormat;
  orientation: DailySheetOrientation;
  sizeMode: DailySheetSizeMode;
  useHotelLogo: boolean;
  minRows: number;
  checkIns: DailyCheckInRow[];
  checkOuts: DailyCheckOutRow[];
  showIncomeTable: boolean;
  incomeRows: DailyIncomeRow[];
  checkInNameFontSize?: number;
  cardRef?: React.Ref<HTMLElement>;
}

function formatHeaderDate(isoDate: string, format: DailyDateFormat): string {
  if (format === 'blank' || !isoDate) return '';
  const parsed = new Date(`${isoDate}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  if (format === 'dmy') {
    const d = String(parsed.getDate()).padStart(2, '0');
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const y = parsed.getFullYear();
    return `${d}/${m}/${y}`;
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const PrintableDailySheet: React.FC<PrintableDailySheetProps> = ({
  settings,
  selectedDate,
  dateFormat,
  orientation,
  sizeMode,
  useHotelLogo,
  minRows,
  checkIns,
  checkOuts,
  showIncomeTable,
  incomeRows,
  checkInNameFontSize = 11.5,
  cardRef,
}) => {
  const isLandscape = orientation === 'landscape';
  const showBottomIncomeTable = !isLandscape && showIncomeTable;
  const isHalfPage = !isLandscape && sizeMode === 'half_a4' && !showBottomIncomeTable;
  const sheetRef = useRef<HTMLElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const [fitScale, setFitScale] = useState<number>(1);
  const [availableHeightPx, setAvailableHeightPx] = useState<number>(0);

  const setMergedSheetRef = useCallback(
    (node: HTMLElement | null) => {
      sheetRef.current = node;
      if (typeof cardRef === 'function') {
        cardRef(node);
      } else if (cardRef && 'current' in cardRef) {
        (cardRef as React.MutableRefObject<HTMLElement | null>).current = node;
      }
    },
    [cardRef]
  );

  const totalTopRows = Math.max(minRows, checkIns.length, checkOuts.length);
  const totalIncomeRows = Math.max(minRows, incomeRows.length);

  const recalculateFit = useCallback(() => {
    const sheetEl = sheetRef.current;
    const contentEl = contentRef.current;
    if (!sheetEl || !contentEl) return;

    const sheetStyle = window.getComputedStyle(sheetEl);
    const padY =
      (parseFloat(sheetStyle.paddingTop) || 0) +
      (parseFloat(sheetStyle.paddingBottom) || 0);
    const availH = sheetEl.clientHeight - padY;
    if (availH <= 0) return;

    const targetH = Math.max(availH - 2, availH * 0.994);

    const prevWidth = contentEl.style.width;
    const prevHeight = contentEl.style.height;
    const prevMinHeight = contentEl.style.minHeight;
    const prevTransform = contentEl.style.transform;
    const prevTransformOrigin = contentEl.style.transformOrigin;

    contentEl.style.width = '100%';
    contentEl.style.height = 'auto';
    contentEl.style.minHeight = 'auto';
    contentEl.style.transform = 'none';

    const naturalH = contentEl.scrollHeight;
    let nextScale = 1;

    if (naturalH > targetH && naturalH > 0) {
      let candidate = Math.max(0.55, Math.min(1, targetH / naturalH));
      contentEl.style.width = `${(100 / candidate).toFixed(4)}%`;
      const widenedH = contentEl.scrollHeight;
      if (widenedH > 0) {
        const refined = Math.max(0.55, Math.min(1, targetH / widenedH));
        contentEl.style.width = `${(100 / refined).toFixed(4)}%`;
        const verifiedH = contentEl.scrollHeight;
        if (verifiedH * refined <= targetH) {
          candidate = refined;
        } else {
          candidate = Math.max(0.55, Math.min(1, targetH / verifiedH));
        }
      }
      nextScale = Number(candidate.toFixed(4));
    }

    contentEl.style.width = prevWidth;
    contentEl.style.height = prevHeight;
    contentEl.style.minHeight = prevMinHeight;
    contentEl.style.transform = prevTransform;
    contentEl.style.transformOrigin = prevTransformOrigin;

    setAvailableHeightPx((prev) => (Math.abs(prev - availH) > 0.5 ? availH : prev));
    setFitScale((prev) => (Math.abs(prev - nextScale) > 0.002 ? nextScale : prev));
  }, []);

  useLayoutEffect(() => {
    recalculateFit();
  }, [
    recalculateFit,
    settings.logoDataUrl,
    settings.hotelName,
    orientation,
    sizeMode,
    useHotelLogo,
    totalTopRows,
    totalIncomeRows,
    showBottomIncomeTable,
    checkIns,
    checkOuts,
    incomeRows,
    selectedDate,
    dateFormat,
    checkInNameFontSize,
  ]);

  useEffect(() => {
    let active = true;
    const fontsReady = document.fonts?.ready;
    if (fontsReady) {
      fontsReady.then(() => {
        if (active) recalculateFit();
      });
    }
    const handleResize = () => {
      if (active) recalculateFit();
    };
    window.addEventListener('resize', handleResize);
    return () => {
      active = false;
      window.removeEventListener('resize', handleResize);
    };
  }, [recalculateFit]);

  const dateText = formatHeaderDate(selectedDate, dateFormat);
  const activeLogoSrc = useHotelLogo
    ? settings.logoDataUrl || DAILY_SHEET_DEFAULT_LOGO
    : DAILY_SHEET_DEFAULT_LOGO;

  // Deterministic row height calculation so Table 1 & Table 2 are identical in height
  // and top/bottom margins match (~7mm) without stretching thead or uneven rows
  const effectivePairedRowCount = Math.max(totalTopRows, totalIncomeRows, 1);
  const effectiveTopRows = showBottomIncomeTable ? effectivePairedRowCount : totalTopRows;
  const effectiveIncomeRows = showBottomIncomeTable ? effectivePairedRowCount : totalIncomeRows;

  const pairedBodyBudget =
    availableHeightPx > 0
      ? Math.floor((availableHeightPx - 17) / 2) - 93
      : 433;
  const pairedRowHeightPx = Number(
    Math.max(
      20,
      Math.min(44, (pairedBodyBudget - 2) / effectivePairedRowCount)
    ).toFixed(2)
  );

  const topRowHeightPx = isLandscape
    ? totalTopRows <= 12
      ? 38
      : totalTopRows <= 15
      ? 31
      : 26
    : showBottomIncomeTable
    ? pairedRowHeightPx
    : isHalfPage
    ? Math.max(22, Math.min(40, Math.floor(415 / Math.max(totalTopRows, 1))))
    : Math.max(32, Math.min(72, Math.floor(860 / Math.max(totalTopRows, 1))));

  const incomeRowHeightPx = showBottomIncomeTable
    ? pairedRowHeightPx
    : Math.max(22, Math.min(40, Math.floor(415 / Math.max(totalIncomeRows, 1))));

  return (
    <article
      ref={setMergedSheetRef}
      data-orientation={orientation}
      className={`a4-sheet ${
        isLandscape ? 'a4-sheet-landscape' : ''
      } mx-auto border border-slate-300 shadow-md ${
        isLandscape ? 'px-[9mm] py-[8mm]' : 'px-[7.5mm] py-[7mm]'
      }`}
    >
      <div
        ref={contentRef}
        className="flex flex-col"
        style={{
          width: fitScale < 1 ? `${(100 / fitScale).toFixed(4)}%` : '100%',
          minHeight:
            !isHalfPage && !showBottomIncomeTable && availableHeightPx > 0
              ? `${Math.floor(availableHeightPx / fitScale)}px`
              : undefined,
          transform: fitScale < 1 ? `scale(${fitScale})` : undefined,
          transformOrigin: fitScale < 1 ? 'top left' : undefined,
        }}
      >
        {/* TOP HALF: Check-In / Check-Out Table */}
        <div>
          <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-950 text-slate-950">
          <colgroup>
            {/* Left 50%: Check-In (Room | Booking ID | Name | Payment) */}
            <col style={{ width: '6%' }} />
            <col style={{ width: '12.5%' }} />
            <col style={{ width: '21%' }} />
            <col style={{ width: '10.5%' }} />
            {/* Right 50%: Check-Out (Room | Booking ID | Payment | Remarks) */}
            <col style={{ width: '6%' }} />
            <col style={{ width: '12.5%' }} />
            <col style={{ width: '15.5%' }} />
            <col style={{ width: '16%' }} />
          </colgroup>

          <thead>
            {/* Top Header Row: Logo on Left 50%, Date on Right 50% */}
            <tr className="h-[46px] border-b border-slate-950">
              <th
                colSpan={4}
                className="border-r border-slate-950 px-2.5 py-1 text-left align-middle font-normal"
              >
                <div className="flex items-center min-h-[36px]">
                  {activeLogoSrc ? (
                    <img
                      src={activeLogoSrc}
                      alt={settings.hotelName}
                      className={`object-contain object-left ${
                        useHotelLogo
                          ? 'max-h-[38px] max-w-[200px]'
                          : 'w-full max-w-[330px] max-h-[36px]'
                      }`}
                      onLoad={recalculateFit}
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <span className="font-serif-display text-lg font-bold tracking-wide text-slate-950">
                      {settings.hotelName}
                    </span>
                  )}
                </div>
              </th>
              <th
                colSpan={4}
                className="px-2.5 py-1 text-left align-middle"
              >
                <div
                  className={`flex items-center gap-2 font-bold tracking-tight text-slate-950 ${
                    isLandscape ? 'text-[14px]' : 'text-[12.5px]'
                  }`}
                >
                  <span>Date:</span>
                  {dateText && (
                    <span className="font-mono-tabular font-semibold">
                      {dateText}
                    </span>
                  )}
                </div>
              </th>
            </tr>

            {/* Group Header Row: Check-In | Check-Out */}
            <tr className="h-[23px] border-b border-slate-950 bg-white">
              <th
                colSpan={4}
                className={`border-r border-slate-950 py-0.5 text-center font-bold tracking-tight text-slate-950 ${
                  isLandscape ? 'text-[14px]' : 'text-[12.5px]'
                }`}
              >
                Check-In
              </th>
              <th
                colSpan={4}
                className={`py-0.5 text-center font-bold tracking-tight text-slate-950 ${
                  isLandscape ? 'text-[14px]' : 'text-[12.5px]'
                }`}
              >
                Check-Out
              </th>
            </tr>

            {/* Column Sub-Header Row */}
            <tr
              className={`h-[22px] border-b border-slate-950 bg-white font-bold text-slate-950 ${
                isLandscape ? 'text-[12.5px]' : 'text-[11px]'
              }`}
            >
              <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                Room
              </th>
              <th className="border-r border-slate-950 px-1 py-0.5 text-center whitespace-nowrap">
                Booking ID
              </th>
              <th className="border-r border-slate-950 px-1.5 py-0.5 text-center">
                Name
              </th>
              <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                Payment
              </th>
              <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                Room
              </th>
              <th className="border-r border-slate-950 px-1 py-0.5 text-center whitespace-nowrap">
                Booking ID
              </th>
              <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                Payment
              </th>
              <th className="px-1 py-0.5 text-center">
                Remarks
              </th>
            </tr>
          </thead>

          <tbody>
            {Array.from({ length: effectiveTopRows }).map((_, idx) => {
              const ci = checkIns[idx];
              const co = checkOuts[idx];
              return (
                <tr
                  key={idx}
                  className={`border-b border-slate-950 last:border-b-0 text-slate-950 ${
                    isLandscape ? 'text-[12px]' : 'text-[10.5px]'
                  }`}
                  style={{ height: `${topRowHeightPx}px` }}
                >
                  {/* Check-In Cells */}
                  <td className="border-r border-slate-950 px-1 py-0.5 text-center font-mono-tabular font-medium align-middle">
                    {ci?.room || ''}
                  </td>
                  <td className="border-r border-slate-950 px-1 pt-0.5 pb-[3px] text-center font-mono-tabular font-medium whitespace-nowrap align-bottom">
                    {ci?.bookingId || ''}
                  </td>
                  <td
                    className="border-r border-slate-950 px-1.5 pt-0.5 pb-[3px] text-left font-medium leading-tight break-words align-bottom"
                    style={{
                      fontSize: `${
                        ci?.nameFontSize ??
                        (isLandscape ? checkInNameFontSize + 1.5 : checkInNameFontSize)
                      }px`,
                    }}
                  >
                    {ci?.name || ''}
                  </td>
                  <td className="border-r border-slate-950 px-1 py-0.5 text-center font-mono-tabular align-middle">
                    {ci?.payment || ''}
                  </td>

                  {/* Check-Out Cells */}
                  <td className="border-r border-slate-950 px-1 py-0.5 text-center font-mono-tabular font-medium align-middle">
                    {co?.room || ''}
                  </td>
                  <td className="border-r border-slate-950 px-1 pt-0.5 pb-[3px] text-center font-mono-tabular font-medium whitespace-nowrap align-bottom">
                    {co?.bookingId || ''}
                  </td>
                  <td className="border-r border-slate-950 px-1 py-0.5 text-center align-middle">
                    {co?.payment || ''}
                  </td>
                  <td className="px-1 py-0.5 text-left align-middle">
                    {co?.remarks || ''}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        </div>

        {/* BOTTOM HALF: Guest Inhouse & Walk-in Income Table */}
        {showBottomIncomeTable && (
          <div className="mt-[4.5mm]">
            <table className="w-full table-fixed border-collapse border-[1.5px] border-slate-950 text-slate-950">
              <colgroup>
                {/* Left ~65%: Room + Booking ID + List */}
                <col style={{ width: '6.5%' }} />
                <col style={{ width: '11.5%' }} />
                <col style={{ width: '46.5%' }} />
                {/* Right ~35.5%: Amount + Payment + Remarks */}
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '10.5%' }} />
              </colgroup>

              <thead>
                {/* Banner Row: Logo spanning Room+Booking ID+List (colSpan=3), Date spanning Amount+Payment+Remarks (colSpan=3) */}
                <tr className="h-[46px] border-b border-slate-950">
                  <th
                    colSpan={3}
                    className="border-r border-slate-950 px-2.5 py-1 text-left align-middle font-normal"
                  >
                    <div className="flex items-center min-h-[36px]">
                      {activeLogoSrc ? (
                        <img
                          src={activeLogoSrc}
                          alt={settings.hotelName}
                          className={`object-contain object-left ${
                            useHotelLogo
                              ? 'max-h-[38px] max-w-[200px]'
                              : 'w-full max-w-[330px] max-h-[36px]'
                          }`}
                          onLoad={recalculateFit}
                          referrerPolicy="no-referrer"
                        />
                      ) : (
                        <span className="font-serif-display text-lg font-bold tracking-wide text-slate-950">
                          {settings.hotelName}
                        </span>
                      )}
                    </div>
                  </th>
                  <th
                    colSpan={3}
                    className="px-2.5 py-1 text-left align-middle"
                  >
                    <div className="flex items-center gap-2 text-[12.5px] font-bold tracking-tight text-slate-950">
                      <span>Date:</span>
                      {dateText && (
                        <span className="font-mono-tabular font-semibold">
                          {dateText}
                        </span>
                      )}
                    </div>
                  </th>
                </tr>

                {/* Title Row */}
                <tr className="h-[23px] border-b border-slate-950 bg-white">
                  <th
                    colSpan={6}
                    className="py-0.5 text-center text-[12.5px] font-bold tracking-tight text-slate-950"
                  >
                    รายรับ Guest inhouse and walk-in
                  </th>
                </tr>

                {/* Column Sub-Headers */}
                <tr className="h-[22px] border-b border-slate-950 bg-white text-[11px] font-bold text-slate-950">
                  <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                    Room
                  </th>
                  <th className="border-r border-slate-950 px-1 py-0.5 text-center whitespace-nowrap">
                    Booking ID
                  </th>
                  <th className="border-r border-slate-950 px-2 py-0.5 text-center">
                    List
                  </th>
                  <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                    Amount
                  </th>
                  <th className="border-r border-slate-950 px-1 py-0.5 text-center">
                    Payment
                  </th>
                  <th className="px-1 py-0.5 text-center">
                    Remarks
                  </th>
                </tr>
              </thead>

              <tbody>
                {Array.from({ length: effectiveIncomeRows }).map((_, idx) => {
                  const inc = incomeRows[idx];
                  return (
                    <tr
                      key={idx}
                      className="border-b border-slate-950 last:border-b-0 text-[10.5px] text-slate-950"
                      style={{ height: `${incomeRowHeightPx}px` }}
                    >
                      <td className="border-r border-slate-950 px-1 py-0.5 text-center font-mono-tabular font-medium align-middle">
                        {inc?.room || ''}
                      </td>
                      <td className="border-r border-slate-950 px-1 pt-0.5 pb-[3px] text-center font-mono-tabular font-medium whitespace-nowrap align-bottom">
                        {inc?.bookingId || ''}
                      </td>
                      <td className="border-r border-slate-950 px-2 pt-0.5 pb-[3px] text-left text-[11.5px] font-medium leading-tight break-words align-bottom">
                        {inc?.list || ''}
                      </td>
                      <td className="border-r border-slate-950 px-1.5 py-0.5 text-right font-mono-tabular align-middle">
                        {inc?.amount || ''}
                      </td>
                      <td className="border-r border-slate-950 px-1 py-0.5 text-center align-middle">
                        {inc?.payment || ''}
                      </td>
                      <td className="px-1 py-0.5 text-left align-middle">
                        {inc?.remarks || ''}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </article>
  );
};
