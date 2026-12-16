import {
  GuestRegistration,
  MappedFieldKey,
  SheetColumnMapping,
  SheetDataState,
  SheetTabMeta,
} from '../types/registration';

const SHEETS_BASE = 'https://sheets.googleapis.com/v4/spreadsheets';

export const STANDARD_SHEET_HEADERS = [
  'Registration No',
  'Guest Name',
  'Phone',
  'Email',
  'ID / Passport No',
  'Check-in Date',
  'Check-out Date',
  'Adults',
  'Children',
  'Room Number',
  'Room Type',
  'Room Rate',
  'Currency',
  'OTA Channel',
  'Booking Ref',
  'Payment Status',
  'Booking Status',
  'Special Requests',
  'Updated At',
];

export const EMPTY_MAPPING: SheetColumnMapping = {
  registrationNo: '',
  guestName: '',
  phone: '',
  email: '',
  idOrPassport: '',
  checkInDate: '',
  checkOutDate: '',
  adults: '',
  children: '',
  roomNumber: '',
  roomType: '',
  roomRate: '',
  currency: '',
  otaChannel: '',
  bookingRef: '',
  paymentStatus: '',
  bookingStatus: '',
  specialRequests: '',
};

export function extractSpreadsheetId(input: string): string | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  const urlMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (urlMatch?.[1]) {
    return urlMatch[1];
  }
  if (/^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    return trimmed;
  }
  return null;
}

function escapeSheetRange(tabName: string, rangePart: string): string {
  const escaped = tabName.replace(/'/g, "''");
  return `'${escaped}'!${rangePart}`;
}

export class SheetsApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function sheetsFetch<T>(
  url: string,
  accessToken: string,
  init?: RequestInit
): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let message = `Google Sheets API error (${res.status})`;
    try {
      const errBody = await res.json();
      if (errBody?.error?.message) {
        message = errBody.error.message;
      }
    } catch {
      // ignore json parse failure
    }
    throw new SheetsApiError(message, res.status);
  }

  return res.json() as Promise<T>;
}

export async function fetchSpreadsheetMetadata(
  accessToken: string,
  spreadsheetId: string
): Promise<{
  spreadsheetId: string;
  title: string;
  spreadsheetUrl: string;
  tabs: SheetTabMeta[];
}> {
  const data = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}?fields=spreadsheetId,spreadsheetUrl,properties.title,sheets.properties`,
    accessToken
  );

  const tabs: SheetTabMeta[] = (data.sheets || []).map((s) => ({
    sheetId: s.properties.sheetId,
    title: s.properties.title,
    rowCount: s.properties.gridProperties?.rowCount || 1000,
    columnCount: s.properties.gridProperties?.columnCount || 26,
  }));

  return {
    spreadsheetId: data.spreadsheetId,
    title: data.properties?.title || 'Untitled Spreadsheet',
    spreadsheetUrl:
      data.spreadsheetUrl ||
      `https://docs.google.com/spreadsheets/d/${data.spreadsheetId}/edit`,
    tabs,
  };
}

