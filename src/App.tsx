import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { User } from 'firebase/auth';
import { Ban, Check, FileDown, Printer, Save, X } from 'lucide-react';
import {
  DailyCheckInRow,
  DailyCheckOutRow,
  DailyIncomeRow,
  DailySheetOrientation,
  DailySheetSizeMode,
  DocumentMode,
  GuestRegistration,
  HotelSettings,
  LanguageMode,
  OtaPrefixRule,
  PolicyTemplate,
  SheetColumnMapping,
  SheetDataState,
} from './types/registration';
import {
  cloneDefaultHotelSettings,
  createDefaultGuest,
  DEFAULT_HOTEL_SETTINGS,
  formatDisplayDate,
  getTodayISO,
} from './lib/defaults';
import {
  DEFAULT_OTA_PREFIX_RULES,
  extractDailySheetRowsFromSheetData,
  SAMPLE_DAILY_CHECKINS,
  SAMPLE_DAILY_CHECKOUTS,
} from './lib/otaCodes';
import {
  exportMultipleRegistrationCardsToPdf,
  exportRegistrationCardToPdf,
} from './lib/pdfExport';
import {
  clearCachedToken,
  getAccessToken,
  initGoogleAuth,
  signInWithGoogleSheets,
  signOutGoogle,
} from './lib/googleAuth';
import {
  appendGuestToSheet,
  createRegistrationSpreadsheet,
  EMPTY_MAPPING,
  extractSpreadsheetId,
  inferColumnMapping,
  isBookingCancelledStatus,
  loadSpreadsheetAndTab,
  rowToGuestRegistration,
  SheetsApiError,
  updateBookingCancelStatusInSheet,
  updateGuestRowInSheet,
} from './lib/googleSheets';
import { GuestEditorPanel } from './components/GuestEditorPanel';
import { HotelSettingsPanel } from './components/HotelSettingsPanel';
import { GoogleSheetsPanel } from './components/GoogleSheetsPanel';
import { DailySheetPanel } from './components/DailySheetPanel';
import {
  CancellationManagerPanel,
  INITIAL_SAMPLE_BOOKINGS,
  SampleBookingRecord,
} from './components/CancellationManagerPanel';
import { PrintableRegistrationCard } from './components/PrintableRegistrationCard';
import {
  DailyDateFormat,
  PrintableDailySheet,
} from './components/PrintableDailySheet';
import { SignaturePadModal } from './components/SignaturePadModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { PrintFallbackModal } from './components/PrintFallbackModal';

type WorkspaceTab =
  | 'guest'
  | 'confirmation'
  | 'invoice'
  | 'dailySheet'
  | 'cancelled'
  | 'hotel'
  | 'sheets';

const STORAGE_SETTINGS_KEY = 'regisdesk_hotel_settings_v1';
const STORAGE_TEMPLATES_KEY = 'regisdesk_policy_templates_v1';
const STORAGE_SHEET_ID_KEY = 'regisdesk_last_spreadsheet_id_v1';
const STORAGE_MAPPING_KEY = 'regisdesk_sheet_mapping_v1';
const STORAGE_OTA_RULES_KEY = 'regisdesk_ota_prefix_rules_v1';
const STORAGE_DAILY_NAME_FONT_SIZE_KEY = 'regisdesk_daily_name_font_size_v1';
const STORAGE_GUEST_DRAFT_KEY = 'regisdesk_guest_draft_v1';
const STORAGE_DAILY_CONFIG_KEY = 'regisdesk_daily_config_v1';
const STORAGE_DAILY_MANUAL_ROWS_KEY = 'regisdesk_daily_manual_rows_v1';
const STORAGE_CANCEL_PREVIEW_KEY = 'regisdesk_cancel_preview_v1';

function isOldPlaceholderPolicies(policies?: HotelSettings['policies']): boolean {
  if (!Array.isArray(policies) || policies.length === 0) return true;
  const oldIds = new Set(['pol-1', 'pol-2', 'pol-3', 'pol-4']);
  return policies.length <= 4 && policies.every((p) => oldIds.has(p.id));
}

function isPreviousDefaultCustomInfo(
  items?: HotelSettings['customInfoItems']
): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  return items.some(
    (item) =>
      (item.id === 'info-1797248196479-yxlc' &&
        (item.labelEn === 'Breakfast Hours' || item.label === 'บริการอาหารเช้า')) ||
      (item.id === 'info-1797248196479-iyfw' &&
        (item.labelEn === 'Guest Wi-Fi Access' || item.label === 'Wi-Fi สำหรับผู้เข้าพัก'))
  );
}

function loadStoredSettings(): HotelSettings {
  try {
    const raw = localStorage.getItem(STORAGE_SETTINGS_KEY);
    if (!raw) return DEFAULT_HOTEL_SETTINGS;
    const parsed = JSON.parse(raw) as Partial<HotelSettings>;

    const currentVersion = DEFAULT_HOTEL_SETTINGS.settingsVersion ?? 3;
    const storedVersion = parsed.settingsVersion ?? 1;
    const isOutdatedVersion = storedVersion < currentVersion;

    if (storedVersion < 2) {
      const hasOldPlaceholderData =
        parsed.hotelName === 'THE SERENE BOUTIQUE HOTEL' ||
        parsed.address === 'เกาะสมุย สุราษฎร์ธานี 84320' ||
        parsed.phone === '+66 (0) 77 425 189' ||
        parsed.email === 'frontdesk@themudecohotel.com' ||
        isOldPlaceholderPolicies(parsed.policies);

      if (hasOldPlaceholderData) {
        return { ...DEFAULT_HOTEL_SETTINGS };
      }
    }

    const merged: HotelSettings = {
      ...DEFAULT_HOTEL_SETTINGS,
      ...parsed,
      settingsVersion: currentVersion,
      confirmationRules:
        parsed.confirmationRules !== undefined
          ? parsed.confirmationRules
          : DEFAULT_HOTEL_SETTINGS.confirmationRules,
    };

    if (isOutdatedVersion && isPreviousDefaultCustomInfo(merged.customInfoItems)) {
      merged.customInfoItems = DEFAULT_HOTEL_SETTINGS.customInfoItems.map((i) => ({
        ...i,
      }));
    }

    if (
      (storedVersion < 2 && !merged.logoDataUrl) ||
      merged.logoDataUrl === '/assets/themud-logo.png'
    ) {
      merged.logoDataUrl = DEFAULT_HOTEL_SETTINGS.logoDataUrl;
    }

    if (
      merged.website === 'www.themudecohotel.com' ||
      merged.website === 'www.sereneboutique.com'
    ) {
      merged.website = '';
    }

    return merged;
  } catch {
    return DEFAULT_HOTEL_SETTINGS;
  }
}

function buildTemplateFromSettings(
  name: string,
  settings: HotelSettings,
  id = `custom-tpl-${Date.now()}`
): PolicyTemplate {
  return {
    id,
    name,
    isBuiltIn: false,
    customInfoTitle: settings.customInfoTitle,
    customInfoTitleEn: settings.customInfoTitleEn,
    customInfoItems: settings.customInfoItems.map((i) => ({ ...i })),
    policiesTitle: settings.policiesTitle,
    policiesTitleEn: settings.policiesTitleEn,
    policies: settings.policies.map((p) => ({ ...p })),
    acknowledgementText: settings.acknowledgementText,
    acknowledgementTextEn: settings.acknowledgementTextEn,
  };
}

function loadStoredTemplates(initialSettings: HotelSettings): PolicyTemplate[] {
  try {
    const raw = localStorage.getItem(STORAGE_TEMPLATES_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    const list: PolicyTemplate[] = Array.isArray(parsed) ? parsed : [];
    const existingMine = list.find((t) => t.name.trim() === 'ของฉัน');
    if (!existingMine) {
      return [
        buildTemplateFromSettings('ของฉัน', initialSettings, 'tpl-mine-custom'),
        ...list,
      ];
    }
    const shouldRefreshPolicies =
      isOldPlaceholderPolicies(existingMine.policies) &&
      !isOldPlaceholderPolicies(initialSettings.policies);
    const shouldRefreshCustomInfo =
      isPreviousDefaultCustomInfo(existingMine.customInfoItems) &&
      !isPreviousDefaultCustomInfo(initialSettings.customInfoItems);

    if (shouldRefreshPolicies || shouldRefreshCustomInfo) {
      const refreshedMine = buildTemplateFromSettings(
        'ของฉัน',
        initialSettings,
        existingMine.id
      );
      return list.map((t) => (t.id === existingMine.id ? refreshedMine : t));
    }
    return list;
  } catch {
    return [buildTemplateFromSettings('ของฉัน', initialSettings, 'tpl-mine-custom')];
  }
}

function loadStoredMapping(): SheetColumnMapping {
  try {
    const raw = localStorage.getItem(STORAGE_MAPPING_KEY);
    if (!raw) return EMPTY_MAPPING;
    return { ...EMPTY_MAPPING, ...JSON.parse(raw) };
  } catch {
    return EMPTY_MAPPING;
  }
}

function loadStoredOtaRules(): OtaPrefixRule[] {
  try {
    const raw = localStorage.getItem(STORAGE_OTA_RULES_KEY);
    if (!raw) return DEFAULT_OTA_PREFIX_RULES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    return DEFAULT_OTA_PREFIX_RULES;
  } catch {
    return DEFAULT_OTA_PREFIX_RULES;
  }
}

function loadStoredDailyNameFontSize(): number {
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_NAME_FONT_SIZE_KEY);
    if (!raw) return 11.5;
    const parsed = Number(raw);
    if (Number.isFinite(parsed) && parsed >= 7.5 && parsed <= 15) {
      return parsed;
    }
    return 11.5;
  } catch {
    return 11.5;
  }
}

