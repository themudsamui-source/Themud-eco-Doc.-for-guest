import {
  DailyCheckInRow,
  DailyCheckOutRow,
  MappedFieldKey,
  OtaPrefixRule,
  SheetColumnMapping,
  SheetDataState,
} from '../types/registration';
import { isSheetRowCancelled, normalizeSheetDate } from './googleSheets';

export const DEFAULT_OTA_PREFIX_RULES: OtaPrefixRule[] = [
  {
    id: 'ota-bk',
    label: 'Booking.com',
    keywords: 'booking.com, booking',
    prefix: 'BK-',
  },
  {
    id: 'ota-tip',
    label: 'Trip.com',
    keywords: 'trip.com, trip, ctrip',
    prefix: 'TIP-',
  },
  {
    id: 'ota-trk',
    label: 'Traveloka',
    keywords: 'traveloka',
    prefix: 'TRK-',
  },
  {
    id: 'ota-hbd',
    label: 'Hotelbeds',
    keywords: 'hotelbeds, hotelbed',
    prefix: 'HBD-',
  },
  {
    id: 'ota-deb',
    label: 'Dida Travel',
    keywords: 'dida travel, didatravel, dida',
    prefix: 'DEB-',
  },
  {
    id: 'ota-exp',
    label: 'Expedia.com',
    keywords: 'expedia.com, expedia',
    prefix: 'EXP-',
  },
  {
    id: 'ota-ago',
    label: 'Agoda.com',
    keywords: 'agoda.com, agoda',
    prefix: 'AGO-',
  },
  {
    id: 'ota-hw',
    label: 'Hostelworld',
    keywords: 'hostelworld, hostelword, hostel',
    prefix: 'HW-',
  },
];

export function resolveOtaPrefix(
  otaChannel: string,
  rules: OtaPrefixRule[] = DEFAULT_OTA_PREFIX_RULES
): string {
  const normalizedChannel = (otaChannel || '')
    .replace(/[\u0E3A\u0E47-\u0E4E]/g, '')
    .toLowerCase()
    .trim();
  if (!normalizedChannel) return '';

  for (const rule of rules) {
    const keywordList = rule.keywords
      .split(',')
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);
    if (keywordList.some((kw) => normalizedChannel.includes(kw))) {
      return rule.prefix.trim();
    }
  }
  return '';
}

export function formatShortBookingId(
  otaChannel: string,
  bookingRef: string,
  rules: OtaPrefixRule[] = DEFAULT_OTA_PREFIX_RULES
): string {
  const cleanedRef = (bookingRef || '').trim().replace(/\s+/g, '');
  const last4 = cleanedRef.length >= 4 ? cleanedRef.slice(-4) : cleanedRef;
  const prefix = resolveOtaPrefix(otaChannel, rules);
  if (!last4) return '';
  return prefix ? `${prefix}${last4}` : last4;
}

function compareRoomsNatural(aRoom: string, bRoom: string): number {
  const a = (aRoom || '').trim();
  const b = (bRoom || '').trim();
  if (!a && !b) return 0;
  if (!a) return 1;
  if (!b) return -1;
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

export function extractDailySheetRowsFromSheetData(
  sheetData: SheetDataState,
  mapping: SheetColumnMapping,
  targetDateISO: string,
  rules: OtaPrefixRule[] = DEFAULT_OTA_PREFIX_RULES
): {
  checkIns: DailyCheckInRow[];
  checkOuts: DailyCheckOutRow[];
} {
  const getCell = (row: string[], field: MappedFieldKey): string => {
    const colName = mapping[field];
    if (!colName) return '';
    const idx = sheetData.headers.indexOf(colName);
    if (idx === -1) return '';
    return String(row[idx] ?? '').trim();
  };

  const checkIns: DailyCheckInRow[] = [];
  const checkOuts: DailyCheckOutRow[] = [];

  sheetData.rows.forEach((row, idx) => {
    if (isSheetRowCancelled(row, sheetData.headers, mapping)) {
      return;
    }
    const checkInDate = normalizeSheetDate(getCell(row, 'checkInDate'));
    const checkOutDate = normalizeSheetDate(getCell(row, 'checkOutDate'));
    const room = getCell(row, 'roomNumber');
    const guestName = getCell(row, 'guestName');
    const otaChannel = getCell(row, 'otaChannel');
    const bookingRef = getCell(row, 'bookingRef');
    const bookingId = formatShortBookingId(otaChannel, bookingRef, rules);

    if (targetDateISO && checkInDate === targetDateISO) {
      checkIns.push({
        id: `ci-sheet-${idx}`,
        room,
        bookingId,
        name: guestName,
        payment: '',
      });
    }

    if (targetDateISO && checkOutDate === targetDateISO) {
      checkOuts.push({
        id: `co-sheet-${idx}`,
        room,
        bookingId,
        payment: '',
        remarks: '',
      });
    }
  });

  checkIns.sort((a, b) => compareRoomsNatural(a.room, b.room));
  checkOuts.sort((a, b) => compareRoomsNatural(a.room, b.room));

  return { checkIns, checkOuts };
}

export const SAMPLE_DAILY_CHECKINS: DailyCheckInRow[] = [
  {
    id: 'sample-ci-1',
    room: '1',
    bookingId: 'BK-1234',
    name: 'Natthinan Nusri',
    payment: '',
  },
  {
    id: 'sample-ci-2',
    room: '2',
    bookingId: 'AGO-4821',
    name: 'Michael Anderson',
    payment: '',
  },
  {
    id: 'sample-ci-3',
    room: '3',
    bookingId: 'TIP-9052',
    name: 'Suthida Charoenporn',
    payment: '',
  },
  {
    id: 'sample-ci-4',
    room: '5',
    bookingId: 'TRK-7734',
    name: 'Hannah Becker',
    payment: '',
  },
  {
    id: 'sample-ci-5',
    room: '8',
    bookingId: 'EXP-3190',
    name: 'David & Sarah Miller',
    payment: '',
  },
];

export const SAMPLE_DAILY_CHECKOUTS: DailyCheckOutRow[] = [
  {
    id: 'sample-co-1',
    room: '1',
    bookingId: 'HBD-6510',
    payment: '',
    remarks: '',
  },
  {
    id: 'sample-co-2',
    room: '4',
    bookingId: 'DEB-2209',
    payment: '',
    remarks: '',
  },
  {
    id: 'sample-co-3',
    room: '6',
    bookingId: 'HW-8843',
    payment: '',
    remarks: '',
  },
  {
    id: 'sample-co-4',
    room: '9',
    bookingId: 'BK-5407',
    payment: '',
    remarks: '',
  },
];
