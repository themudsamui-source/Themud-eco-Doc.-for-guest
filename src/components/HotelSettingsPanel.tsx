import React, { useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  BookmarkPlus,
  Check,
  Copy,
  Download,
  ImagePlus,
  LayoutTemplate,
  Plus,
  RotateCcw,
  Save,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  CustomInfoItem,
  HotelPolicyItem,
  HotelSettings,
  LanguageMode,
  PolicyTemplate,
} from '../types/registration';
import {
  BUILTIN_POLICY_TEMPLATES,
  cloneDefaultHotelSettings,
  DEFAULT_CONFIRMATION_RULES,
  DEFAULT_HOTEL_SETTINGS,
} from '../lib/defaults';

interface HotelSettingsPanelProps {
  settings: HotelSettings;
  onChange: (updated: HotelSettings) => void;
  savedTemplates: PolicyTemplate[];
  onSaveTemplate: (name: string) => void;
  onApplyTemplate: (template: PolicyTemplate) => void;
  onDeleteTemplate: (templateId: string) => void;
  onResetAllSettings?: () => void;
  onNotify?: (message: string) => void;
  onSaveLocal?: () => void;
  justSaved?: boolean;
}

const FONT_SCALE_OPTIONS = [
  { value: 90, label: 'กะทัดรัด (90%)' },
  { value: 95, label: 'เล็ก (95%)' },
  { value: 100, label: 'มาตรฐาน (100%)' },
  { value: 105, label: 'กลาง (105%)' },
  { value: 110, label: 'ใหญ่ (110%)' },
  { value: 115, label: 'ใหญ่พิเศษ (115%)' },
  { value: 120, label: 'ใหญ่มาก (120%)' },
];