function loadStoredGuestDraft(): GuestRegistration {
  const base = createDefaultGuest();
  try {
    const raw = localStorage.getItem(STORAGE_GUEST_DRAFT_KEY);
    if (!raw) return base;
    const parsed = JSON.parse(raw) as Partial<GuestRegistration>;
    if (!parsed || typeof parsed !== 'object') return base;
    return {
      ...base,
      ...parsed,
      adults: typeof parsed.adults === 'number' ? parsed.adults : base.adults,
      children: typeof parsed.children === 'number' ? parsed.children : base.children,
      isNonRefundable:
        typeof parsed.isNonRefundable === 'boolean'
          ? parsed.isNonRefundable
          : base.isNonRefundable,
      invoiceItems: Array.isArray(parsed.invoiceItems)
        ? parsed.invoiceItems
        : base.invoiceItems,
    };
  } catch {
    return base;
  }
}

interface StoredDailyConfig {
  dailyDate: string;
  dailyDateFormat: DailyDateFormat;
  dailyOrientation: DailySheetOrientation;
  dailySizeMode: DailySheetSizeMode;
  dailyUseHotelLogo: boolean;
  dailyShowIncomeTable: boolean;
  dailyIncomeRows: DailyIncomeRow[];
  dailyMinRows: number;
  dailyUseSample: boolean;
}

function loadStoredDailyConfig(): StoredDailyConfig {
  const fallback: StoredDailyConfig = {
    dailyDate: getTodayISO(0),
    dailyDateFormat: 'dmy',
    dailyOrientation: 'portrait',
    dailySizeMode: 'half_a4',
    dailyUseHotelLogo: false,
    dailyShowIncomeTable: true,
    dailyIncomeRows: [],
    dailyMinRows: 12,
    dailyUseSample: false,
  };
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_CONFIG_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<StoredDailyConfig>;
    if (!parsed || typeof parsed !== 'object') return fallback;
    return {
      dailyDate:
        typeof parsed.dailyDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(parsed.dailyDate)
          ? parsed.dailyDate
          : fallback.dailyDate,
      dailyDateFormat:
        parsed.dailyDateFormat === 'dmy' ||
        parsed.dailyDateFormat === 'en_short' ||
        parsed.dailyDateFormat === 'blank'
          ? parsed.dailyDateFormat
          : fallback.dailyDateFormat,
      dailyOrientation:
        parsed.dailyOrientation === 'portrait' || parsed.dailyOrientation === 'landscape'
          ? parsed.dailyOrientation
          : fallback.dailyOrientation,
      dailySizeMode:
        parsed.dailySizeMode === 'half_a4' || parsed.dailySizeMode === 'full_a4'
          ? parsed.dailySizeMode
          : fallback.dailySizeMode,
      dailyUseHotelLogo:
        typeof parsed.dailyUseHotelLogo === 'boolean'
          ? parsed.dailyUseHotelLogo
          : fallback.dailyUseHotelLogo,
      dailyShowIncomeTable:
        typeof parsed.dailyShowIncomeTable === 'boolean'
          ? parsed.dailyShowIncomeTable
          : fallback.dailyShowIncomeTable,
      dailyIncomeRows: Array.isArray(parsed.dailyIncomeRows)
        ? parsed.dailyIncomeRows
        : fallback.dailyIncomeRows,
      dailyMinRows:
        typeof parsed.dailyMinRows === 'number' &&
        parsed.dailyMinRows >= 6 &&
        parsed.dailyMinRows <= 30
          ? parsed.dailyMinRows
          : fallback.dailyMinRows,
      dailyUseSample:
        typeof parsed.dailyUseSample === 'boolean'
          ? parsed.dailyUseSample
          : fallback.dailyUseSample,
    };
  } catch {
    return fallback;
  }
}

function loadStoredDailyManualRows(): {
  checkIns: DailyCheckInRow[] | null;
  checkOuts: DailyCheckOutRow[] | null;
} {
  try {
    const raw = localStorage.getItem(STORAGE_DAILY_MANUAL_ROWS_KEY);
    if (!raw) return { checkIns: null, checkOuts: null };
    const parsed = JSON.parse(raw) as {
      checkIns?: DailyCheckInRow[] | null;
      checkOuts?: DailyCheckOutRow[] | null;
    };
    return {
      checkIns: Array.isArray(parsed?.checkIns) ? parsed.checkIns : null,
      checkOuts: Array.isArray(parsed?.checkOuts) ? parsed.checkOuts : null,
    };
  } catch {
    return { checkIns: null, checkOuts: null };
  }
}

function loadStoredCancelPreview(): {
  sampleBookings: SampleBookingRecord[];
  cancelUseSample: boolean;
} {
  try {
    const raw = localStorage.getItem(STORAGE_CANCEL_PREVIEW_KEY);
    if (!raw) {
      return { sampleBookings: INITIAL_SAMPLE_BOOKINGS, cancelUseSample: false };
    }
    const parsed = JSON.parse(raw) as {
      sampleBookings?: SampleBookingRecord[];
      cancelUseSample?: boolean;
    };
    return {
      sampleBookings:
        Array.isArray(parsed?.sampleBookings) && parsed.sampleBookings.length > 0
          ? parsed.sampleBookings
          : INITIAL_SAMPLE_BOOKINGS,
      cancelUseSample:
        typeof parsed?.cancelUseSample === 'boolean' ? parsed.cancelUseSample : false,
    };
  } catch {
    return { sampleBookings: INITIAL_SAMPLE_BOOKINGS, cancelUseSample: false };
  }
}

