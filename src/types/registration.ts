export type LanguageMode = 'bilingual' | 'th' | 'en';
export type DocumentMode = 'registration' | 'confirmation' | 'invoice' | 'dailySheet';
export type DailySheetOrientation = 'landscape' | 'portrait';
export type DailySheetSizeMode = 'half_a4' | 'full_a4';

export interface OtaPrefixRule {
  id: string;
  label: string;
  keywords: string;
  prefix: string;
}

export interface DailyCheckInRow {
  id: string;
  room: string;
  bookingId: string;
  name: string;
  payment: string;
  nameFontSize?: number;
}

export interface DailyCheckOutRow {
  id: string;
  room: string;
  bookingId: string;
  payment: string;
  remarks: string;
}

export interface DailyIncomeRow {
  id: string;
  room: string;
  bookingId: string;
  list: string;
  amount: string;
  payment: string;
  remarks: string;
}

export interface InvoiceLineItem {
  id: string;
  description: string;
  quantity: number;
  unitPrice: string;
}

export interface GuestRegistration {
  id: string;
  rowNumber?: number; // 1-based row index in Google Sheet (if loaded from/saved to sheet)
  registrationNo: string;
  guestName: string;
  phone: string;
  email: string;
  idOrPassport: string;
  nationality: string;
  checkInDate: string;
  checkOutDate: string;
  adults: number;
  children: number;
  roomNumber: string;
  roomType: string;
  roomRate: string;
  currency: string;
  rateType: 'total' | 'per_night';
  paymentStatus: string;
  isNonRefundable: boolean;
  otaChannel: string;
  bookingRef: string;
  specialRequests: string;
  signatureDataUrl: string;
  signedDate: string;
  bookingStatus?: string;
  invoiceNo?: string;
  invoiceDueDate?: string;
  invoiceItems?: InvoiceLineItem[];
  invoiceDiscount?: string;
  invoiceDepositPaid?: string;
  invoiceNonRefundableText?: string;
}

export interface CustomInfoItem {
  id: string;
  label: string;
  labelEn?: string;
  value: string;
  valueEn?: string;
}

export interface HotelPolicyItem {
  id: string;
  title: string;
  titleEn?: string;
  description: string;
  descriptionEn?: string;
}

export interface HotelSettings {
  settingsVersion?: number;
  hotelName: string;
  hotelSubtitle: string;
  address: string;
  addressEn?: string;
  phone: string;
  email: string;
  website: string;
  logoDataUrl: string;
  logoSizePx: number;
  logoAlignment: 'left' | 'center' | 'right';
  fontScale: number;
  hotelNameSizePx: number;
  documentTitle: string;
  documentSubtitle: string;
  confirmationTitle?: string;
  confirmationSubtitle?: string;
  languageMode: LanguageMode;
  showPassportField: boolean;
  showStaffVerifyLine: boolean;
  guestInfoSectionTitle?: string;
  guestInfoSectionTitleEn?: string;
  billedToSectionTitle?: string;
  billedToSectionTitleEn?: string;
  stayDetailsSectionTitle?: string;
  stayDetailsSectionTitleEn?: string;
  customInfoTitle: string;
  customInfoTitleEn?: string;
  customInfoItems: CustomInfoItem[];
  policiesTitle: string;
  policiesTitleEn?: string;
  policies: HotelPolicyItem[];
  confirmationRulesTitle?: string;
  confirmationRulesTitleEn?: string;
  confirmationRules?: HotelPolicyItem[];
  confirmationFooterNote?: string;
  confirmationFooterNoteEn?: string;
  footerContactLine?: string;
  invoiceTitle?: string;
  invoiceSubtitle?: string;
  invoiceItemsTitle?: string;
  invoiceItemsTitleEn?: string;
  invoicePaymentTitle?: string;
  invoicePaymentTitleEn?: string;
  invoicePaymentNote?: string;
  invoicePaymentNoteEn?: string;
  acknowledgementText: string;
  acknowledgementTextEn?: string;
  defaultNonRefundableText?: string;
}

export interface PolicyTemplate {
  id: string;
  name: string;
  isBuiltIn?: boolean;
  customInfoTitle: string;
  customInfoTitleEn?: string;
  customInfoItems: CustomInfoItem[];
  policiesTitle: string;
  policiesTitleEn?: string;
  policies: HotelPolicyItem[];
  acknowledgementText: string;
  acknowledgementTextEn?: string;
}

export type MappedFieldKey =
  | 'registrationNo'
  | 'guestName'
  | 'phone'
  | 'email'
  | 'checkInDate'
  | 'checkOutDate'
  | 'adults'
  | 'children'
  | 'roomNumber'
  | 'roomType'
  | 'roomRate'
  | 'currency'
  | 'otaChannel'
  | 'bookingRef'
  | 'paymentStatus'
  | 'bookingStatus'
  | 'specialRequests'
  | 'idOrPassport';

export type SheetColumnMapping = Record<MappedFieldKey, string>;

export interface SheetTabMeta {
  sheetId: number;
  title: string;
  rowCount: number;
  columnCount: number;
}

export interface SheetDataState {
  spreadsheetId: string;
  spreadsheetTitle: string;
  spreadsheetUrl: string;
  tabs: SheetTabMeta[];
  selectedTab: string;
  headers: string[];
  rows: string[][];
}