export async function fetchTabValues(
  accessToken: string,
  spreadsheetId: string,
  tabName: string
): Promise<{ headers: string[]; rows: string[][] }> {
  const range = encodeURIComponent(escapeSheetRange(tabName, 'A1:Z500'));
  const data = await sheetsFetch<{ values?: string[][] }>(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}/values/${range}`,
    accessToken
  );

  const allRows = data.values || [];
  if (allRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = allRows[0].map((h) => String(h ?? '').trim());
  const rows = allRows.slice(1).filter((r) => r.some((cell) => String(cell ?? '').trim() !== ''));

  return { headers, rows };
}

export async function loadSpreadsheetAndTab(
  accessToken: string,
  spreadsheetId: string,
  preferredTab?: string
): Promise<SheetDataState> {
  const meta = await fetchSpreadsheetMetadata(accessToken, spreadsheetId);
  if (meta.tabs.length === 0) {
    throw new SheetsApiError('ไม่พบแท็บชีตภายในไฟล์ Google Sheets นี้', 404);
  }
  const selectedTab =
    preferredTab && meta.tabs.some((t) => t.title === preferredTab)
      ? preferredTab
      : meta.tabs[0].title;

  const { headers, rows } = await fetchTabValues(accessToken, spreadsheetId, selectedTab);

  return {
    spreadsheetId: meta.spreadsheetId,
    spreadsheetTitle: meta.title,
    spreadsheetUrl: meta.spreadsheetUrl,
    tabs: meta.tabs,
    selectedTab,
    headers,
    rows,
  };
}

export async function createRegistrationSpreadsheet(
  accessToken: string,
  hotelName: string
): Promise<SheetDataState> {
  const cleanHotel = hotelName.trim() || 'Hotel';
  const created = await sheetsFetch<{
    spreadsheetId: string;
    spreadsheetUrl: string;
    properties: { title: string };
    sheets: Array<{
      properties: {
        sheetId: number;
        title: string;
        gridProperties?: { rowCount?: number; columnCount?: number };
      };
    }>;
  }>(SHEETS_BASE, accessToken, {
    method: 'POST',
    body: JSON.stringify({
      properties: {
        title: `${cleanHotel} — Guest Registrations`,
      },
      sheets: [
        {
          properties: {
            title: 'Registrations',
            gridProperties: {
              frozenRowCount: 1,
            },
          },
        },
      ],
    }),
  });

  const tabName = created.sheets?.[0]?.properties?.title || 'Registrations';
  const sheetId = created.sheets?.[0]?.properties?.sheetId ?? 0;

  const range = encodeURIComponent(escapeSheetRange(tabName, 'A1:R1'));
  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      created.spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [STANDARD_SHEET_HEADERS],
      }),
    }
  );

  // Format header row cleanly
  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(created.spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId,
                startRowIndex: 0,
                endRowIndex: 1,
              },
              cell: {
                userEnteredFormat: {
                  backgroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                  textFormat: {
                    foregroundColor: { red: 1, green: 1, blue: 1 },
                    bold: true,
                  },
                },
              },
              fields: 'userEnteredFormat(backgroundColor,textFormat)',
            },
          },
        ],
      }),
    }
  );

  return loadSpreadsheetAndTab(accessToken, created.spreadsheetId, tabName);
}

const FIELD_KEYWORDS: Record<MappedFieldKey, string[]> = {
  registrationNo: ['registration', 'reg no', 'reg_no', 'เลขที่ลงทะเบียน', 'รหัสลงทะเบียน'],
  guestName: ['guest name', 'full name', 'name', 'customer', 'ชื่อลูกค้า', 'ชื่อผู้เข้าพัก', 'ชื่อ-นามสกุล', 'ชื่อ'],
  phone: ['phone', 'tel', 'mobile', 'contact', 'เบอร์โทร', 'เบอร์ติดต่อ', 'โทรศัพท์'],
  email: ['email', 'e-mail', 'อีเมล'],
  idOrPassport: ['passport', 'id no', 'national id', 'บัตรประชาชน', 'พาสปอร์ต', 'เลขบัตร'],
  checkInDate: ['check-in', 'checkin', 'check in', 'arrival', 'เช็คอิน', 'วันเข้าพัก'],
  checkOutDate: ['check-out', 'checkout', 'check out', 'departure', 'เช็คเอาท์', 'เช็คเอ้าท์', 'วันออก'],
  adults: ['adults', 'guests', 'pax', 'ผู้ใหญ่', 'จำนวนผู้เข้าพัก', 'จำนวนคน'],
  children: ['children', 'kids', 'เด็ก'],
  roomNumber: ['room number', 'room no', 'room #', 'room', 'หมายเลขห้อง', 'เลขห้อง', 'ห้องพัก'],
  roomType: ['room type', 'type', 'ประเภทห้อง'],
  roomRate: ['room rate', 'rate', 'price', 'amount', 'total', 'ค่าห้อง', 'ราคา'],
  currency: ['currency', 'สกุลเงิน'],
  otaChannel: ['ota', 'channel', 'source', 'agency', 'platform', 'ช่องทาง'],
  bookingRef: ['booking ref', 'booking id', 'confirmation', 'รหัสการจอง', 'เลขที่จอง', 'หมายเลขการจอง'],
  paymentStatus: ['payment status', 'payment', 'สถานะการชำระ', 'การชำระเงิน'],
  bookingStatus: ['booking status', 'สถานะการจอง', 'สถานะบุ๊คกิ้ง', 'status', 'สถานะ'],
  specialRequests: ['special request', 'note', 'remark', 'comment', 'หมายเหตุ', 'คำขอพิเศษ'],
};

export function isBookingCancelledStatus(rawStatus?: string): boolean {
  const normalized = String(rawStatus || '').trim().toLowerCase();
  if (!normalized) return false;
  if (
    normalized.includes('ไม่ยกเลิก') ||
    /\b(free\s+cancel|cannot\s+cancel|non[- ]?cancel)\b/i.test(normalized)
  ) {
    return false;
  }
  return (
    normalized.includes('ยกเลิก') ||
    /\b(cancel|cancelled|canceled|cancle)\b/i.test(normalized)
  );
}

export function isSheetRowCancelled(
  row: string[],
  headers: string[],
  mapping: SheetColumnMapping
): boolean {
  const checkCol = (colName?: string): boolean => {
    if (!colName) return false;
    const idx = headers.indexOf(colName);
    if (idx === -1) return false;
    return isBookingCancelledStatus(row[idx]);
  };
  if (checkCol(mapping.bookingStatus)) return true;
  if (checkCol(mapping.paymentStatus)) return true;

  // Fallback: check any unmapped status column (e.g. "สถานะการจอง", "Booking Status", "Status")
  for (let i = 0; i < headers.length; i += 1) {
    const h = headers[i].toLowerCase().trim();
    if (
      h === 'booking status' ||
      h === 'สถานะการจอง' ||
      h === 'สถานะบุ๊คกิ้ง' ||
      h === 'status' ||
      h === 'สถานะ'
    ) {
      if (isBookingCancelledStatus(row[i])) return true;
    }
  }
  return false;
}

export function inferColumnMapping(headers: string[]): SheetColumnMapping {
  const mapping: SheetColumnMapping = { ...EMPTY_MAPPING };
  const normalizedHeaders = headers.map((h) => h.toLowerCase().trim());

  (Object.keys(FIELD_KEYWORDS) as MappedFieldKey[]).forEach((field) => {
    const keywords = FIELD_KEYWORDS[field];
    // Exact match first
    let foundIdx = normalizedHeaders.findIndex((h) => keywords.some((kw) => h === kw));
    // Substring match fallback
    if (foundIdx === -1) {
      foundIdx = normalizedHeaders.findIndex((h) => keywords.some((kw) => h.includes(kw)));
    }
    if (foundIdx !== -1) {
      mapping[field] = headers[foundIdx];
    }
  });

  return mapping;
}

export function rowToGuestRegistration(
  row: string[],
  rowIndexInSheet: number,
  headers: string[],
  mapping: SheetColumnMapping,
  fallbackDefaults: GuestRegistration
): GuestRegistration {
  const getVal = (field: MappedFieldKey): string => {
    const colName = mapping[field];
    if (!colName) return '';
    const colIdx = headers.indexOf(colName);
    if (colIdx === -1) return '';
    return String(row[colIdx] ?? '').trim();
  };

  const adultsRaw = parseInt(getVal('adults'), 10);
  const childrenRaw = parseInt(getVal('children'), 10);

  return {
    ...fallbackDefaults,
    id: `sheet-row-${rowIndexInSheet}`,
    rowNumber: rowIndexInSheet,
    registrationNo: getVal('registrationNo') || fallbackDefaults.registrationNo,
    guestName: getVal('guestName') || '',
    phone: getVal('phone') || '',
    email: getVal('email') || '',
    idOrPassport: getVal('idOrPassport') || '',
    checkInDate: normalizeSheetDate(getVal('checkInDate')) || fallbackDefaults.checkInDate,
    checkOutDate: normalizeSheetDate(getVal('checkOutDate')) || fallbackDefaults.checkOutDate,
    adults: Number.isFinite(adultsRaw) && adultsRaw > 0 ? adultsRaw : 2,
    children: Number.isFinite(childrenRaw) && childrenRaw >= 0 ? childrenRaw : 0,
    roomNumber: getVal('roomNumber') || '',
    roomType: getVal('roomType') || '',
    roomRate: getVal('roomRate') || '',
    currency: getVal('currency') || fallbackDefaults.currency,
    otaChannel: getVal('otaChannel') || fallbackDefaults.otaChannel,
    bookingRef: getVal('bookingRef') || '',
    paymentStatus: getVal('paymentStatus') || fallbackDefaults.paymentStatus,
    bookingStatus:
      getVal('bookingStatus') ||
      (isBookingCancelledStatus(getVal('paymentStatus')) ? 'ยกเลิก' : ''),
    specialRequests: getVal('specialRequests') || '',
    signatureDataUrl: '',
  };
}

export function normalizeSheetDate(raw: string): string {
  const trimmed = String(raw || '').trim();
  if (!trimmed) return '';
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return trimmed;

  const dmyMatch = trimmed.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  if (dmyMatch) {
    let p1 = parseInt(dmyMatch[1], 10);
    let p2 = parseInt(dmyMatch[2], 10);
    let year = parseInt(dmyMatch[3], 10);
    if (year > 2400) {
      year -= 543;
    }
    if (p2 > 12 && p1 <= 12) {
      // MM/DD/YYYY
      const tmp = p1;
      p1 = p2;
      p2 = tmp;
    }
    if (p2 >= 1 && p2 <= 12 && p1 >= 1 && p1 <= 31) {
      return `${year}-${String(p2).padStart(2, '0')}-${String(p1).padStart(2, '0')}`;
    }
  }

  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    const y = parsed.getFullYear();
    const m = String(parsed.getMonth() + 1).padStart(2, '0');
    const d = String(parsed.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  return '';
}

function buildRowArray(
  headers: string[],
  mapping: SheetColumnMapping,
  guest: GuestRegistration
): string[] {
  const effectiveHeaders = headers.length > 0 ? headers : STANDARD_SHEET_HEADERS;
  const row = new Array(effectiveHeaders.length).fill('');

  const setField = (field: MappedFieldKey, value: string | number) => {
    const targetHeader = mapping[field];
    if (!targetHeader) return;
    const idx = effectiveHeaders.indexOf(targetHeader);
    if (idx !== -1) {
      row[idx] = String(value ?? '');
    }
  };

  setField('registrationNo', guest.registrationNo);
  setField('guestName', guest.guestName);
  setField('phone', guest.phone);
  setField('email', guest.email);
  setField('idOrPassport', guest.idOrPassport);
  setField('checkInDate', guest.checkInDate);
  setField('checkOutDate', guest.checkOutDate);
  setField('adults', guest.adults);
  setField('children', guest.children);
  setField('roomNumber', guest.roomNumber);
  setField('roomType', guest.roomType);
  setField('roomRate', guest.roomRate);
  setField('currency', guest.currency);
  setField('otaChannel', guest.otaChannel);
  setField('bookingRef', guest.bookingRef);
  setField('paymentStatus', guest.paymentStatus);
  setField('bookingStatus', guest.bookingStatus || '');
  setField('specialRequests', guest.specialRequests);

  const updatedIdx = effectiveHeaders.findIndex((h) =>
    ['updated at', 'updated_at', 'timestamp'].includes(h.toLowerCase().trim())
  );
  if (updatedIdx !== -1) {
    row[updatedIdx] = new Date().toISOString();
  }

  return row;
}

export async function appendGuestToSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  headers: string[],
  mapping: SheetColumnMapping,
  guest: GuestRegistration
): Promise<void> {
  // Ensure headers exist if sheet is completely empty
  if (headers.length === 0) {
    const headerRange = encodeURIComponent(escapeSheetRange(tabName, 'A1:R1'));
    await sheetsFetch(
      `${SHEETS_BASE}/${encodeURIComponent(
        spreadsheetId
      )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [STANDARD_SHEET_HEADERS] }),
      }
    );
  }

  const effectiveHeaders = headers.length > 0 ? headers : STANDARD_SHEET_HEADERS;
  const effectiveMapping =
    headers.length > 0 ? mapping : inferColumnMapping(STANDARD_SHEET_HEADERS);

  const rowValues = buildRowArray(effectiveHeaders, effectiveMapping, guest);
  const range = encodeURIComponent(escapeSheetRange(tabName, 'A1'));

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}