export default function App() {
  const [activeTab, setActiveTab] = useState<WorkspaceTab>('guest');
  const [documentMode, setDocumentMode] = useState<DocumentMode>('registration');
  const [guest, setGuest] = useState<GuestRegistration>(() => loadStoredGuestDraft());
  const [batchGuests, setBatchGuests] = useState<GuestRegistration[] | null>(null);
  const [selectedBatchIndices, setSelectedBatchIndices] = useState<number[]>([]);
  const [hotelSettings, setHotelSettings] = useState<HotelSettings>(() =>
    loadStoredSettings()
  );
  const [savedTemplates, setSavedTemplates] = useState<PolicyTemplate[]>(() =>
    loadStoredTemplates(loadStoredSettings())
  );
  const [previewZoom, setPreviewZoom] = useState<number>(85);
  const [signatureModalOpen, setSignatureModalOpen] = useState(false);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [printModalOpen, setPrintModalOpen] = useState(false);
  const cardRef = useRef<HTMLElement | null>(null);
  const batchCardRefs = useRef<Array<HTMLElement | null>>([]);

  const initialDailyConfig = useMemo(() => loadStoredDailyConfig(), []);
  const initialDailyManual = useMemo(() => loadStoredDailyManualRows(), []);
  const initialCancelPreview = useMemo(() => loadStoredCancelPreview(), []);

  // Daily Check-In / Check-Out Sheet state
  const [dailyDate, setDailyDate] = useState<string>(() => initialDailyConfig.dailyDate);
  const [dailyDateFormat, setDailyDateFormat] = useState<DailyDateFormat>(
    () => initialDailyConfig.dailyDateFormat
  );
  const [dailyOrientation, setDailyOrientation] = useState<DailySheetOrientation>(
    () => initialDailyConfig.dailyOrientation
  );
  const [dailySizeMode, setDailySizeMode] = useState<DailySheetSizeMode>(
    () => initialDailyConfig.dailySizeMode
  );
  const [dailyUseHotelLogo, setDailyUseHotelLogo] = useState<boolean>(
    () => initialDailyConfig.dailyUseHotelLogo
  );
  const [dailyShowIncomeTable, setDailyShowIncomeTable] = useState<boolean>(
    () => initialDailyConfig.dailyShowIncomeTable
  );
  const [dailyIncomeRows, setDailyIncomeRows] = useState<DailyIncomeRow[]>(
    () => initialDailyConfig.dailyIncomeRows
  );
  const [dailyMinRows, setDailyMinRows] = useState<number>(
    () => initialDailyConfig.dailyMinRows
  );
  const [dailyCheckInNameFontSize, setDailyCheckInNameFontSize] = useState<number>(
    () => loadStoredDailyNameFontSize()
  );
  const [dailyUseSample, setDailyUseSample] = useState<boolean>(
    () => initialDailyConfig.dailyUseSample
  );
  const [dailyOtaRules, setDailyOtaRules] = useState<OtaPrefixRule[]>(() =>
    loadStoredOtaRules()
  );
  const [dailyManualCheckIns, setDailyManualCheckIns] = useState<
    DailyCheckInRow[] | null
  >(() => initialDailyManual.checkIns);
  const [dailyManualCheckOuts, setDailyManualCheckOuts] = useState<
    DailyCheckOutRow[] | null
  >(() => initialDailyManual.checkOuts);

  // Google Auth & Sheets state (token kept in memory only inside googleAuth.ts)
  const [googleUser, setGoogleUser] = useState<User | null>(null);
  const [hasToken, setHasToken] = useState<boolean>(false);
  const [isAuthenticating, setIsAuthenticating] = useState<boolean>(false);
  const [sheetData, setSheetData] = useState<SheetDataState | null>(null);
  const [isLoadingSheet, setIsLoadingSheet] = useState<boolean>(false);
  const [sheetError, setSheetError] = useState<string | null>(null);
  const [mapping, setMapping] = useState<SheetColumnMapping>(() => loadStoredMapping());

  // Explicit user confirmation modal before mutating Google Sheets
  const [confirmSaveOpen, setConfirmSaveOpen] = useState(false);
  const [isSavingToSheet, setIsSavingToSheet] = useState(false);
  const [sampleBookings, setSampleBookings] = useState<SampleBookingRecord[]>(
    () => initialCancelPreview.sampleBookings
  );
  const [cancelUseSample, setCancelUseSample] = useState<boolean>(
    () => initialCancelPreview.cancelUseSample
  );
  const [confirmCancelAction, setConfirmCancelAction] = useState<{
    cancelled: boolean;
    rowNumber: number;
    bookingRef: string;
    guestName: string;
    roomNumber: string;
    checkInDate: string;
    checkOutDate: string;
  } | null>(null);
  const [isUpdatingCancelStatus, setIsUpdatingCancelStatus] = useState(false);
  const [sheetGuestModalOpen, setSheetGuestModalOpen] = useState(false);
  const [justSaved, setJustSaved] = useState(false);
  const saveFeedbackTimerRef = useRef<number | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  }, []);

  // Persist local hotel settings & templates
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(hotelSettings));
    } catch {
      // ignore quota errors
    }
  }, [hotelSettings]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(savedTemplates));
    } catch {
      // ignore quota errors
    }
  }, [savedTemplates]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_MAPPING_KEY, JSON.stringify(mapping));
    } catch {
      // ignore
    }
  }, [mapping]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_OTA_RULES_KEY, JSON.stringify(dailyOtaRules));
    } catch {
      // ignore
    }
  }, [dailyOtaRules]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_DAILY_NAME_FONT_SIZE_KEY,
        String(dailyCheckInNameFontSize)
      );
    } catch {
      // ignore
    }
  }, [dailyCheckInNameFontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_GUEST_DRAFT_KEY, JSON.stringify(guest));
    } catch {
      // ignore quota errors
    }
  }, [guest]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_DAILY_CONFIG_KEY,
        JSON.stringify({
          dailyDate,
          dailyDateFormat,
          dailyOrientation,
          dailySizeMode,
          dailyUseHotelLogo,
          dailyShowIncomeTable,
          dailyIncomeRows,
          dailyMinRows,
          dailyUseSample,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [
    dailyDate,
    dailyDateFormat,
    dailyOrientation,
    dailySizeMode,
    dailyUseHotelLogo,
    dailyShowIncomeTable,
    dailyIncomeRows,
    dailyMinRows,
    dailyUseSample,
  ]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_DAILY_MANUAL_ROWS_KEY,
        JSON.stringify({
          checkIns: dailyManualCheckIns,
          checkOuts: dailyManualCheckOuts,
        })
      );
    } catch {
      // ignore quota errors
    }
  }, [dailyManualCheckIns, dailyManualCheckOuts]);

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_CANCEL_PREVIEW_KEY,
        JSON.stringify({ sampleBookings, cancelUseSample })
      );
    } catch {
      // ignore quota errors
    }
  }, [sampleBookings, cancelUseSample]);

  const handleGuestChange = useCallback(
    (updated: GuestRegistration) => {
      const nonRefundableChanged =
        updated.invoiceNonRefundableText !== guest.invoiceNonRefundableText &&
        updated.invoiceNonRefundableText !== undefined;
      setGuest(updated);
      if (nonRefundableChanged) {
        setHotelSettings((prevSettings) => ({
          ...prevSettings,
          defaultNonRefundableText: updated.invoiceNonRefundableText,
        }));
      }
    },
    [guest.invoiceNonRefundableText]
  );

  const handleResetNonRefundableDefault = useCallback(() => {
    setHotelSettings((prev) => ({
      ...prev,
      defaultNonRefundableText: undefined,
    }));
    showToast('คืนค่าข้อความ Payment Non-Refundable เป็นค่าเริ่มต้นแล้ว');
  }, [showToast]);

  const handleSaveAllLocal = useCallback(() => {
    const nextSettings: HotelSettings =
      guest.invoiceNonRefundableText !== undefined
        ? {
            ...hotelSettings,
            defaultNonRefundableText: guest.invoiceNonRefundableText,
          }
        : hotelSettings;

    if (
      guest.invoiceNonRefundableText !== undefined &&
      hotelSettings.defaultNonRefundableText !== guest.invoiceNonRefundableText
    ) {
      setHotelSettings(nextSettings);
    }

    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(nextSettings));
      localStorage.setItem(STORAGE_TEMPLATES_KEY, JSON.stringify(savedTemplates));
      localStorage.setItem(STORAGE_MAPPING_KEY, JSON.stringify(mapping));
      localStorage.setItem(STORAGE_OTA_RULES_KEY, JSON.stringify(dailyOtaRules));
      localStorage.setItem(
        STORAGE_DAILY_NAME_FONT_SIZE_KEY,
        String(dailyCheckInNameFontSize)
      );
      localStorage.setItem(STORAGE_GUEST_DRAFT_KEY, JSON.stringify(guest));
      localStorage.setItem(
        STORAGE_DAILY_CONFIG_KEY,
        JSON.stringify({
          dailyDate,
          dailyDateFormat,
          dailyOrientation,
          dailySizeMode,
          dailyUseHotelLogo,
          dailyShowIncomeTable,
          dailyIncomeRows,
          dailyMinRows,
          dailyUseSample,
        })
      );
      localStorage.setItem(
        STORAGE_DAILY_MANUAL_ROWS_KEY,
        JSON.stringify({
          checkIns: dailyManualCheckIns,
          checkOuts: dailyManualCheckOuts,
        })
      );
      localStorage.setItem(
        STORAGE_CANCEL_PREVIEW_KEY,
        JSON.stringify({ sampleBookings, cancelUseSample })
      );
    } catch {
      // ignore quota errors
    }

    setJustSaved(true);
    if (saveFeedbackTimerRef.current) {
      window.clearTimeout(saveFeedbackTimerRef.current);
    }
    saveFeedbackTimerRef.current = window.setTimeout(() => {
      setJustSaved(false);
    }, 2200);
    showToast('บันทึกข้อมูลและการแก้ไขทั้งหมดเรียบร้อยแล้ว');
  }, [
    cancelUseSample,
    dailyCheckInNameFontSize,
    dailyDate,
    dailyDateFormat,
    dailyIncomeRows,
    dailyManualCheckIns,
    dailyManualCheckOuts,
    dailyMinRows,
    dailyOrientation,
    dailyOtaRules,
    dailyShowIncomeTable,
    dailySizeMode,
    dailyUseHotelLogo,
    dailyUseSample,
    guest,
    hotelSettings,
    mapping,
    sampleBookings,
    savedTemplates,
    showToast,
  ]);

  const isSheetConnected = Boolean(hasToken && sheetData);
  const isShowingSampleDaily = !isSheetConnected || dailyUseSample;

  const computedDailyRows = useMemo(() => {
    if (isShowingSampleDaily || !sheetData) {
      const cancelledNames = new Set(
        sampleBookings
          .filter((b) => b.isCancelled)
          .map((b) => b.guestName.trim().toLowerCase())
      );
      return {
        checkIns: SAMPLE_DAILY_CHECKINS.filter(
          (ci) => !cancelledNames.has(ci.name.trim().toLowerCase())
        ),
        checkOuts: SAMPLE_DAILY_CHECKOUTS,
      };
    }
    return extractDailySheetRowsFromSheetData(
      sheetData,
      mapping,
      dailyDate,
      dailyOtaRules
    );
  }, [
    isShowingSampleDaily,
    sampleBookings,
    sheetData,
    mapping,
    dailyDate,
    dailyOtaRules,
  ]);

  const activeDailyCheckIns =
    dailyManualCheckIns !== null ? dailyManualCheckIns : computedDailyRows.checkIns;
  const activeDailyCheckOuts =
    dailyManualCheckOuts !== null
      ? dailyManualCheckOuts
      : computedDailyRows.checkOuts;

  // Adjust default preview zoom based on viewport width
  useEffect(() => {
    const updateZoom = () => {
      if (window.innerWidth >= 1536) {
        setPreviewZoom(95);
      } else if (window.innerWidth >= 1280) {
        setPreviewZoom(82);
      } else if (window.innerWidth >= 1024) {
        setPreviewZoom(68);
      } else {
        setPreviewZoom(45);
      }
    };
    updateZoom();
  }, []);

  // Initialize Firebase Auth listener
  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user, token) => {
        setGoogleUser(user);
        setHasToken(Boolean(token));
      },
      () => {
        setGoogleUser(null);
        setHasToken(false);
      }
    );
    return () => unsubscribe();
  }, []);

  const handleApiError = useCallback((err: unknown, fallbackMessage: string) => {
    if (err instanceof SheetsApiError && err.status === 401) {
      clearCachedToken();
      setHasToken(false);
      setSheetError('สิทธิ์เข้าถึง Google Sheets หมดอายุแล้ว กรุณากด Sign in with Google ใหม่อีกครั้ง');
      return;
    }
    const msg = err instanceof Error ? err.message : fallbackMessage;
    setSheetError(msg || fallbackMessage);
  }, []);

  const syncMappingWithHeaders = useCallback((headers: string[]) => {
    setMapping((prev) => {
      const inferred = inferColumnMapping(headers);
      const next = { ...EMPTY_MAPPING };
      (Object.keys(next) as Array<keyof SheetColumnMapping>).forEach((key) => {
        if (prev[key] && headers.includes(prev[key])) {
          next[key] = prev[key];
        } else {
          next[key] = inferred[key];
        }
      });
      return next;
    });
  }, []);

  const handleConnectSpreadsheet = useCallback(
    async (urlOrId: string, preferredTab?: string) => {
      const token = getAccessToken();
      if (!token) {
        setHasToken(false);
        return;
      }
      const spreadsheetId = extractSpreadsheetId(urlOrId);
      if (!spreadsheetId) {
        setSheetError('รูปแบบ URL หรือ Spreadsheet ID ไม่ถูกต้อง');
        return;
      }
      setIsLoadingSheet(true);
      setSheetError(null);
      try {
        const data = await loadSpreadsheetAndTab(token, spreadsheetId, preferredTab);
        setSheetData(data);
        localStorage.setItem(STORAGE_SHEET_ID_KEY, data.spreadsheetId);
        syncMappingWithHeaders(data.headers);
      } catch (err) {
        handleApiError(err, 'ไม่สามารถโหลดข้อมูลจาก Google Sheets ได้');
      } finally {
        setIsLoadingSheet(false);
      }
    },
    [handleApiError, syncMappingWithHeaders]
  );

  const handleSignIn = async () => {
    setIsAuthenticating(true);
    setSheetError(null);
    try {
      const { user } = await signInWithGoogleSheets();
      setGoogleUser(user);
      setHasToken(true);
      const lastId = localStorage.getItem(STORAGE_SHEET_ID_KEY);
      if (lastId) {
        await handleConnectSpreadsheet(lastId);
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'การเข้าสู่ระบบไม่สำเร็จ';
      setSheetError(msg);
    } finally {
      setIsAuthenticating(false);
    }
  };

  const handleSignOut = async () => {
    await signOutGoogle();
    setGoogleUser(null);
    setHasToken(false);
    setSheetData(null);
    setSheetError(null);
  };

  const handleCreateSpreadsheet = async () => {
    const token = getAccessToken();
    if (!token) {
      setHasToken(false);
      return;
    }
    setIsLoadingSheet(true);
    setSheetError(null);
    try {
      const data = await createRegistrationSpreadsheet(token, hotelSettings.hotelName);
      setSheetData(data);
      localStorage.setItem(STORAGE_SHEET_ID_KEY, data.spreadsheetId);
      syncMappingWithHeaders(data.headers);
      showToast('สร้างไฟล์ Google Sheets ใหม่เรียบร้อยแล้ว');
    } catch (err) {
      handleApiError(err, 'ไม่สามารถสร้างไฟล์ Google Sheets ใหม่ได้');
    } finally {
      setIsLoadingSheet(false);
    }
  };

  const handleSelectTab = async (tabName: string) => {
    if (!sheetData) return;
    await handleConnectSpreadsheet(sheetData.spreadsheetId, tabName);
  };

  const handleRefreshSheet = async () => {
    if (!sheetData) return;
    await handleConnectSpreadsheet(sheetData.spreadsheetId, sheetData.selectedTab);
  };

  const handleDisconnectSheet = () => {
    setSheetData(null);
    setSelectedBatchIndices([]);
    setBatchGuests(null);
    setSheetGuestModalOpen(false);
    localStorage.removeItem(STORAGE_SHEET_ID_KEY);
    setGuest((prev) => ({ ...prev, rowNumber: undefined }));
  };

  const handleSelectGuestRow = (rowIndexZeroBased: number) => {
    if (!sheetData) return;
    const row = sheetData.rows[rowIndexZeroBased];
    if (!row) return;
    const sheetRowNumber = rowIndexZeroBased + 2;
    const loaded = rowToGuestRegistration(
      row,
      sheetRowNumber,
      sheetData.headers,
      mapping,
      createDefaultGuest()
    );
    setBatchGuests(null);
    setGuest(loaded);
    if (isBookingCancelledStatus(loaded.bookingStatus)) {
      setDocumentMode('registration');
      showToast(
        `รายการ "${loaded.guestName || loaded.bookingRef}" ถูกยกเลิกแล้ว (Cancel) — ไม่แสดงในหน้าปริ้น Registration Card`
      );
    } else {
      showToast(`โหลดข้อมูล "${loaded.guestName || `แถวที่ ${sheetRowNumber}`}" ลงใบลงทะเบียนแล้ว`);
    }
  };

  const requestSheetCancelAction = useCallback(
    (rowIndexZeroBased: number, cancelled: boolean) => {
      if (!sheetData) return;
      const row = sheetData.rows[rowIndexZeroBased];
      if (!row) return;
      const sheetRowNumber = rowIndexZeroBased + 2;
      const parsed = rowToGuestRegistration(
        row,
        sheetRowNumber,
        sheetData.headers,
        mapping,
        createDefaultGuest()
      );
      setConfirmCancelAction({
        cancelled,
        rowNumber: sheetRowNumber,
        bookingRef: parsed.bookingRef,
        guestName: parsed.guestName || `แถวที่ ${sheetRowNumber}`,
        roomNumber: parsed.roomNumber,
        checkInDate: parsed.checkInDate,
        checkOutDate: parsed.checkOutDate,
      });
    },
    [sheetData, mapping]
  );

  const handleConfirmCancelStatus = async () => {
    if (!sheetData || !confirmCancelAction) return;
    const token = getAccessToken();
    if (!token) {
      setConfirmCancelAction(null);
      setHasToken(false);
      return;
    }

    const activeTabMeta = sheetData.tabs.find(
      (t) => t.title === sheetData.selectedTab
    );
    const tabSheetId = activeTabMeta?.sheetId ?? 0;

    setIsUpdatingCancelStatus(true);
    setSheetError(null);
    try {
      const { statusHeaderName } = await updateBookingCancelStatusInSheet({
        accessToken: token,
        spreadsheetId: sheetData.spreadsheetId,
        tabName: sheetData.selectedTab,
        tabSheetId,
        rowNumber: confirmCancelAction.rowNumber,
        headers: sheetData.headers,
        mapping,
        cancelled: confirmCancelAction.cancelled,
      });

      if (mapping.bookingStatus !== statusHeaderName) {
        setMapping((prev) => ({ ...prev, bookingStatus: statusHeaderName }));
      }

      if (guest.rowNumber === confirmCancelAction.rowNumber) {
        setGuest((prev) => ({
          ...prev,
          bookingStatus: confirmCancelAction.cancelled ? 'ยกเลิก' : '',
        }));
      }

      setConfirmCancelAction(null);
      setDailyManualCheckIns(null);
      setDailyManualCheckOuts(null);
      await handleConnectSpreadsheet(sheetData.spreadsheetId, sheetData.selectedTab);
      showToast(
        confirmCancelAction.cancelled
          ? `บันทึกสถานะ "ยกเลิก (ตัวสีแดง)" แถวที่ ${confirmCancelAction.rowNumber} ใน Google Sheets เรียบร้อย`
          : `คืนสถานะปกติแถวที่ ${confirmCancelAction.rowNumber} ใน Google Sheets เรียบร้อย`
      );
    } catch (err) {
      setConfirmCancelAction(null);
      handleApiError(err, 'ไม่สามารถอัปเดตสถานะยกเลิกใน Google Sheets ได้');
    } finally {
      setIsUpdatingCancelStatus(false);
    }
  };

  const handleToggleSampleCancel = (id: string, cancelled: boolean) => {
    const target = sampleBookings.find((b) => b.id === id);
    setSampleBookings((prev) =>
      prev.map((b) => (b.id === id ? { ...b, isCancelled: cancelled } : b))
    );
    if (
      target &&
      guest.bookingRef === target.bookingRef &&
      guest.guestName === target.guestName
    ) {
      setGuest((prev) => ({
        ...prev,
        bookingStatus: cancelled ? 'ยกเลิก' : '',
      }));
    }
    setDailyManualCheckIns(null);
    setDailyManualCheckOuts(null);
    showToast(
      cancelled
        ? 'บันทึกสถานะ Cancel (ตัวอย่าง) — รายการนี้จะไม่แสดงในหน้าปริ้น Registration Card และ Daily Check-In'
        : 'คืนสถานะปกติเรียบร้อยแล้ว (ตัวอย่าง)'
    );
  };

  const handleInspectSampleBooking = (sample: SampleBookingRecord) => {
    const base = createDefaultGuest();
    setBatchGuests(null);
    setDocumentMode('registration');
    setGuest({
      ...base,
      rowNumber: undefined,
      bookingRef: sample.bookingRef,
      guestName: sample.guestName,
      roomNumber: sample.roomNumber,
      otaChannel: sample.otaChannel,
      checkInDate: sample.checkInDate,
      checkOutDate: sample.checkOutDate,
      paymentStatus: sample.paymentStatus,
      roomRate: sample.roomRate,
      currency: sample.currency,
      bookingStatus: sample.isCancelled ? 'ยกเลิก' : '',
    });
    if (sample.isCancelled) {
      showToast('รายการนี้ถูกยกเลิกแล้ว (Cancel) — จึงไม่แสดงใบลงทะเบียนสำหรับพิมพ์');
    } else {
      showToast(`โหลดตัวอย่าง "${sample.guestName}" ลงหน้าพรีวิวแล้ว`);
    }
  };

  const buildGuestsFromIndices = useCallback(
    (indices: number[]): GuestRegistration[] => {
      if (!sheetData) return [];
      return indices
        .map((idx) => {
          const row = sheetData.rows[idx];
          if (!row) return null;
          return rowToGuestRegistration(
            row,
            idx + 2,
            sheetData.headers,
            mapping,
            createDefaultGuest()
          );
        })
        .filter((item): item is GuestRegistration => item !== null);
    },
    [sheetData, mapping]
  );

  const handleConfirmSaveToSheet = async () => {
    if (!sheetData) return;
    const token = getAccessToken();
    if (!token) {
      setConfirmSaveOpen(false);
      setHasToken(false);
      return;
    }
    setIsSavingToSheet(true);
    setSheetError(null);
    try {
      if (guest.rowNumber) {
        await updateGuestRowInSheet(
          token,
          sheetData.spreadsheetId,
          sheetData.selectedTab,
          guest.rowNumber,
          sheetData.headers,
          mapping,
          guest
        );
        showToast(`อัปเดตข้อมูลแถวที่ ${guest.rowNumber} ใน Google Sheets เรียบร้อย`);
      } else {
        await appendGuestToSheet(
          token,
          sheetData.spreadsheetId,
          sheetData.selectedTab,
          sheetData.headers,
          mapping,
          guest
        );
        showToast('บันทึกข้อมูลผู้เข้าพักลง Google Sheets เรียบร้อยแล้ว');
      }
      setConfirmSaveOpen(false);
      await handleConnectSpreadsheet(sheetData.spreadsheetId, sheetData.selectedTab);
    } catch (err) {
      setConfirmSaveOpen(false);
      handleApiError(err, 'ไม่สามารถบันทึกข้อมูลลง Google Sheets ได้');
    } finally {
      setIsSavingToSheet(false);
    }
  };

  // Template management handlers
  const handleSaveTemplate = (name: string) => {
    const trimmed = name.trim();
    if (!trimmed) return;
    setSavedTemplates((prev) => {
      const existing = prev.find((t) => t.name.trim() === trimmed);
      if (existing) {
        const updated = buildTemplateFromSettings(trimmed, hotelSettings, existing.id);
        return prev.map((t) => (t.id === existing.id ? updated : t));
      }
      return [buildTemplateFromSettings(trimmed, hotelSettings), ...prev];
    });
    showToast(`บันทึกเทมเพลต "${trimmed}" เรียบร้อยแล้ว`);
  };

  const handleApplyTemplate = (template: PolicyTemplate) => {
    setHotelSettings((prev) => ({
      ...prev,
      customInfoTitle: template.customInfoTitle,
      customInfoTitleEn: template.customInfoTitleEn,
      customInfoItems: template.customInfoItems.map((i) => ({
        ...i,
        id: `info-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      })),
      policiesTitle: template.policiesTitle,
      policiesTitleEn: template.policiesTitleEn,
      policies: template.policies.map((p) => ({
        ...p,
        id: `pol-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      })),
      acknowledgementText: template.acknowledgementText,
      acknowledgementTextEn: template.acknowledgementTextEn,
    }));
    showToast(`นำเทมเพลต "${template.name}" มาใช้งานแล้ว`);
  };

  const handleDeleteTemplate = (templateId: string) => {
    setSavedTemplates((prev) => prev.filter((t) => t.id !== templateId));
    showToast('ลบเทมเพลตเรียบร้อยแล้ว');
  };

  const handleResetAllSettings = () => {
    const fresh = cloneDefaultHotelSettings();
    setHotelSettings(fresh);
    setSavedTemplates((prev) => {
      const existing = prev.find((t) => t.name.trim() === 'ของฉัน');
      if (existing) {
        const updated = buildTemplateFromSettings('ของฉัน', fresh, existing.id);
        return prev.map((t) => (t.id === existing.id ? updated : t));
      }
      return [buildTemplateFromSettings('ของฉัน', fresh, 'tpl-mine-custom'), ...prev];
    });
    try {
      localStorage.setItem(STORAGE_SETTINGS_KEY, JSON.stringify(fresh));
    } catch {
      // ignore quota errors
    }
    showToast('คืนค่าข้อมูลโรงแรม โลโก้ และกฎทั้งหมดเป็นต้นฉบับเรียบร้อยแล้ว');
  };

  const handleLanguageChange = (mode: LanguageMode) => {
    setHotelSettings((prev) => ({ ...prev, languageMode: mode }));
  };

  const activeBatchList = useMemo(() => {
    if (documentMode === 'dailySheet') return null;
    if (batchGuests && batchGuests.length > 0) return batchGuests;
    return null;
  }, [batchGuests, documentMode]);

  const handleExportPdf = useCallback(
    async (triggeredByPrintFallback = false) => {
      if (isExportingPdf) return;
      setIsExportingPdf(true);
      try {
        if (activeBatchList && activeBatchList.length > 0) {
          const els = batchCardRefs.current
            .slice(0, activeBatchList.length)
            .filter((el): el is HTMLElement => el !== null);
          if (els.length === 0) return;
          const prefix =
            documentMode === 'invoice'
              ? 'Invoices'
              : documentMode === 'confirmation'
              ? 'Confirmations'
              : 'Registrations';
          await exportMultipleRegistrationCardsToPdf(
            els,
            `TheMudEcoHotel-${prefix}-${els.length}guests.pdf`
          );
          showToast(`ดาวน์โหลด PDF รวม ${els.length} การจองเรียบร้อยแล้ว`);
        } else {
          if (!cardRef.current) return;
          if (documentMode === 'dailySheet') {
            await exportRegistrationCardToPdf(
              cardRef.current,
              `TheMudEcoHotel-DailyCheckInOut-${dailyDate || 'sheet'}.pdf`
            );
          } else {
            const safeName = (
              guest.guestName ||
              guest.invoiceNo ||
              guest.registrationNo ||
              'guest'
            )
              .trim()
              .replace(/[^a-zA-Z0-9ก-๙_-]+/g, '-');
            const prefix =
              documentMode === 'invoice'
                ? 'Invoice'
                : documentMode === 'confirmation'
                ? 'Confirmation'
                : 'Registration';
            await exportRegistrationCardToPdf(
              cardRef.current,
              `TheMudEcoHotel-${prefix}-${safeName}.pdf`
            );
          }
          if (triggeredByPrintFallback) {
            showToast(
              'สร้างและดาวน์โหลดไฟล์ PDF ขนาด A4 ให้แล้ว (เปิดไฟล์ PDF เพื่อสั่งพิมพ์ได้ทันที)'
            );
          } else {
            showToast('ดาวน์โหลดไฟล์ PDF ขนาด A4 เรียบร้อยแล้ว');
          }
        }
      } catch {
        showToast('ไม่สามารถสร้างไฟล์ PDF ได้ กรุณาลองเปิดแอปในแท็บใหม่เพื่อสั่งพิมพ์');
      } finally {
        setIsExportingPdf(false);
      }
    },
    [
      activeBatchList,
      dailyDate,
      documentMode,
      guest.guestName,
      guest.invoiceNo,
      guest.registrationNo,
      isExportingPdf,
      showToast,
    ]
  );

  const triggerPrint = useCallback(() => {
    let beforePrintFired = false;
    const onBeforePrint = () => {
      beforePrintFired = true;
    };
    window.addEventListener('beforeprint', onBeforePrint);

    const startTime = performance.now();
    let printErrored = false;
    try {
      window.print();
    } catch {
      printErrored = true;
    } finally {
      window.removeEventListener('beforeprint', onBeforePrint);
    }

    const elapsed = performance.now() - startTime;
    const isEmbedded = (() => {
      try {
        return window.self !== window.top;
      } catch {
        return true;
      }
    })();

    if (printErrored || (isEmbedded && !beforePrintFired && elapsed < 60)) {
      setPrintModalOpen(true);
    }
  }, []);

  const isCurrentGuestCancelled = isBookingCancelledStatus(guest.bookingStatus);
  const isRegistrationBlockedByCancel =
    documentMode === 'registration' &&
    !activeBatchList &&
    isCurrentGuestCancelled;

  const handlePrint = () => {
    if (isRegistrationBlockedByCancel) {
      showToast('ไม่สามารถพิมพ์ Registration Card ได้ เนื่องจากรายการจองนี้ถูกยกเลิก (Cancel) แล้ว');
      return;
    }
    triggerPrint();
  };

  const handleBatchPrint = (indices: number[]) => {
    const allSelected = buildGuestsFromIndices(indices);
    const activeGuests = allSelected.filter(
      (g) => !isBookingCancelledStatus(g.bookingStatus)
    );
    const skippedCount = allSelected.length - activeGuests.length;
    if (activeGuests.length === 0) {
      showToast('รายการที่เลือกถูกยกเลิก (Cancel) ทั้งหมด จึงไม่แสดงในหน้าปริ้น Registration Card');
      return;
    }
    if (skippedCount > 0) {
      showToast(`ข้าม ${skippedCount} รายการที่ถูกยกเลิก (Cancel) ออกจากชุดพิมพ์แล้ว`);
    }
    batchCardRefs.current.length = activeGuests.length;
    flushSync(() => {
      setBatchGuests(activeGuests);
    });
    triggerPrint();
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#F4F5F7] text-slate-900">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-30 flex items-center justify-between gap-8 border-b border-slate-200 bg-white px-6 py-3.5 no-print">
        {/* Zone 1: Single-element Brand Wordmark */}
        <span className="font-serif-display text-xl font-bold tracking-tight text-slate-950 whitespace-nowrap shrink-0">
          The Mud Eco Hotel
        </span>

        {/* Zone 2: Concise single-line navigation tabs */}
        <nav
          className="flex items-center gap-4 xl:gap-6 overflow-x-auto text-sm font-medium"
          aria-label="Workspace Navigation"
        >
          {(
            [
              { id: 'guest', label: 'ข้อมูลผู้เข้าพัก' },
              { id: 'confirmation', label: 'Reservation Confirmation' },
              { id: 'invoice', label: 'Invoice' },
              { id: 'dailySheet', label: 'Daily Check-In / Out' },
              { id: 'cancelled', label: 'ยกเลิกการจอง' },
              { id: 'hotel', label: 'ตั้งค่าโรงแรมและนโยบาย' },
              { id: 'sheets', label: 'Google Sheets' },
            ] as const
          ).map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => {
                  setActiveTab(tab.id);
                  if (tab.id !== 'sheets') setSheetGuestModalOpen(false);
                  if (tab.id === 'guest') setDocumentMode('registration');
                  if (tab.id === 'confirmation') setDocumentMode('confirmation');
                  if (tab.id === 'invoice') setDocumentMode('invoice');
                  if (tab.id === 'cancelled') setDocumentMode('registration');
                  if (tab.id === 'dailySheet') {
                    setDocumentMode('dailySheet');
                    setBatchGuests(null);
                    if (dailyOrientation === 'landscape' && previewZoom > 80) {
                      setPreviewZoom(65);
                    }
                  }
                }}
                className={`border-b-2 py-1 text-sm transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? tab.id === 'cancelled'
                      ? 'border-rose-600 font-semibold text-rose-600'
                      : 'border-slate-900 font-semibold text-slate-950'
                    : tab.id === 'cancelled'
                    ? 'border-transparent text-rose-600/80 hover:text-rose-700'
                    : 'border-transparent text-slate-500 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: Primary CTAs (Save + Print) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={handleSaveAllLocal}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3.5 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
              justSaved
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-100'
            }`}
          >
            {justSaved ? (
              <>
                <Check className="h-4 w-4" />
                บันทึกแล้ว
              </>
            ) : (
              <>
                <Save className="h-4 w-4" />
                บันทึก
              </>
            )}
          </button>
          <button
            type="button"
            onClick={handlePrint}
            disabled={isExportingPdf || isRegistrationBlockedByCancel}
            className={`inline-flex items-center gap-2 rounded-md px-4 py-2 text-xs font-medium text-white disabled:opacity-60 transition-colors whitespace-nowrap shrink-0 ${
              isRegistrationBlockedByCancel
                ? 'bg-rose-600 cursor-not-allowed'
                : 'bg-slate-900 hover:bg-slate-800'
            }`}
          >
            {isRegistrationBlockedByCancel ? (
              <Ban className="h-4 w-4" />
            ) : (
              <Printer className="h-4 w-4" />
            )}
            {isRegistrationBlockedByCancel
              ? 'ถูกยกเลิก (ไม่แสดงหน้าปริ้น)'
              : isExportingPdf
              ? 'กำลังเตรียมไฟล์ A4...'
              : activeBatchList
              ? `พิมพ์ทั้งหมด (${activeBatchList.length} ใบ)`
              : documentMode === 'dailySheet'
              ? 'พิมพ์ตาราง Check-In / Out'
              : documentMode === 'invoice'
              ? 'พิมพ์ Invoice A4'
              : documentMode === 'confirmation'
              ? 'พิมพ์ Confirmation A4'
              : 'พิมพ์ใบลงทะเบียน A4'}
          </button>
        </div>
      </header>

      {/* Main Split Workspace */}
      <main className="flex flex-1 flex-col lg:flex-row lg:h-[calc(100vh-61px)] lg:overflow-hidden">
        {/* Left Editor Panel */}
        <aside className="w-full lg:w-[470px] xl:w-[510px] shrink-0 border-b lg:border-b-0 lg:border-r border-slate-200 bg-white overflow-y-auto px-5 py-5 sm:px-6 no-print">
          {(activeTab === 'guest' ||
            activeTab === 'confirmation' ||
            activeTab === 'invoice') && (
            <GuestEditorPanel
              guest={guest}
              documentMode={documentMode}
              languageMode={hotelSettings.languageMode}
              savedDefaultNonRefundableText={hotelSettings.defaultNonRefundableText}
              onResetNonRefundableDefault={handleResetNonRefundableDefault}
              onChange={handleGuestChange}
              onResetGuest={() => setGuest(createDefaultGuest())}
              onSaveLocal={handleSaveAllLocal}
              justSaved={justSaved}
              onOpenSignaturePad={() => setSignatureModalOpen(true)}
              isSheetConnected={Boolean(hasToken && sheetData)}
              onRequestSaveToSheet={() => setConfirmSaveOpen(true)}
              onRequestCancelCurrentGuest={
                guest.rowNumber
                  ? () => requestSheetCancelAction((guest.rowNumber ?? 2) - 2, true)
                  : undefined
              }
              onRequestRestoreCurrentGuest={
                guest.rowNumber
                  ? () => requestSheetCancelAction((guest.rowNumber ?? 2) - 2, false)
                  : undefined
              }
              onOpenHotelSection={(sectionId) => {
                setActiveTab('hotel');
                window.setTimeout(() => {
                  const target = document.getElementById(sectionId);
                  target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                }, 60);
              }}
            />
          )}

          {activeTab === 'dailySheet' && (
            <DailySheetPanel
              selectedDate={dailyDate}
              onChangeDate={(nextDate) => {
                setDailyDate(nextDate);
                setDailyManualCheckIns(null);
                setDailyManualCheckOuts(null);
              }}
              dateFormat={dailyDateFormat}
              onChangeDateFormat={setDailyDateFormat}
              orientation={dailyOrientation}
              onChangeOrientation={(nextOrient) => {
                setDailyOrientation(nextOrient);
                if (nextOrient === 'landscape' && previewZoom > 80) {
                  setPreviewZoom(65);
                } else if (nextOrient === 'portrait' && previewZoom < 65) {
                  setPreviewZoom(80);
                }
              }}
              sizeMode={dailySizeMode}
              onChangeSizeMode={setDailySizeMode}
              useHotelLogo={dailyUseHotelLogo}
              onChangeUseHotelLogo={setDailyUseHotelLogo}
              showIncomeTable={dailyShowIncomeTable}
              onChangeShowIncomeTable={setDailyShowIncomeTable}
              incomeRows={dailyIncomeRows}
              onChangeIncomeRows={setDailyIncomeRows}
              minRows={dailyMinRows}
              onChangeMinRows={setDailyMinRows}
              checkInNameFontSize={dailyCheckInNameFontSize}
              onChangeCheckInNameFontSize={setDailyCheckInNameFontSize}
              isSheetConnected={isSheetConnected}
              sheetData={sheetData}
              isLoadingSheet={isLoadingSheet}
              onRefreshSheet={() => {
                setDailyManualCheckIns(null);
                setDailyManualCheckOuts(null);
                handleRefreshSheet();
              }}
              onOpenSheetsTab={() => setActiveTab('sheets')}
              useSamplePreview={dailyUseSample}
              onToggleSamplePreview={(val) => {
                setDailyUseSample(val);
                setDailyManualCheckIns(null);
                setDailyManualCheckOuts(null);
              }}
              checkIns={activeDailyCheckIns}
              checkOuts={activeDailyCheckOuts}
              hasManualEdits={
                dailyManualCheckIns !== null || dailyManualCheckOuts !== null
              }
              onChangeCheckIns={setDailyManualCheckIns}
              onChangeCheckOuts={setDailyManualCheckOuts}
              onResetManualEdits={() => {
                setDailyManualCheckIns(null);
                setDailyManualCheckOuts(null);
              }}
              otaRules={dailyOtaRules}
              onChangeOtaRules={(nextRules) => {
                setDailyOtaRules(nextRules);
                setDailyManualCheckIns(null);
                setDailyManualCheckOuts(null);
              }}
              onPrint={handlePrint}
              onSaveLocal={handleSaveAllLocal}
              justSaved={justSaved}
            />
          )}

          {activeTab === 'cancelled' && (
            <CancellationManagerPanel
              isSheetConnected={isSheetConnected}
              sheetData={sheetData}
              mapping={mapping}
              isLoadingSheet={isLoadingSheet}
              onRefreshSheet={handleRefreshSheet}
              onOpenSheetsTab={() => setActiveTab('sheets')}
              useSamplePreview={cancelUseSample}
              onToggleSamplePreview={setCancelUseSample}
              sampleBookings={sampleBookings}
              onToggleSampleCancel={handleToggleSampleCancel}
              onInspectSampleBooking={handleInspectSampleBooking}
              onSelectSheetGuestRow={handleSelectGuestRow}
              onRequestCancelSheetRow={(rowIdx) =>
                requestSheetCancelAction(rowIdx, true)
              }
              onRequestRestoreSheetRow={(rowIdx) =>
                requestSheetCancelAction(rowIdx, false)
              }
              activeGuest={guest}
              onSaveLocal={handleSaveAllLocal}
              justSaved={justSaved}
            />
          )}

          {activeTab === 'hotel' && (
            <HotelSettingsPanel
              settings={hotelSettings}
              onChange={setHotelSettings}
              savedTemplates={savedTemplates}
              onSaveTemplate={handleSaveTemplate}
              onApplyTemplate={handleApplyTemplate}
              onDeleteTemplate={handleDeleteTemplate}
              onResetAllSettings={handleResetAllSettings}
              onNotify={showToast}
              onSaveLocal={handleSaveAllLocal}
              justSaved={justSaved}
            />
          )}

          {activeTab === 'sheets' && (
            <GoogleSheetsPanel
              user={googleUser}
              hasToken={hasToken}
              isAuthenticating={isAuthenticating}
              onSignIn={handleSignIn}
              onSignOut={handleSignOut}
              sheetData={sheetData}
              isLoadingSheet={isLoadingSheet}
              sheetError={sheetError}
              mapping={mapping}
              onChangeMapping={setMapping}
              onConnectSpreadsheet={handleConnectSpreadsheet}
              onCreateSpreadsheet={handleCreateSpreadsheet}
              onSelectTab={handleSelectTab}
              onRefreshSheet={handleRefreshSheet}
              onDisconnectSheet={handleDisconnectSheet}
              onSelectGuestRow={handleSelectGuestRow}
              onEditGuestRow={(rowIdx) => {
                handleSelectGuestRow(rowIdx);
                setSheetGuestModalOpen(true);
              }}
              onRequestSaveCurrentGuest={() => setConfirmSaveOpen(true)}
              selectedRowNumber={guest.rowNumber}
              selectedBatchIndices={selectedBatchIndices}
              onChangeBatchIndices={setSelectedBatchIndices}
              onBatchPrint={handleBatchPrint}
              onRequestCancelRow={(rowIdx) => requestSheetCancelAction(rowIdx, true)}
              onRequestRestoreRow={(rowIdx) =>
                requestSheetCancelAction(rowIdx, false)
              }
              onSaveLocal={handleSaveAllLocal}
              justSaved={justSaved}
            />
          )}
        </aside>

        {/* Right Live A4 Document Preview */}
        <section className="flex-1 overflow-auto bg-[#E8EAEE] p-4 sm:p-6 lg:p-8 print-only-container">
          {/* Preview Toolbar: Pre-Print Language Switcher & Zoom */}
          <div
            className={`mx-auto mb-4 flex ${
              documentMode === 'dailySheet' && dailyOrientation === 'landscape'
                ? 'max-w-[297mm]'
                : 'max-w-[210mm]'
            } flex-wrap items-center justify-between gap-3 no-print`}
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600">
              <span className="font-medium text-slate-800">
                {activeBatchList
                  ? `ชุดพิมพ์หลายรายการ (${activeBatchList.length} ใบ)`
                  : documentMode === 'dailySheet' &&
                    dailyOrientation === 'landscape'
                  ? 'เอกสารแนวนอน A4'
                  : 'เอกสารแนวตั้ง A4'}
              </span>
              <span aria-hidden="true">·</span>
              <span className="font-mono-tabular">
                {documentMode === 'dailySheet' && dailyOrientation === 'landscape'
                  ? '297 × 210 mm'
                  : '210 × 297 mm'}
              </span>
              {activeBatchList && (
                <button
                  type="button"
                  onClick={() => setBatchGuests(null)}
                  className="ml-1 inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 hover:bg-slate-100"
                >
                  <X className="h-3 w-3" />
                  กลับสู่ใบเดี่ยว
                </button>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Document Type Switcher */}
              <div
                className="flex items-center gap-0.5 rounded-md border border-slate-300 bg-white p-0.5"
                role="group"
                aria-label="ประเภทเอกสาร"
              >
                {(
                  [
                    { id: 'registration', label: 'Registration' },
                    { id: 'confirmation', label: 'Confirmation' },
                    { id: 'invoice', label: 'Invoice' },
                    { id: 'dailySheet', label: 'Check-In / Out' },
                  ] as const
                ).map((modeItem) => (
                  <button
                    key={modeItem.id}
                    type="button"
                    onClick={() => {
                      setDocumentMode(modeItem.id);
                      if (modeItem.id === 'dailySheet') {
                        setBatchGuests(null);
                        if (dailyOrientation === 'landscape' && previewZoom > 80) {
                          setPreviewZoom(65);
                        }
                      }
                      if (
                        activeTab === 'guest' ||
                        activeTab === 'confirmation' ||
                        activeTab === 'invoice' ||
                        activeTab === 'dailySheet'
                      ) {
                        setActiveTab(
                          modeItem.id === 'registration' ? 'guest' : modeItem.id
                        );
                      }
                    }}
                    className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                      documentMode === modeItem.id
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {modeItem.label}
                  </button>
                ))}
              </div>

              {/* Language Selector Before Printing (hidden for fixed Daily Check-In/Out sheet) */}
              {documentMode !== 'dailySheet' && (
                <div
                  className="flex items-center gap-0.5 rounded-md border border-slate-300 bg-white p-0.5"
                  role="group"
                  aria-label="เลือกภาษาเอกสารก่อนพิมพ์"
                >
                  {(
                    [
                      { id: 'bilingual', label: 'ไทย / EN' },
                      { id: 'th', label: 'ภาษาไทย' },
                      { id: 'en', label: 'English' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => handleLanguageChange(item.id)}
                      className={`rounded px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                        hotelSettings.languageMode === item.id
                          ? 'bg-slate-900 text-white'
                          : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              )}

              {/* Direct PDF Download Button */}
              <button
                type="button"
                onClick={() => handleExportPdf(false)}
                disabled={isExportingPdf || isRegistrationBlockedByCancel}
                className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 whitespace-nowrap"
              >
                <FileDown className="h-3.5 w-3.5" />
                {isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF'}
              </button>

              {/* Zoom Selector */}
              <div className="flex items-center gap-0.5 rounded-md border border-slate-300 bg-white p-0.5">
                {[50, 65, 80, 95, 100].map((z) => (
                  <button
                    key={z}
                    type="button"
                    onClick={() => setPreviewZoom(z)}
                    className={`rounded px-2 py-1 text-xs font-mono-tabular transition-colors whitespace-nowrap ${
                      previewZoom === z
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                    }`}
                  >
                    {z}%
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Scaled A4 Sheet Container (Single, Daily Sheet, or Batch) */}
          {activeBatchList ? (
            <div className="flex flex-col items-center gap-6 print-sheet-stack">
              {activeBatchList.map((batchGuest, idx) => (
                <div
                  key={`${batchGuest.id}-${idx}`}
                  className="a4-sheet-wrapper origin-top transition-transform duration-150"
                  style={{
                    transform: `scale(${previewZoom / 100})`,
                    marginBottom:
                      previewZoom < 100
                        ? `calc((${previewZoom / 100} - 1) * 297mm)`
                        : '0px',
                  }}
                >
                  <PrintableRegistrationCard
                    guest={batchGuest}
                    settings={hotelSettings}
                    documentMode={documentMode}
                    cardRef={(el) => {
                      batchCardRefs.current[idx] = el;
                    }}
                  />
                </div>
              ))}
            </div>
          ) : (
            <div className="flex justify-center print-sheet-stack">
              <div
                className="a4-sheet-wrapper origin-top transition-transform duration-150"
                style={{
                  transform: `scale(${previewZoom / 100})`,
                  marginBottom:
                    previewZoom < 100
                      ? `calc((${previewZoom / 100} - 1) * ${
                          documentMode === 'dailySheet' &&
                          dailyOrientation === 'landscape'
                            ? '210mm'
                            : '297mm'
                        })`
                      : '0px',
                }}
              >
                {documentMode === 'dailySheet' ? (
                  <PrintableDailySheet
                    settings={hotelSettings}
                    selectedDate={dailyDate}
                    dateFormat={dailyDateFormat}
                    orientation={dailyOrientation}
                    sizeMode={dailySizeMode}
                    useHotelLogo={dailyUseHotelLogo}
                    minRows={dailyMinRows}
                    checkIns={activeDailyCheckIns}
                    checkOuts={activeDailyCheckOuts}
                    showIncomeTable={dailyShowIncomeTable}
                    incomeRows={dailyIncomeRows}
                    checkInNameFontSize={dailyCheckInNameFontSize}
                    cardRef={cardRef}
                  />
                ) : isRegistrationBlockedByCancel ? (
                  <div className="a4-sheet mx-auto border border-rose-200 bg-white p-12 shadow-md flex flex-col items-center justify-center text-center">
                    <div className="max-w-md space-y-4">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full border border-rose-200 bg-rose-50 text-rose-600">
                        <Ban className="h-7 w-7" />
                      </div>
                      <div className="space-y-1.5">
                        <span className="inline-block rounded border border-rose-300 bg-rose-100 px-3 py-1 text-xs font-bold text-rose-600">
                          สถานะ: Cancel (ยกเลิกการจอง)
                        </span>
                        <h3 className="pt-2 text-lg font-bold text-slate-900">
                          ไม่แสดงในหน้าปริ้น Registration Card
                        </h3>
                        <p className="text-sm leading-relaxed text-slate-600">
                          การจองนี้ถูกระบุว่า <strong className="text-rose-600">Cancel / ยกเลิกแล้ว</strong> ระบบจึงซ่อนแบบฟอร์มลงทะเบียนสำหรับพิมพ์ (ข้อมูลยังคงค้นหาได้ตามปกติ และขึ้นว่า &ldquo;ยกเลิก&rdquo; เป็นตัวสีแดงใน Google Sheets)
                        </p>
                      </div>

                      <div className="rounded-lg border border-rose-200 bg-rose-50/60 p-4 text-left text-xs space-y-2">
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">หมายเลขการจอง:</span>
                          <span className="font-mono-tabular font-bold text-slate-900">
                            {guest.bookingRef || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">ชื่อผู้เข้าพัก:</span>
                          <span className="font-semibold text-slate-900">
                            {guest.guestName || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">ห้องพัก / OTA:</span>
                          <span className="font-mono-tabular text-slate-900">
                            {guest.roomNumber || '—'} · {guest.otaChannel || '—'}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4">
                          <span className="text-slate-500">วันเข้าพัก:</span>
                          <span className="font-mono-tabular text-slate-900">
                            {formatDisplayDate(guest.checkInDate)} →{' '}
                            {formatDisplayDate(guest.checkOutDate)}
                          </span>
                        </div>
                        <div className="flex justify-between gap-4 border-t border-rose-200 pt-2">
                          <span className="text-slate-500">สถานะการจอง:</span>
                          <span className="font-bold text-rose-600">Cancel (ยกเลิก)</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : (
                  <PrintableRegistrationCard
                    guest={guest}
                    settings={hotelSettings}
                    documentMode={documentMode}
                    cardRef={cardRef}
                  />
                )}
              </div>
            </div>
          )}
        </section>
      </main>

      {/* Digital Signature Pad Modal */}
      <SignaturePadModal
        open={signatureModalOpen}
        initialDataUrl={guest.signatureDataUrl}
        onSave={(dataUrl) => setGuest((prev) => ({ ...prev, signatureDataUrl: dataUrl }))}
        onClose={() => setSignatureModalOpen(false)}
      />

      {/* Separate Guest Editor Modal when editing directly from Google Sheets tab */}
      {sheetGuestModalOpen && activeTab === 'sheets' && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/45 p-3 sm:p-6 no-print"
          role="dialog"
          aria-modal="true"
          aria-label="แก้ไขข้อมูลผู้เข้าพักจาก Google Sheets"
          onClick={() => setSheetGuestModalOpen(false)}
        >
          <div
            className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-semibold text-slate-900">
                    แก้ไขข้อมูลผู้เข้าพัก (Google Sheets)
                  </h3>
                  {guest.rowNumber && (
                    <span className="rounded border border-slate-300 bg-white px-2 py-0.5 text-[11px] font-mono-tabular font-medium text-slate-700">
                      แถวที่ {guest.rowNumber}
                    </span>
                  )}
                  {isCurrentGuestCancelled && (
                    <span className="rounded border border-rose-300 bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-600">
                      Cancel (ยกเลิก)
                    </span>
                  )}
                </div>
                <p className="mt-0.5 text-xs text-slate-500 truncate">
                  {guest.guestName || 'ผู้เข้าพัก'}{' '}
                  {guest.bookingRef ? `· #${guest.bookingRef}` : ''}
                </p>
              </div>

              <div className="flex items-center gap-2 shrink-0">
                {!isRegistrationBlockedByCancel && (
                  <button
                    type="button"
                    onClick={handlePrint}
                    disabled={isExportingPdf}
                    className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    พิมพ์เอกสาร
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setSheetGuestModalOpen(false)}
                  className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
                >
                  <X className="h-3.5 w-3.5" />
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 py-5 sm:px-6">
              <GuestEditorPanel
                guest={guest}
                documentMode={documentMode}
                languageMode={hotelSettings.languageMode}
                savedDefaultNonRefundableText={hotelSettings.defaultNonRefundableText}
                onResetNonRefundableDefault={handleResetNonRefundableDefault}
                onChange={handleGuestChange}
                onResetGuest={() => {
                  setGuest(createDefaultGuest());
                  setSheetGuestModalOpen(false);
                }}
                onSaveLocal={handleSaveAllLocal}
                justSaved={justSaved}
                onOpenSignaturePad={() => setSignatureModalOpen(true)}
                isSheetConnected={Boolean(hasToken && sheetData)}
                onRequestSaveToSheet={() => setConfirmSaveOpen(true)}
                onRequestCancelCurrentGuest={
                  guest.rowNumber
                    ? () => requestSheetCancelAction((guest.rowNumber ?? 2) - 2, true)
                    : undefined
                }
                onRequestRestoreCurrentGuest={
                  guest.rowNumber
                    ? () => requestSheetCancelAction((guest.rowNumber ?? 2) - 2, false)
                    : undefined
                }
                onOpenHotelSection={(sectionId) => {
                  setSheetGuestModalOpen(false);
                  setActiveTab('hotel');
                  window.setTimeout(() => {
                    const target = document.getElementById(sectionId);
                    target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  }, 60);
                }}
              />
            </div>
          </div>
        </div>
      )}

      {/* Explicit Confirmation Modal Before Writing to Google Sheets */}
      <ConfirmDialog
        open={confirmSaveOpen}
        title={
          guest.rowNumber
            ? `ยืนยันการอัปเดตข้อมูลแถวที่ ${guest.rowNumber} ใน Google Sheets?`
            : 'ยืนยันการเพิ่มข้อมูลผู้เข้าพักลง Google Sheets?'
        }
        description={
          guest.rowNumber
            ? 'ระบบจะเขียนทับข้อมูลแถวเดิมในไฟล์ Google Sheets ของคุณด้วยข้อมูลปัจจุบัน'
            : 'ระบบจะเพิ่มแถวข้อมูลผู้เข้าพักรายใหม่ต่อท้ายตารางใน Google Sheets ของคุณ'
        }
        details={[
          {
            label: 'ไฟล์สเปรดชีต',
            value: sheetData?.spreadsheetTitle || '—',
          },
          {
            label: 'แท็บชีต',
            value: sheetData?.selectedTab || '—',
          },
          {
            label: 'ชื่อผู้เข้าพัก',
            value: guest.guestName || '(ยังไม่ระบุชื่อ)',
          },
          {
            label: 'ห้องพัก / OTA',
            value: `${guest.roomNumber || '—'} · ${guest.otaChannel || '—'}`,
          },
          {
            label: 'วันเข้าพัก',
            value: `${formatDisplayDate(guest.checkInDate)} → ${formatDisplayDate(
              guest.checkOutDate
            )}`,
          },
        ]}
        confirmLabel={guest.rowNumber ? 'ยืนยันอัปเดตข้อมูล' : 'ยืนยันบันทึกลงชีต'}
        isBusy={isSavingToSheet}
        onConfirm={handleConfirmSaveToSheet}
        onCancel={() => setConfirmSaveOpen(false)}
      />

      {/* Explicit Confirmation Modal Before Marking Cancel / Restore in Google Sheets */}
      <ConfirmDialog
        open={Boolean(confirmCancelAction)}
        tone={confirmCancelAction?.cancelled ? 'danger' : 'default'}
        title={
          confirmCancelAction?.cancelled
            ? `ยืนยันยกเลิกการจองแถวที่ ${confirmCancelAction.rowNumber} ใน Google Sheets?`
            : `ยืนยันคืนสถานะปกติแถวที่ ${confirmCancelAction?.rowNumber} ใน Google Sheets?`
        }
        description={
          confirmCancelAction?.cancelled
            ? 'ระบบจะไม่ลบแถวข้อมูลนี้ แต่จะเขียนคำว่า "ยกเลิก" เป็นตัวอักษรสีแดงลงใน Google Sheets และไม่แสดงรายการนี้ในหน้าปริ้น Registration Card'
            : 'ระบบจะล้างสถานะ "ยกเลิก" ใน Google Sheets เพื่อให้รายการนี้กลับมาใช้งานและพิมพ์ Registration Card ได้ตามปกติ'
        }
        details={
          confirmCancelAction
            ? [
                {
                  label: 'หมายเลขการจอง',
                  value: confirmCancelAction.bookingRef || '—',
                },
                {
                  label: 'ชื่อผู้เข้าพัก',
                  value: confirmCancelAction.guestName || '—',
                },
                {
                  label: 'ห้องพัก',
                  value: confirmCancelAction.roomNumber || '—',
                },
                {
                  label: 'วันเข้าพัก',
                  value: `${formatDisplayDate(
                    confirmCancelAction.checkInDate
                  )} → ${formatDisplayDate(confirmCancelAction.checkOutDate)}`,
                },
                {
                  label: 'ผลใน Google Sheets',
                  value: confirmCancelAction.cancelled
                    ? 'บันทึก "ยกเลิก" ตัวสีแดง (ไม่ลบข้อมูล)'
                    : 'คืนสถานะปกติ',
                },
              ]
            : undefined
        }
        confirmLabel={
          confirmCancelAction?.cancelled
            ? 'ยืนยันยกเลิกการจอง (Cancel)'
            : 'ยืนยันคืนสถานะปกติ'
        }
        cancelLabel="ปิดหน้าต่าง"
        isBusy={isUpdatingCancelStatus}
        onConfirm={handleConfirmCancelStatus}
        onCancel={() => setConfirmCancelAction(null)}
      />

      {/* Print Fallback Modal when Embedded Preview Blocks window.print() */}
      <PrintFallbackModal
        open={printModalOpen}
        appUrl={`${window.location.origin}${window.location.pathname}`}
        isExportingPdf={isExportingPdf}
        onDownloadPdf={() => handleExportPdf(false)}
        onClose={() => setPrintModalOpen(false)}
      />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          className="fixed bottom-5 right-5 z-50 rounded-md bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg no-print"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