export const HotelSettingsPanel: React.FC<HotelSettingsPanelProps> = ({
  settings,
  onChange,
  savedTemplates,
  onSaveTemplate,
  onApplyTemplate,
  onDeleteTemplate,
  onResetAllSettings,
  onNotify,
  onSaveLocal,
  justSaved = false,
}) => {
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const importConfigInputRef = useRef<HTMLInputElement | null>(null);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [appliedTemplateId, setAppliedTemplateId] = useState<string | null>(null);
  const [copiedConfig, setCopiedConfig] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [showSectionTitles, setShowSectionTitles] = useState(false);
  const [restoredKey, setRestoredKey] = useState<
    'customInfo' | 'policies' | 'confirmation' | 'invoice' | 'all' | null
  >(null);

  const markRestored = (
    key: 'customInfo' | 'policies' | 'confirmation' | 'invoice' | 'all',
    toastText: string
  ) => {
    setRestoredKey(key);
    onNotify?.(toastText);
    window.setTimeout(() => {
      setRestoredKey((prev) => (prev === key ? null : prev));
    }, 2200);
  };

  const update = <K extends keyof HotelSettings>(key: K, val: HotelSettings[K]) => {
    onChange({ ...settings, [key]: val });
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      if (file.type === 'image/svg+xml') {
        update('logoDataUrl', result);
        return;
      }
      const img = new Image();
      img.onload = () => {
        const maxDim = 480;
        let { width, height } = img;
        if (width > maxDim || height > maxDim) {
          const scale = Math.min(maxDim / width, maxDim / height);
          width = Math.round(width * scale);
          height = Math.round(height * scale);
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height);
          update('logoDataUrl', canvas.toDataURL('image/png'));
        } else {
          update('logoDataUrl', result);
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const handleCreateTemplate = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTemplateName.trim();
    if (!trimmed) return;
    onSaveTemplate(trimmed);
    setNewTemplateName('');
  };

  const handleUseTemplate = (tpl: PolicyTemplate) => {
    onApplyTemplate(tpl);
    setAppliedTemplateId(tpl.id);
    window.setTimeout(() => {
      setAppliedTemplateId((prev) => (prev === tpl.id ? null : prev));
    }, 1800);
  };

  const addCustomInfo = () => {
    const item: CustomInfoItem = {
      id: `info-${Date.now()}`,
      label: '',
      labelEn: '',
      value: '',
      valueEn: '',
    };
    update('customInfoItems', [...settings.customInfoItems, item]);
  };

  const updateCustomInfo = (id: string, patch: Partial<CustomInfoItem>) => {
    update(
      'customInfoItems',
      settings.customInfoItems.map((item) =>
        item.id === id ? { ...item, ...patch } : item
      )
    );
  };

  const removeCustomInfo = (id: string) => {
    update(
      'customInfoItems',
      settings.customInfoItems.filter((item) => item.id !== id)
    );
  };

  const moveCustomInfo = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= settings.customInfoItems.length) return;
    const copy = [...settings.customInfoItems];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    update('customInfoItems', copy);
  };

  const restoreDefaultCustomInfo = () => {
    const fresh = cloneDefaultHotelSettings();
    onChange({
      ...settings,
      customInfoTitle: fresh.customInfoTitle,
      customInfoTitleEn: fresh.customInfoTitleEn,
      customInfoItems: fresh.customInfoItems,
    });
    markRestored('customInfo', 'คืนค่าหัวข้อ Hotel Information & Services เป็นค่าเริ่มต้นแล้ว');
  };

  const addPolicy = () => {
    const item: HotelPolicyItem = {
      id: `pol-${Date.now()}`,
      title: '',
      titleEn: '',
      description: '',
      descriptionEn: '',
    };
    update('policies', [...settings.policies, item]);
  };

  const updatePolicy = (id: string, patch: Partial<HotelPolicyItem>) => {
    update(
      'policies',
      settings.policies.map((pol) => (pol.id === id ? { ...pol, ...patch } : pol))
    );
  };

  const removePolicy = (id: string) => {
    update(
      'policies',
      settings.policies.filter((pol) => pol.id !== id)
    );
  };

  const movePolicy = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= settings.policies.length) return;
    const copy = [...settings.policies];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    update('policies', copy);
  };

  const restoreDefaultPolicies = () => {
    const fresh = cloneDefaultHotelSettings();
    onChange({
      ...settings,
      customInfoTitle: fresh.customInfoTitle,
      customInfoTitleEn: fresh.customInfoTitleEn,
      customInfoItems: fresh.customInfoItems,
      policiesTitle: fresh.policiesTitle,
      policiesTitleEn: fresh.policiesTitleEn,
      policies: fresh.policies,
      acknowledgementText: fresh.acknowledgementText,
      acknowledgementTextEn: fresh.acknowledgementTextEn,
    });
    markRestored('policies', 'คืนค่าข้อมูลเพิ่มเติมและกฎ 10 ข้อเป็นค่าเริ่มต้นแล้ว');
  };

  const activeConfirmationRules =
    settings.confirmationRules !== undefined
      ? settings.confirmationRules
      : DEFAULT_CONFIRMATION_RULES;

  const addConfirmationRule = () => {
    const item: HotelPolicyItem = {
      id: `conf-${Date.now()}`,
      title: '',
      titleEn: '',
      description: '',
      descriptionEn: '',
    };
    update('confirmationRules', [...activeConfirmationRules, item]);
  };

  const updateConfirmationRule = (id: string, patch: Partial<HotelPolicyItem>) => {
    update(
      'confirmationRules',
      activeConfirmationRules.map((rule) =>
        rule.id === id ? { ...rule, ...patch } : rule
      )
    );
  };

  const removeConfirmationRule = (id: string) => {
    update(
      'confirmationRules',
      activeConfirmationRules.filter((rule) => rule.id !== id)
    );
  };

  const moveConfirmationRule = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= activeConfirmationRules.length) return;
    const copy = [...activeConfirmationRules];
    const [removed] = copy.splice(index, 1);
    copy.splice(target, 0, removed);
    update('confirmationRules', copy);
  };

  const restoreDefaultConfirmationRules = () => {
    const fresh = cloneDefaultHotelSettings();
    onChange({
      ...settings,
      confirmationTitle: fresh.confirmationTitle,
      confirmationSubtitle: fresh.confirmationSubtitle,
      confirmationRulesTitle: fresh.confirmationRulesTitle,
      confirmationRulesTitleEn: fresh.confirmationRulesTitleEn,
      confirmationRules: fresh.confirmationRules,
      confirmationFooterNote: fresh.confirmationFooterNote,
      confirmationFooterNoteEn: fresh.confirmationFooterNoteEn,
      footerContactLine: fresh.footerContactLine,
    });
    markRestored('confirmation', 'คืนค่าเงื่อนไข Reservation Confirmation เป็นค่าเริ่มต้นแล้ว');
  };

  const allTemplates = [...savedTemplates, ...BUILTIN_POLICY_TEMPLATES];

  return (
    <div className="space-y-6 pb-8">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            โลโก้ ฟอนต์ เทมเพลตนโยบาย และหัวกระดาษ
          </h2>
          <p className="mt-0.5 text-xs text-slate-500">
            รองรับข้อมูลทั้งภาษาไทยและภาษาอังกฤษ สามารถสลับภาษาได้ทันทีก่อนพิมพ์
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

      {/* Section 1: Hotel Logo & Placement */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-semibold text-slate-900">
          01. โลโก้โรงแรมและการจัดวาง (Logo & Placement)
        </h3>

        <input
          ref={logoInputRef}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/svg+xml"
          onChange={handleLogoUpload}
          className="hidden"
        />

        <div className="flex flex-wrap items-center gap-3 rounded-md border border-slate-200 bg-slate-50 p-3.5">
          {settings.logoDataUrl ? (
            <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded border border-slate-200 bg-white p-1.5">
              <img
                src={settings.logoDataUrl}
                alt="Hotel Logo"
                className="max-h-full max-w-full object-contain"
                referrerPolicy="no-referrer"
              />
            </div>
          ) : (
            <div className="flex h-16 w-24 shrink-0 items-center justify-center rounded border border-dashed border-slate-300 bg-white text-[11px] text-slate-400 text-center px-2">
              ยังไม่มีโลโก้
            </div>
          )}

          <div className="flex-1 min-w-[180px] space-y-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
              >
                <ImagePlus className="h-3.5 w-3.5" />
                {settings.logoDataUrl ? 'เปลี่ยนโลโก้' : 'อัปโหลดโลโก้'}
              </button>
              {settings.logoDataUrl && (
                <button
                  type="button"
                  onClick={() => update('logoDataUrl', '')}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-300 bg-white px-2.5 py-1.5 text-xs font-medium text-rose-700 hover:bg-rose-50 whitespace-nowrap"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  ลบโลโก้
                </button>
              )}
            </div>
            <p className="text-[11px] text-slate-500">
              รองรับไฟล์ PNG, JPG, WEBP, SVG (แนะนำโลโก้พื้นหลังโปร่งใส)
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1">
              ตำแหน่งโลโก้บนหัวเอกสาร
            </span>
            <div className="flex rounded-md border border-slate-300 bg-slate-50 p-0.5">
              {(
                [
                  { id: 'left', label: 'ซ้าย' },
                  { id: 'center', label: 'กึ่งกลาง' },
                  { id: 'right', label: 'ขวา' },
                ] as const
              ).map((pos) => (
                <button
                  key={pos.id}
                  type="button"
                  onClick={() => update('logoAlignment', pos.id)}
                  className={`flex-1 rounded py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                    settings.logoAlignment === pos.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {pos.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <span>ขนาดความสูงโลโก้</span>
              <span className="font-mono-tabular text-slate-600">{settings.logoSizePx}px</span>
            </div>
            <input
              type="range"
              min={40}
              max={120}
              step={2}
              value={settings.logoSizePx}
              onChange={(e) => update('logoSizePx', Number(e.target.value))}
              className="mt-2 w-full accent-slate-900"
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 2: Typography & Font Size Controls */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-semibold text-slate-900">
          02. ปรับขนาดฟอนต์เอกสาร (Typography & Sizing)
        </h3>

        <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
          <div>
            <span className="block text-xs font-medium text-slate-700 mb-1">
              ขนาดตัวอักษรเนื้อหาเอกสาร
            </span>
            <select
              value={settings.fontScale}
              onChange={(e) => update('fontScale', Number(e.target.value))}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              {FONT_SCALE_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <div className="flex justify-between text-xs font-medium text-slate-700 mb-1">
              <span>ขนาดชื่อหัวข้อโรงแรม</span>
              <span className="font-mono-tabular text-slate-600">
                {settings.hotelNameSizePx}px
              </span>
            </div>
            <input
              type="range"
              min={16}
              max={30}
              step={1}
              value={settings.hotelNameSizePx}
              onChange={(e) => update('hotelNameSizePx', Number(e.target.value))}
              className="mt-2 w-full accent-slate-900"
            />
          </div>
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 3: Hotel Identity & Document Format */}
      <section className="space-y-3.5">
        <h3 className="text-sm font-semibold text-slate-900">
          03. ข้อมูลโรงแรมและภาษาเอกสาร
        </h3>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อโรงแรม (English / หลัก)
            </label>
            <input
              type="text"
              value={settings.hotelName}
              onChange={(e) => update('hotelName', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อภาษาไทย / ชื่อรอง
            </label>
            <input
              type="text"
              value={settings.hotelSubtitle}
              onChange={(e) => update('hotelSubtitle', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ที่อยู่โรงแรม (ภาษาไทย)
            </label>
            <input
              type="text"
              value={settings.address}
              onChange={(e) => update('address', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Hotel Address (English)
            </label>
            <input
              type="text"
              value={settings.addressEn || ''}
              onChange={(e) => update('addressEn', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เบอร์โทรศัพท์โรงแรม
            </label>
            <input
              type="text"
              value={settings.phone}
              onChange={(e) => update('phone', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              อีเมลโรงแรม
            </label>
            <input
              type="text"
              value={settings.email}
              onChange={(e) => update('email', e.target.value)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เว็บไซต์ (ไม่บังคับ — เว้นว่างไว้หากไม่ต้องการแสดง)
            </label>
            <input
              type="text"
              value={settings.website}
              onChange={(e) => update('website', e.target.value)}
              placeholder="เว้นว่างไว้หากไม่ต้องการแสดงบนเอกสาร"
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ภาษาที่แสดงบนใบลงทะเบียน
            </label>
            <select
              value={settings.languageMode}
              onChange={(e) => update('languageMode', e.target.value as LanguageMode)}
              className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-slate-900 focus:outline-none"
            >
              <option value="bilingual">สองภาษา (ไทย / English)</option>
              <option value="th">ภาษาไทยล้วน (Thai Only)</option>
              <option value="en">ภาษาอังกฤษล้วน (English Only)</option>
            </select>
          </div>
          <div className="flex flex-col justify-end gap-2 pb-1">
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showPassportField}
                onChange={(e) => update('showPassportField', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              แสดงช่องเลขบัตรประชาชน / พาสปอร์ต
            </label>
            <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={settings.showStaffVerifyLine}
                onChange={(e) => update('showStaffVerifyLine', e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-slate-900"
              />
              แสดงช่องลงชื่อพนักงานต้อนรับ (Front Desk)
            </label>
          </div>
        </div>

        {/* Editable Document Names & Section Headings */}
        <div className="rounded-md border border-slate-200 bg-slate-50/70 p-3 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <p className="text-xs font-semibold text-slate-800">
                ปรับชื่อเอกสารและหัวข้อส่วนต่าง ๆ บนกระดาษ
              </p>
              <p className="text-[11px] text-slate-500">
                เช่น GUEST REGISTRATION CARD, GUEST INFORMATION, STAY &amp; RESERVATION DETAILS
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowSectionTitles((prev) => !prev)}
              className="rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 whitespace-nowrap shrink-0"
            >
              {showSectionTitles ? 'ซ่อนหัวข้อ' : 'แก้ไขหัวข้อ'}
            </button>
          </div>

          {showSectionTitles && (
            <div className="space-y-2.5 border-t border-slate-200 pt-2.5">
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Registration (EN)
                  </label>
                  <input
                    type="text"
                    value={settings.documentTitle}
                    onChange={(e) => update('documentTitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Registration (ไทย)
                  </label>
                  <input
                    type="text"
                    value={settings.documentSubtitle}
                    onChange={(e) => update('documentSubtitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Confirmation (EN)
                  </label>
                  <input
                    type="text"
                    value={settings.confirmationTitle ?? 'RESERVATION CONFIRMATION'}
                    onChange={(e) => update('confirmationTitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Confirmation (ไทย)
                  </label>
                  <input
                    type="text"
                    value={settings.confirmationSubtitle ?? 'ใบยืนยันการจองห้องพัก'}
                    onChange={(e) => update('confirmationSubtitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Invoice (EN)
                  </label>
                  <input
                    type="text"
                    value={settings.invoiceTitle ?? 'INVOICE'}
                    onChange={(e) => update('invoiceTitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวเอกสาร Invoice (ไทย)
                  </label>
                  <input
                    type="text"
                    value={settings.invoiceSubtitle ?? 'ใบแจ้งหนี้ / ใบเรียกเก็บเงิน'}
                    onChange={(e) => update('invoiceSubtitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวข้อข้อมูลผู้เข้าพัก (ไทย)
                  </label>
                  <input
                    type="text"
                    value={settings.guestInfoSectionTitle ?? 'ข้อมูลผู้เข้าพัก'}
                    onChange={(e) => update('guestInfoSectionTitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Guest Info Section (EN)
                  </label>
                  <input
                    type="text"
                    value={settings.guestInfoSectionTitleEn ?? 'Guest Information'}
                    onChange={(e) => update('guestInfoSectionTitleEn', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    หัวข้อรายละเอียดการเข้าพัก (ไทย)
                  </label>
                  <input
                    type="text"
                    value={settings.stayDetailsSectionTitle ?? 'รายละเอียดการเข้าพักและการจอง'}
                    onChange={(e) => update('stayDetailsSectionTitle', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 mb-0.5">
                    Stay Details Section (EN)
                  </label>
                  <input
                    type="text"
                    value={settings.stayDetailsSectionTitleEn ?? 'Stay & Reservation Details'}
                    onChange={(e) => update('stayDetailsSectionTitleEn', e.target.value)}
                    className="w-full rounded border border-slate-300 bg-white px-2.5 py-1.5 text-xs text-slate-900 focus:border-slate-900 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 4: Policy & Rules Template Manager */}
      <section className="space-y-3.5">
        <div className="flex items-center gap-2">
          <LayoutTemplate className="h-4 w-4 text-slate-700" />
          <h3 className="text-sm font-semibold text-slate-900">
            04. คลังเทมเพลตนโยบายและข้อมูลโรงแรม
          </h3>
        </div>
        <p className="text-xs text-slate-500">
          บันทึกชุดข้อมูลเพิ่มเติมและกฎนโยบายที่ใช้บ่อยเป็นเทมเพลต หรือเลือกสลับใช้งานได้ทันที
        </p>

        <form onSubmit={handleCreateTemplate} className="flex gap-2">
          <input
            type="text"
            value={newTemplateName}
            onChange={(e) => setNewTemplateName(e.target.value)}
            placeholder="ตั้งชื่อเทมเพลตใหม่ (เช่น กรุ๊ปทัวร์ / ลูกค้ารายเดือน)"
            className="min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-slate-900 focus:outline-none"
          />
          <button
            type="submit"
            disabled={!newTemplateName.trim()}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-2 text-xs font-medium text-white hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="h-3.5 w-3.5" />
            บันทึกเทมเพลต
          </button>
        </form>

        <div className="flex items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
          <span className="text-[11px] text-slate-600">
            ต้องการอัปเดตกฎข้อ 1–{settings.policies.length} ปัจจุบันเข้าเทมเพลต &ldquo;ของฉัน&rdquo;?
          </span>
          <button
            type="button"
            onClick={() => onSaveTemplate('ของฉัน')}
            className="inline-flex items-center gap-1 rounded border border-slate-300 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-800 hover:bg-slate-100 whitespace-nowrap shrink-0"
          >
            <BookmarkPlus className="h-3 w-3" />
            บันทึกเป็น &ldquo;ของฉัน&rdquo;
          </button>
        </div>

        <div className="divide-y divide-slate-200 rounded-md border border-slate-200 bg-white overflow-hidden">
          {allTemplates.map((tpl) => {
            const isApplied = appliedTemplateId === tpl.id;
            return (
              <div
                key={tpl.id}
                className="flex items-center justify-between gap-3 px-3 py-2.5 text-xs hover:bg-slate-50"
              >
                <div className="min-w-0 flex-1">
                  <p className="font-medium text-slate-900 truncate">{tpl.name}</p>
                  <p className="text-[11px] text-slate-500">
                    {tpl.isBuiltIn ? 'เทมเพลตเริ่มต้น' : 'เทมเพลตที่บันทึกไว้'} ·{' '}
                    {tpl.policies.length} ข้อกำหนด · {tpl.customInfoItems.length} ข้อมูลเพิ่มเติม
                  </p>
                </div>

                <div className="flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => handleUseTemplate(tpl)}
                    className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                      isApplied
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                        : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    {isApplied ? (
                      <>
                        <Check className="h-3 w-3" />
                        นำมาใช้แล้ว
                      </>
                    ) : (
                      'เลือกใช้'
                    )}
                  </button>

                  {!tpl.isBuiltIn && (
                    <button
                      type="button"
                      onClick={() => onDeleteTemplate(tpl.id)}
                      className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                      aria-label={`ลบเทมเพลต ${tpl.name}`}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 5: Free-form Custom Hotel Info Blocks (HOTEL INFORMATION & SERVICES) */}
      <section id="hotel-section-custom-info" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              05. Hotel Information &amp; Services / ข้อมูลเพิ่มเติม (ไทย / EN)
            </h3>
            <p className="text-xs text-slate-500">
              เพิ่ม แก้ไข ลบ และจัดลำดับหัวข้อย่อยได้อิสระ (เช่น เวลาเช็คอิน อาหารเช้า Wi-Fi รถรับส่ง)
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreDefaultCustomInfo}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                restoredKey === 'customInfo'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {restoredKey === 'customInfo' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  คืนค่าแล้ว
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  ค่าเริ่มต้น
                </>
              )}
            </button>
            <button
              type="button"
              onClick={addCustomInfo}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มหัวข้อ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={settings.customInfoTitle}
            onChange={(e) => update('customInfoTitle', e.target.value)}
            placeholder="หัวข้อส่วนนี้ (ภาษาไทย)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.customInfoTitleEn || ''}
            onChange={(e) => update('customInfoTitleEn', e.target.value)}
            placeholder="Section Title (English)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-2.5">
          {settings.customInfoItems.map((item, index) => (
            <div
              key={item.id}
              className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  หัวข้อที่ {index + 1}
                  {item.labelEn || item.label
                    ? ` · ${item.labelEn || item.label}`
                    : ''}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveCustomInfo(index, -1)}
                    disabled={index === 0}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนขึ้น"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveCustomInfo(index, 1)}
                    disabled={index === settings.customInfoItems.length - 1}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนลง"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeCustomInfo(item.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="ลบข้อมูลนี้"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={item.label}
                  onChange={(e) => updateCustomInfo(item.id, { label: e.target.value })}
                  placeholder="ชื่อหัวข้อ (ไทย)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={item.labelEn || ''}
                  onChange={(e) => updateCustomInfo(item.id, { labelEn: e.target.value })}
                  placeholder="Label (English)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={item.value}
                  onChange={(e) => updateCustomInfo(item.id, { value: e.target.value })}
                  placeholder="รายละเอียด (ไทย)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
                />
                <textarea
                  rows={2}
                  value={item.valueEn || ''}
                  onChange={(e) => updateCustomInfo(item.id, { valueEn: e.target.value })}
                  placeholder="Details (English)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
                />
              </div>
            </div>
          ))}
          {settings.customInfoItems.length === 0 && (
            <p className="rounded-md border border-dashed border-slate-300 py-4 text-center text-xs text-slate-400">
              ไม่มีข้อมูลเพิ่มเติม (กด &ldquo;เพิ่มหัวข้อ&rdquo; หากต้องการเพิ่มหัวข้อใหม่)
            </p>
          )}
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 6: Editable Hotel Rules & Policies (TH + EN) */}
      <section id="hotel-section-policies" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              06. Hotel Rules &amp; Policies / กฎระเบียบและนโยบาย (ไทย / EN)
            </h3>
            <p className="text-xs text-slate-500">
              เพิ่ม แก้ไข ลบ และจัดลำดับข้อกำหนดได้อิสระ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreDefaultPolicies}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                restoredKey === 'policies'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-600 hover:bg-slate-50'
              }`}
            >
              {restoredKey === 'policies' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  คืนค่าแล้ว
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  ค่าเริ่มต้น
                </>
              )}
            </button>
            <button
              type="button"
              onClick={addPolicy}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มกฎ/นโยบาย
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={settings.policiesTitle}
            onChange={(e) => update('policiesTitle', e.target.value)}
            placeholder="หัวข้อส่วนนโยบาย (ไทย)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.policiesTitleEn || ''}
            onChange={(e) => update('policiesTitleEn', e.target.value)}
            placeholder="Policies Section Title (English)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-2.5">
          {settings.policies.map((pol, index) => (
            <div
              key={pol.id}
              className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  ข้อที่ {index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => movePolicy(index, -1)}
                    disabled={index === 0}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนขึ้น"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => movePolicy(index, 1)}
                    disabled={index === settings.policies.length - 1}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนลง"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removePolicy(pol.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="ลบนโยบายนี้"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={pol.title}
                  onChange={(e) => updatePolicy(pol.id, { title: e.target.value })}
                  placeholder="ชื่อหัวข้อ (ไทย)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={pol.titleEn || ''}
                  onChange={(e) => updatePolicy(pol.id, { titleEn: e.target.value })}
                  placeholder="Policy Title (English)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>

              <textarea
                rows={2}
                value={pol.description}
                onChange={(e) => updatePolicy(pol.id, { description: e.target.value })}
                placeholder="รายละเอียดข้อกำหนด (ภาษาไทย)..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
              />
              <textarea
                rows={2}
                value={pol.descriptionEn || ''}
                onChange={(e) => updatePolicy(pol.id, { descriptionEn: e.target.value })}
                placeholder="Policy details (English)..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
              />
            </div>
          ))}
        </div>

        <div className="space-y-2">
          <label className="block text-xs font-medium text-slate-700">
            ข้อความรับทราบเงื่อนไขก่อนช่องเซ็นชื่อ (ไทย / English)
          </label>
          <textarea
            rows={2}
            value={settings.acknowledgementText}
            onChange={(e) => update('acknowledgementText', e.target.value)}
            placeholder="ข้อความภาษาไทย"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
          />
          <textarea
            rows={2}
            value={settings.acknowledgementTextEn || ''}
            onChange={(e) => update('acknowledgementTextEn', e.target.value)}
            placeholder="Acknowledgement text in English"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 7: Reservation Confirmation Rules */}
      <section id="hotel-section-confirmation" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              07. เงื่อนไขสำหรับ Reservation Confirmation
            </h3>
            <p className="text-xs text-slate-500">
              เพิ่ม แก้ไข ลบ และจัดลำดับหัวข้อเงื่อนไขในใบยืนยันการจองได้อิสระ
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={restoreDefaultConfirmationRules}
              className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                restoredKey === 'confirmation'
                  ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                  : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
              }`}
            >
              {restoredKey === 'confirmation' ? (
                <>
                  <Check className="h-3.5 w-3.5" />
                  คืนค่าแล้ว
                </>
              ) : (
                <>
                  <RotateCcw className="h-3.5 w-3.5" />
                  ค่าเริ่มต้น Confirmation
                </>
              )}
            </button>
            <button
              type="button"
              onClick={addConfirmationRule}
              className="inline-flex items-center gap-1 rounded-md bg-slate-900 px-2.5 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              เพิ่มหัวข้อ
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={settings.confirmationRulesTitle ?? 'ข้อมูลและเงื่อนไขการเข้าพัก'}
            onChange={(e) => update('confirmationRulesTitle', e.target.value)}
            placeholder="หัวข้อส่วน Confirmation (ไทย)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.confirmationRulesTitleEn ?? 'Hotel Rules & Stay Information'}
            onChange={(e) => update('confirmationRulesTitleEn', e.target.value)}
            placeholder="Confirmation Section Title (English)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-2.5">
          {activeConfirmationRules.map((rule, index) => (
            <div
              key={rule.id}
              className="rounded-md border border-slate-200 bg-white p-3 space-y-2"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-500 tabular-nums">
                  หัวข้อที่ {index + 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => moveConfirmationRule(index, -1)}
                    disabled={index === 0}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนขึ้น"
                  >
                    <ArrowUp className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => moveConfirmationRule(index, 1)}
                    disabled={index === activeConfirmationRules.length - 1}
                    className="rounded p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 disabled:opacity-30"
                    aria-label="เลื่อนลง"
                  >
                    <ArrowDown className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => removeConfirmationRule(rule.id)}
                    className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    aria-label="ลบหัวข้อนี้"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                <input
                  type="text"
                  value={rule.titleEn || ''}
                  onChange={(e) =>
                    updateConfirmationRule(rule.id, { titleEn: e.target.value })
                  }
                  placeholder="Section Title (English)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
                <input
                  type="text"
                  value={rule.title}
                  onChange={(e) =>
                    updateConfirmationRule(rule.id, { title: e.target.value })
                  }
                  placeholder="ชื่อหัวข้อ (ไทย)"
                  className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-900 focus:border-slate-900 focus:outline-none"
                />
              </div>
              <textarea
                rows={3}
                value={rule.descriptionEn || ''}
                onChange={(e) =>
                  updateConfirmationRule(rule.id, { descriptionEn: e.target.value })
                }
                placeholder="Details (English)..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
              />
              <textarea
                rows={3}
                value={rule.description}
                onChange={(e) =>
                  updateConfirmationRule(rule.id, { description: e.target.value })
                }
                placeholder="รายละเอียด (ภาษาไทย)..."
                className="w-full rounded border border-slate-300 px-2.5 py-1.5 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
              />
            </div>
          ))}
          {activeConfirmationRules.length === 0 && (
            <p className="rounded-md border border-dashed border-slate-300 py-4 text-center text-xs text-slate-400">
              ไม่มีหัวข้อเงื่อนไข Confirmation (กด &ldquo;เพิ่มหัวข้อ&rdquo; เพื่อเพิ่มใหม่)
            </p>
          )}
        </div>

        <div className="space-y-2 pt-1">
          <label className="block text-xs font-medium text-slate-700">
            ข้อความขอบคุณท้ายใบ Confirmation / Invoice และบรรทัดติดต่อ
          </label>
          <input
            type="text"
            value={
              settings.confirmationFooterNote ??
              DEFAULT_HOTEL_SETTINGS.confirmationFooterNote ??
              ''
            }
            onChange={(e) => update('confirmationFooterNote', e.target.value)}
            placeholder="ข้อความปิดท้าย (ภาษาไทย)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            value={
              settings.confirmationFooterNoteEn ??
              DEFAULT_HOTEL_SETTINGS.confirmationFooterNoteEn ??
              ''
            }
            onChange={(e) => update('confirmationFooterNoteEn', e.target.value)}
            placeholder="Closing Note (English)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700 focus:border-slate-900 focus:outline-none"
          />
          <input
            type="text"
            value={
              settings.footerContactLine ??
              DEFAULT_HOTEL_SETTINGS.footerContactLine ??
              ''
            }
            onChange={(e) => update('footerContactLine', e.target.value)}
            placeholder="บรรทัดติดต่อท้ายกระดาษ (เช่น The Mud Eco Hotel · Email · Tel)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-mono-tabular text-slate-700 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 8: Invoice Payment Instructions */}
      <section id="hotel-section-invoice" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              08. หัวข้อและข้อมูลการชำระเงินสำหรับ Invoice
            </h3>
            <p className="text-xs text-slate-500">
              แก้ไขหัวข้อตารางรายการ หัวข้อหมายเหตุ และรายละเอียดเลขบัญชีธนาคารสำหรับ Invoice
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              const fresh = cloneDefaultHotelSettings();
              onChange({
                ...settings,
                invoiceTitle: fresh.invoiceTitle,
                invoiceSubtitle: fresh.invoiceSubtitle,
                invoiceItemsTitle: fresh.invoiceItemsTitle,
                invoiceItemsTitleEn: fresh.invoiceItemsTitleEn,
                invoicePaymentTitle: fresh.invoicePaymentTitle,
                invoicePaymentTitleEn: fresh.invoicePaymentTitleEn,
                invoicePaymentNote: fresh.invoicePaymentNote,
                invoicePaymentNoteEn: fresh.invoicePaymentNoteEn,
              });
              markRestored('invoice', 'คืนค่าหมายเหตุ Invoice เป็นค่าเริ่มต้นแล้ว');
            }}
            className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              restoredKey === 'invoice'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {restoredKey === 'invoice' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                คืนค่าแล้ว
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                ค่าเริ่มต้น Invoice
              </>
            )}
          </button>
        </div>

        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <input
            type="text"
            value={settings.invoiceItemsTitle ?? 'รายการค่าห้องพักและบริการ'}
            onChange={(e) => update('invoiceItemsTitle', e.target.value)}
            placeholder="หัวข้อตารางค่าใช้จ่าย (ไทย)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.invoiceItemsTitleEn ?? 'Itemized Room & Service Charges'}
            onChange={(e) => update('invoiceItemsTitleEn', e.target.value)}
            placeholder="Itemized Section Title (English)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.invoicePaymentTitle ?? 'คำแนะนำการชำระเงินและหมายเหตุ'}
            onChange={(e) => update('invoicePaymentTitle', e.target.value)}
            placeholder="หัวข้อกล่องชำระเงิน (ไทย)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
          <input
            type="text"
            value={settings.invoicePaymentTitleEn ?? 'Payment Instructions & Terms'}
            onChange={(e) => update('invoicePaymentTitleEn', e.target.value)}
            placeholder="Payment Box Title (English)"
            className="w-full rounded-md border border-slate-200 bg-slate-50 px-3 py-1.5 text-xs font-semibold text-slate-700 focus:border-slate-900 focus:bg-white focus:outline-none"
          />
        </div>

        <div className="space-y-2">
          <textarea
            rows={2}
            value={settings.invoicePaymentNote ?? DEFAULT_HOTEL_SETTINGS.invoicePaymentNote ?? ''}
            onChange={(e) => update('invoicePaymentNote', e.target.value)}
            placeholder="คำแนะนำการชำระเงิน / เลขบัญชีธนาคาร (ภาษาไทย)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
          />
          <textarea
            rows={2}
            value={
              settings.invoicePaymentNoteEn ??
              DEFAULT_HOTEL_SETTINGS.invoicePaymentNoteEn ??
              ''
            }
            onChange={(e) => update('invoicePaymentNoteEn', e.target.value)}
            placeholder="Payment instructions / Bank transfer details (English)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-xs leading-relaxed text-slate-700 focus:border-slate-900 focus:outline-none"
          />
        </div>
      </section>

      <hr className="border-slate-200" />

      {/* Section 9: Export / Import Master Config */}
      <section className="space-y-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900">
            09. สำรอง / คัดลอกต้นฉบับการตั้งค่าและกฎทั้งหมด
          </h3>
          <p className="text-xs text-slate-500">
            หากคุณแก้ไขกฎหรืออัปโหลดโลโก้ไว้ในหน้านี้ สามารถคัดลอกส่งในแชทเพื่อให้บันทึกเข้าโค้ดต้นฉบับ GitHub หรือบันทึกเป็นไฟล์สำรองไว้ใช้งานบนเครื่องอื่นได้
          </p>
        </div>

        <input
          ref={importConfigInputRef}
          type="file"
          accept="application/json,.json"
          className="hidden"
          onChange={(e) => {
            const file = e.target.files?.[0];
            if (!file) return;
            setImportError(null);
            const reader = new FileReader();
            reader.onload = () => {
              try {
                const parsed = JSON.parse(String(reader.result || '')) as Partial<HotelSettings>;
                if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.policies)) {
                  setImportError('ไฟล์ตั้งค่าไม่ถูกต้อง กรุณาเลือกไฟล์ที่ส่งออกจากระบบนี้');
                  return;
                }
                onChange({
                  ...DEFAULT_HOTEL_SETTINGS,
                  ...parsed,
                  settingsVersion: DEFAULT_HOTEL_SETTINGS.settingsVersion,
                });
              } catch {
                setImportError('ไม่สามารถอ่านไฟล์ JSON ได้');
              }
            };
            reader.readAsText(file);
            e.target.value = '';
          }}
        />

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(JSON.stringify(settings, null, 2));
                setCopiedConfig(true);
                window.setTimeout(() => setCopiedConfig(false), 2200);
              } catch {
                setImportError('เบราว์เซอร์ไม่อนุญาตให้คัดลอก กรุณากดดาวน์โหลดไฟล์ตั้งค่าแทน');
              }
            }}
            className="inline-flex items-center gap-1.5 rounded-md bg-slate-900 px-3 py-1.5 text-xs font-medium text-white hover:bg-slate-800 whitespace-nowrap"
          >
            {copiedConfig ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            {copiedConfig ? 'คัดลอกเรียบร้อยแล้ว' : 'คัดลอกข้อมูลตั้งค่าปัจจุบัน'}
          </button>

          <button
            type="button"
            onClick={() => {
              const blob = new Blob([JSON.stringify(settings, null, 2)], {
                type: 'application/json',
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement('a');
              a.href = url;
              a.download = 'the-mud-eco-hotel-settings.json';
              a.click();
              URL.revokeObjectURL(url);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            ส่งออกไฟล์ (.json)
          </button>

          <button
            type="button"
            onClick={() => importConfigInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap"
          >
            <Upload className="h-3.5 w-3.5" />
            นำเข้าไฟล์ (.json)
          </button>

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
                  บันทึกการตั้งค่า
                </>
              )}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              if (onResetAllSettings) {
                onResetAllSettings();
              } else {
                onChange(cloneDefaultHotelSettings());
              }
              markRestored(
                'all',
                'คืนค่าข้อมูลโรงแรม โลโก้ และกฎทั้งหมดเป็นต้นฉบับเรียบร้อยแล้ว'
              );
            }}
            className={`inline-flex items-center gap-1.5 rounded-md border px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
              restoredKey === 'all'
                ? 'border-emerald-600 bg-emerald-50 text-emerald-700'
                : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'
            }`}
          >
            {restoredKey === 'all' ? (
              <>
                <Check className="h-3.5 w-3.5" />
                คืนค่าต้นฉบับเรียบร้อยแล้ว
              </>
            ) : (
              <>
                <RotateCcw className="h-3.5 w-3.5" />
                คืนค่าต้นฉบับโรงแรมทั้งหมด
              </>
            )}
          </button>
        </div>

        {importError && (
          <p className="text-xs text-rose-700">{importError}</p>
        )}
      </section>
    </div>
  );
};