export async function updateGuestRowInSheet(
  accessToken: string,
  spreadsheetId: string,
  tabName: string,
  rowNumber: number,
  headers: string[],
  mapping: SheetColumnMapping,
  guest: GuestRegistration
): Promise<void> {
  const rowValues = buildRowArray(headers, mapping, guest);
  const endColLetter = columnNumberToLetter(Math.max(headers.length, rowValues.length));
  const range = encodeURIComponent(
    escapeSheetRange(tabName, `A${rowNumber}:${endColLetter}${rowNumber}`)
  );

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${range}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [rowValues],
      }),
    }
  );
}

function columnNumberToLetter(col: number): string {
  let temp = col;
  let letter = '';
  while (temp > 0) {
    const rem = (temp - 1) % 26;
    letter = String.fromCharCode(65 + rem) + letter;
    temp = Math.floor((temp - 1) / 26);
  }
  return letter || 'A';
}

export async function updateBookingCancelStatusInSheet(params: {
  accessToken: string;
  spreadsheetId: string;
  tabName: string;
  tabSheetId: number;
  rowNumber: number;
  headers: string[];
  mapping: SheetColumnMapping;
  cancelled: boolean;
}): Promise<{ statusHeaderName: string }> {
  const {
    accessToken,
    spreadsheetId,
    tabName,
    tabSheetId,
    rowNumber,
    headers,
    mapping,
    cancelled,
  } = params;

  let statusHeaderName = mapping.bookingStatus;
  let colIdxZeroBased = statusHeaderName ? headers.indexOf(statusHeaderName) : -1;

  if (colIdxZeroBased === -1) {
    const inferredIdx = headers.findIndex((h) => {
      const low = h.toLowerCase().trim();
      return (
        low === 'booking status' ||
        low === 'สถานะการจอง' ||
        low === 'สถานะบุ๊คกิ้ง'
      );
    });
    if (inferredIdx !== -1) {
      colIdxZeroBased = inferredIdx;
      statusHeaderName = headers[inferredIdx];
    }
  }

  // If no booking status column exists yet, add "สถานะการจอง" in the next column
  if (colIdxZeroBased === -1) {
    colIdxZeroBased = headers.length;
    statusHeaderName = 'สถานะการจอง';
    const colLetter = columnNumberToLetter(colIdxZeroBased + 1);
    const headerRange = encodeURIComponent(
      escapeSheetRange(tabName, `${colLetter}1`)
    );
    await sheetsFetch(
      `${SHEETS_BASE}/${encodeURIComponent(
        spreadsheetId
      )}/values/${headerRange}?valueInputOption=USER_ENTERED`,
      accessToken,
      {
        method: 'PUT',
        body: JSON.stringify({ values: [[statusHeaderName]] }),
      }
    );
  }

  const colLetter = columnNumberToLetter(colIdxZeroBased + 1);
  const cellRange = encodeURIComponent(
    escapeSheetRange(tabName, `${colLetter}${rowNumber}`)
  );

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(
      spreadsheetId
    )}/values/${cellRange}?valueInputOption=USER_ENTERED`,
    accessToken,
    {
      method: 'PUT',
      body: JSON.stringify({
        values: [[cancelled ? 'ยกเลิก' : '']],
      }),
    }
  );

  await sheetsFetch(
    `${SHEETS_BASE}/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
    accessToken,
    {
      method: 'POST',
      body: JSON.stringify({
        requests: [
          {
            repeatCell: {
              range: {
                sheetId: tabSheetId,
                startRowIndex: rowNumber - 1,
                endRowIndex: rowNumber,
                startColumnIndex: colIdxZeroBased,
                endColumnIndex: colIdxZeroBased + 1,
              },
              cell: {
                userEnteredFormat: {
                  textFormat: cancelled
                    ? {
                        foregroundColor: { red: 0.85, green: 0.11, blue: 0.11 },
                        bold: true,
                      }
                    : {
                        foregroundColor: { red: 0.06, green: 0.09, blue: 0.16 },
                        bold: false,
                      },
                },
              },
              fields: 'userEnteredFormat.textFormat(foregroundColor,bold)',
            },
          },
        ],
      }),
    }
  );

  return { statusHeaderName };
}
