import React from 'react';
import { DocumentMode, GuestRegistration, HotelSettings } from '../types/registration';
import {
  calculateNights,
  DEFAULT_CONFIRMATION_RULES,
  formatCurrencyValue,
  formatDisplayDate,
  formatMoneyAmount,
  formatPaymentStatus,
  parseNumericAmount,
} from '../lib/defaults';

interface PrintableRegistrationCardProps {
  guest: GuestRegistration;
  settings: HotelSettings;
  documentMode?: DocumentMode;
  cardRef?: React.Ref<HTMLElement>;
}

export const PrintableRegistrationCard: React.FC<PrintableRegistrationCardProps> = ({
  guest,
  settings,
  documentMode = 'registration',
  cardRef,
}) => {
  const isConfirmation = documentMode === 'confirmation';
  const isInvoice = documentMode === 'invoice';
  const nights = calculateNights(guest.checkInDate, guest.checkOutDate);
  const lang = settings.languageMode;
  const scaleFactor = (settings.fontScale || 100) / 100;
  const titleSizePx = settings.hotelNameSizePx || 22;

  const fs = (basePx: number) => `${(basePx * scaleFactor).toFixed(2)}px`;

  const t = (th: string, en: string) => {
    if (lang === 'th') return th;
    if (lang === 'en') return en;
    return `${th} / ${en}`;
  };

  const pickPair = (th?: string, en?: string, separator = ' / ') => {
    const cleanTh = (th || '').trim();
    const cleanEn = (en || '').trim();
    if (lang === 'th') return cleanTh || cleanEn;
    if (lang === 'en') return cleanEn || cleanTh;
    if (cleanTh && cleanEn && cleanTh !== cleanEn) {
      return `${cleanTh}${separator}${cleanEn}`;
    }
    return cleanTh || cleanEn;
  };

  const nonEmptyCustomInfo = settings.customInfoItems.filter(
    (item) =>
      item.label.trim() ||
      (item.labelEn || '').trim() ||
      item.value.trim() ||
      (item.valueEn || '').trim()
  );

  const nonEmptyPolicies = settings.policies.filter(
    (pol) =>
      pol.title.trim() ||
      (pol.titleEn || '').trim() ||
      pol.description.trim() ||
      (pol.descriptionEn || '').trim()
  );

  const guestCountText =
    lang === 'en'
      ? `${guest.adults} Adult${guest.adults > 1 ? 's' : ''}${
          guest.children > 0
            ? `, ${guest.children} Child${guest.children > 1 ? 'ren' : ''}`
            : ''
        }`
      : lang === 'th'
      ? `ผู้ใหญ่ ${guest.adults} ท่าน${
          guest.children > 0 ? ` · เด็ก ${guest.children} ท่าน` : ''
        }`
      : `ผู้ใหญ่ ${guest.adults} / เด็ก ${guest.children} (${
          guest.adults + guest.children
        } Pax)`;

  const rateText = guest.roomRate.trim()
    ? `${formatCurrencyValue(guest.roomRate, guest.currency)} (${
        guest.rateType === 'per_night'
          ? t('ต่อคืน', 'Per Night')
          : t('รวมทั้งหมด', 'Total')
      })`
    : '';

  const activeDocTitleEn = isInvoice
    ? settings.invoiceTitle || 'INVOICE'
    : isConfirmation
    ? settings.confirmationTitle || 'RESERVATION CONFIRMATION'
    : settings.documentTitle;
  const activeDocTitleTh = isInvoice
    ? settings.invoiceSubtitle || 'ใบแจ้งหนี้ / ใบเรียกเก็บเงิน'
    : isConfirmation
    ? settings.confirmationSubtitle || 'ใบยืนยันการจองห้องพัก'
    : settings.documentSubtitle;

  const docTitleLabel =
    lang === 'th'
      ? activeDocTitleTh
      : lang === 'en'
      ? activeDocTitleEn
      : activeDocTitleEn;

  const confirmationRules = (
    settings.confirmationRules && settings.confirmationRules.length > 0
      ? settings.confirmationRules
      : DEFAULT_CONFIRMATION_RULES
  ).filter(
    (rule) =>
      rule.title.trim() ||
      (rule.titleEn || '').trim() ||
      rule.description.trim() ||
      (rule.descriptionEn || '').trim()
  );

  const displayAddress = pickPair(settings.address, settings.addressEn, ' · ');
  const displayCustomInfoTitle = pickPair(
    settings.customInfoTitle,
    settings.customInfoTitleEn
  );
  const displayPoliciesTitle = pickPair(
    settings.policiesTitle,
    settings.policiesTitleEn
  );
  const displayAcknowledgement = pickPair(
    settings.acknowledgementText,
    settings.acknowledgementTextEn,
    ' / '
  );
  const displayConfirmationFooter = pickPair(
    settings.confirmationFooterNote ||
      'ขอขอบคุณที่ไว้วางใจเลือกเข้าพักกับ The Mud Eco Hotel เรายินดีต้อนรับและพร้อมให้บริการท่าน',
    settings.confirmationFooterNoteEn ||
      'Thank you for choosing The Mud Eco Hotel. We look forward to welcoming you.',
    ' / '
  );
  const displayInvoicePaymentNote = pickPair(
    settings.invoicePaymentNote ||
      'กรุณาชำระเงินก่อนวันเช็คอินหรือชำระที่เคาน์เตอร์ต้อนรับ · โทร +66 62 061 2646 · อีเมล themud.reservation@gmail.com',
    settings.invoicePaymentNoteEn ||
      'Please settle payment prior to check-in or at our Front Desk · Tel: +66 62 061 2646 · Email: themud.reservation@gmail.com',
    ' / '
  );

  const activeDocNo = isInvoice
    ? guest.invoiceNo?.trim() || guest.registrationNo.replace(/^REG-/, 'INV-') || '—'
    : guest.registrationNo || '—';

  const docNoLabel = isInvoice
    ? lang === 'th'
      ? 'เลขที่ใบแจ้งหนี้: '
      : 'Invoice No: '
    : isConfirmation
    ? lang === 'th'
      ? 'เลขที่ยืนยัน: '
      : 'Conf. No: '
    : lang === 'th'
    ? 'เลขที่: '
    : 'Reg No: ';

  // Invoice Billing Calculations
  const hasRoomRate = guest.roomRate.trim() !== '';
  const roomUnitAmount = parseNumericAmount(guest.roomRate);
  const roomQty = guest.rateType === 'per_night' ? Math.max(1, nights) : 1;
  const roomLineTotal = roomUnitAmount * roomQty;
  const extraItems = (guest.invoiceItems || []).filter(
    (item) => item.description.trim() || parseNumericAmount(item.unitPrice) > 0
  );
  const extraItemsTotal = extraItems.reduce((sum, item) => {
    const qty = Math.max(1, item.quantity || 1);
    return sum + qty * parseNumericAmount(item.unitPrice);
  }, 0);
  const invoiceSubtotal = roomLineTotal + extraItemsTotal;
  const invoiceDiscount = parseNumericAmount(guest.invoiceDiscount);
  const invoiceDeposit = parseNumericAmount(guest.invoiceDepositPaid);
  const invoiceBalanceDue = Math.max(0, invoiceSubtotal - invoiceDiscount - invoiceDeposit);
  const hasAnyChargeAmount = hasRoomRate || extraItemsTotal > 0;

  const regMetaBox = (
    <div
      className="inline-block border border-slate-400 bg-slate-50 px-2.5 py-1 text-left font-mono-tabular text-slate-700"
      style={{ fontSize: fs(9.5) }}
    >
      <div>
        <span className="text-slate-700">{docNoLabel}</span>
        <span className="font-semibold text-slate-900">{activeDocNo}</span>
      </div>
      <div>
        <span className="text-slate-700">
          {lang === 'th' ? 'วันที่: ' : 'Date: '}
        </span>
        <span>{formatDisplayDate(guest.signedDate, lang)}</span>
      </div>
      {isInvoice && guest.invoiceDueDate && (
        <div>
          <span className="text-slate-700">
            {lang === 'th' ? 'ครบกำหนด: ' : 'Due: '}
          </span>
          <span>{formatDisplayDate(guest.invoiceDueDate, lang)}</span>
        </div>
      )}
    </div>
  );

  return (
    <article
      ref={cardRef}
      className="a4-sheet mx-auto flex flex-col justify-between bg-white px-[14mm] py-[11mm] text-slate-900 border border-slate-200 shadow-sm"
      aria-label="Printable Hotel Guest Registration Card"
    >
      <div className="space-y-3.5">
        {/* Document Header with Left / Center / Right Logo Alignment */}
        <header className="border-b-2 border-slate-900 pb-3">
          {settings.logoAlignment === 'center' && (
            <div className="flex flex-col items-center text-center">
              {settings.logoDataUrl && (
                <img
                  src={settings.logoDataUrl}
                  alt={settings.hotelName || 'Hotel Logo'}
                  style={{ height: `${settings.logoSizePx}px` }}
                  className="mb-2 max-w-[240px] object-contain"
                  referrerPolicy="no-referrer"
                />
              )}
              <h1
                className="font-serif-display font-bold tracking-wide text-slate-950 leading-tight"
                style={{ fontSize: `${titleSizePx}px` }}
              >
                {settings.hotelName || 'The Mud Eco Hotel'}
              </h1>
              {settings.hotelSubtitle && lang !== 'en' && (
                <p
                  className="font-medium text-slate-700 mt-0.5"
                  style={{ fontSize: fs(11) }}
                >
                  {settings.hotelSubtitle}
                </p>
              )}
              <p
                className="mt-1 text-slate-800 leading-snug max-w-[165mm]"
                style={{ fontSize: fs(9.5) }}
              >
                {[displayAddress, settings.phone, settings.email, settings.website]
                  .filter(Boolean)
                  .join('  ·  ')}
              </p>
              <div className="mt-2.5 flex w-full items-baseline justify-between border-t border-slate-200 pt-2">
                <span
                  className="font-bold tracking-wider text-slate-900 uppercase"
                  style={{ fontSize: fs(11.5) }}
                >
                  {lang === 'bilingual'
                    ? `${activeDocTitleEn}  /  ${activeDocTitleTh}`
                    : docTitleLabel}
                </span>
                <span
                  className="font-mono-tabular text-slate-800"
                  style={{ fontSize: fs(9.5) }}
                >
                  {docNoLabel}
                  <strong className="text-slate-900">{activeDocNo}</strong> ·{' '}
                  {formatDisplayDate(guest.signedDate, lang)}
                </span>
              </div>
            </div>
          )}

          {settings.logoAlignment === 'left' && (
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-start gap-3.5 min-w-0">
                {settings.logoDataUrl && (
                  <img
                    src={settings.logoDataUrl}
                    alt={settings.hotelName || 'Hotel Logo'}
                    style={{ height: `${settings.logoSizePx}px` }}
                    className="max-w-[160px] shrink-0 object-contain"
                    referrerPolicy="no-referrer"
                  />
                )}
                <div className="min-w-0">
                  <h1
                    className="font-serif-display font-bold tracking-wide text-slate-950 leading-tight"
                    style={{ fontSize: `${titleSizePx}px` }}
                  >
                    {settings.hotelName || 'The Mud Eco Hotel'}
                  </h1>
                  {settings.hotelSubtitle && lang !== 'en' && (
                    <p
                      className="font-medium text-slate-700 mt-0.5"
                      style={{ fontSize: fs(11) }}
                    >
                      {settings.hotelSubtitle}
                    </p>
                  )}
                  {displayAddress && (
                    <p
                      className="mt-1 text-slate-800 leading-snug"
                      style={{ fontSize: fs(9.5) }}
                    >
                      {displayAddress}
                    </p>
                  )}
                  <p
                    className="mt-0.5 text-slate-800 leading-snug"
                    style={{ fontSize: fs(9.5) }}
                  >
                    {[settings.phone, settings.email, settings.website]
                      .filter(Boolean)
                      .join('  ·  ')}
                  </p>
                </div>
              </div>

              <div className="shrink-0 text-right">
                <p
                  className="font-bold tracking-wider text-slate-950 uppercase"
                  style={{ fontSize: fs(12) }}
                >
                  {docTitleLabel}
                </p>
                {lang === 'bilingual' && (
                  <p
                    className="font-semibold text-slate-700"
                    style={{ fontSize: fs(11) }}
                  >
                    {activeDocTitleTh}
                  </p>
                )}
                <div className="mt-2">{regMetaBox}</div>
              </div>
            </div>
          )}

          {settings.logoAlignment === 'right' && (
            <div className="flex items-start justify-between gap-4">
              <div className="min-w-0 flex-1">
                <p
                  className="font-bold tracking-wider text-slate-950 uppercase"
                  style={{ fontSize: fs(11) }}
                >
                  {lang === 'bilingual'
                    ? `${activeDocTitleEn}  /  ${activeDocTitleTh}`
                    : docTitleLabel}
                </p>
                <h1
                  className="mt-1 font-serif-display font-bold tracking-wide text-slate-950 leading-tight"
                  style={{ fontSize: `${titleSizePx}px` }}
                >
                  {settings.hotelName || 'The Mud Eco Hotel'}
                </h1>
                {settings.hotelSubtitle && lang !== 'en' && (
                  <p
                    className="font-medium text-slate-700 mt-0.5"
                    style={{ fontSize: fs(11) }}
                  >
                    {settings.hotelSubtitle}
                  </p>
                )}
                {displayAddress && (
                  <p
                    className="mt-1 text-slate-800 leading-snug"
                    style={{ fontSize: fs(9.5) }}
                  >
                    {displayAddress}
                  </p>
                )}
                <p
                  className="mt-0.5 text-slate-800 leading-snug"
                  style={{ fontSize: fs(9.5) }}
                >
                  {[settings.phone, settings.email, settings.website]
                    .filter(Boolean)
                    .join('  ·  ')}
                </p>
              </div>

              <div className="shrink-0 flex flex-col items-end gap-2">
                {settings.logoDataUrl && (
                  <img
                    src={settings.logoDataUrl}
                    alt={settings.hotelName || 'Hotel Logo'}
                    style={{ height: `${settings.logoSizePx}px` }}
                    className="max-w-[160px] object-contain"
                    referrerPolicy="no-referrer"
                  />
                )}
                {regMetaBox}
              </div>
            </div>
          )}
        </header>

        {/* Section 1: Guest / Billed To Information */}
        <section>
          <div className="mb-1.5 flex items-center justify-between border-b border-slate-400 pb-1">
            <h2
              className="font-bold tracking-wide text-slate-900 uppercase"
              style={{ fontSize: fs(10.5) }}
            >
              {isInvoice
                ? t('เรียกเก็บเงินจาก / ข้อมูลผู้เข้าพัก', 'Billed To / Guest Information')
                : t('ข้อมูลผู้เข้าพัก', 'Guest Information')}
            </h2>
          </div>

          <div
            className="grid grid-cols-12 border border-slate-400"
            style={{ fontSize: fs(10.5) }}
          >
            <div className="col-span-12 border-b border-slate-400 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {isInvoice
                  ? t('ชื่อลูกค้า / บริษัท (Customer / Billing Name)', 'Billed To (Guest / Company)')
                  : t('ชื่อ-นามสกุลผู้เข้าพัก', 'Guest Full Name')}
              </div>
              <div
                className="mt-0.5 min-h-[18px] font-semibold text-slate-950"
                style={{ fontSize: fs(12) }}
              >
                {guest.guestName || (
                  <span className="text-slate-300 font-normal">
                    ......................................................................................................
                  </span>
                )}
              </div>
            </div>

            <div className="col-span-6 border-r border-slate-400 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('เบอร์โทรศัพท์ติดต่อ', 'Contact Phone')}
              </div>
              <div className="mt-0.5 min-h-[16px] font-mono-tabular font-medium text-slate-900">
                {guest.phone || (
                  <span className="text-slate-300 font-normal">
                    ..........................................
                  </span>
                )}
              </div>
            </div>

            <div className="col-span-6 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('อีเมล', 'Email Address')}
              </div>
              <div className="mt-0.5 min-h-[16px] font-medium text-slate-900 break-all">
                {guest.email || (
                  <span className="text-slate-300 font-normal">
                    ..........................................
                  </span>
                )}
              </div>
            </div>

            {!isConfirmation && !isInvoice && settings.showPassportField && (
              <div className="col-span-12 border-t border-slate-400 px-3 py-1.5">
                <div className="flex items-baseline justify-between gap-4">
                  <span
                    className="font-medium text-slate-700 shrink-0"
                    style={{ fontSize: fs(9) }}
                  >
                    {t('เลขบัตรประชาชน / หนังสือเดินทาง', 'ID Card / Passport No.')}
                  </span>
                  <span className="flex-1 border-b border-dotted border-slate-400 pb-0.5 font-mono-tabular font-medium text-slate-900">
                    {guest.idOrPassport || ''}
                  </span>
                </div>
              </div>
            )}
          </div>
        </section>

        {/* Section 2: Stay & Booking Summary */}
        <section>
          <div className="mb-1.5 flex items-center justify-between border-b border-slate-400 pb-1">
            <h2
              className="font-bold tracking-wide text-slate-900 uppercase"
              style={{ fontSize: fs(10.5) }}
            >
              {t('รายละเอียดการเข้าพักและการจอง', 'Stay & Reservation Details')}
            </h2>
          </div>

          <div
            className="grid grid-cols-12 border border-slate-400"
            style={{ fontSize: fs(10.5) }}
          >
            <div className="col-span-3 border-b border-r border-slate-400 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('วันที่เช็คอิน', 'Check-in Date')}
              </div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-slate-950">
                {formatDisplayDate(guest.checkInDate, lang)}
              </div>
            </div>

            <div className="col-span-3 border-b border-r border-slate-400 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('วันที่เช็คเอาท์', 'Check-out Date')}
              </div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-slate-950">
                {formatDisplayDate(guest.checkOutDate, lang)}
              </div>
            </div>

            <div className="col-span-2 border-b border-r border-slate-400 px-3 py-1.5">
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('จำนวนคืน', 'Nights')}
              </div>
              <div className="mt-0.5 font-mono-tabular font-semibold text-slate-950">
                {nights > 0 ? `${nights} ${t('คืน', 'Night(s)')}` : '—'}
              </div>
            </div>

            <div className="col-span-4 border-b border-slate-400 bg-slate-50 px-3 py-1.5">
              {isConfirmation || isInvoice ? (
                <>
                  <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                    {t('ประเภทห้องพัก', 'Room Type')}
                  </div>
                  <div
                    className="mt-0.5 font-semibold text-slate-950"
                    style={{ fontSize: fs(11) }}
                  >
                    {guest.roomType || '—'}
                    {isInvoice && guest.roomNumber.trim() && (
                      <span
                        className="ml-1.5 font-mono-tabular font-normal text-slate-700"
                        style={{ fontSize: fs(9.5) }}
                      >
                        (#{guest.roomNumber})
                      </span>
                    )}
                  </div>
                </>
              ) : (
                <>
                  <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                    {t('หมายเลขห้องพัก', 'Room Number')}
                  </div>
                  <div
                    className="mt-0.5 font-mono-tabular font-bold text-slate-950"
                    style={{ fontSize: fs(11.5) }}
                  >
                    {guest.roomNumber || '________'}
                    {guest.roomType && (
                      <span
                        className="ml-1.5 font-sans font-normal text-slate-800"
                        style={{ fontSize: fs(9.5) }}
                      >
                        ({guest.roomType})
                      </span>
                    )}
                  </div>
                </>
              )}
            </div>

            <div
              className={`col-span-4 ${
                isInvoice ? '' : 'border-b'
              } border-r border-slate-400 px-3 py-1.5`}
            >
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('จำนวนผู้เข้าพัก', 'No. of Guests')}
              </div>
              <div className="mt-0.5 font-medium text-slate-900 tabular-nums">
                {guestCountText}
              </div>
            </div>

            <div
              className={`col-span-4 ${
                isInvoice ? '' : 'border-b'
              } border-r border-slate-400 px-3 py-1.5`}
            >
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('ช่องทางการจอง / ชื่อ OTA', 'Booking Channel / OTA')}
              </div>
              <div className="mt-0.5 font-semibold text-slate-950">
                {guest.otaChannel || '—'}
              </div>
            </div>

            <div
              className={`col-span-4 ${
                isInvoice ? '' : 'border-b'
              } border-slate-400 px-3 py-1.5`}
            >
              <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                {t('หมายเลขการจอง', 'Booking Ref.')}
              </div>
              <div className="mt-0.5 font-mono-tabular font-medium text-slate-900">
                {guest.bookingRef || '—'}
              </div>
            </div>

            {!isInvoice && (
              <>
                <div className="col-span-6 border-r border-slate-400 px-3 py-1.5">
                  <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                    {t('จำนวนค่าห้องพัก', 'Room Rate / Total Charge')}
                  </div>
                  <div className="mt-0.5 font-mono-tabular font-semibold text-slate-950">
                    {rateText || (
                      <span className="text-slate-300 font-normal">
                        __________________________
                      </span>
                    )}
                  </div>
                </div>

                <div className="col-span-6 px-3 py-1.5">
                  <div className="font-medium text-slate-700" style={{ fontSize: fs(9) }}>
                    {t('สถานะการชำระเงิน', 'Payment Status')}
                  </div>
                  <div className="mt-0.5 font-medium text-slate-900">
                    {formatPaymentStatus(guest.paymentStatus, lang)}
                  </div>
                  {guest.isNonRefundable && (
                    <div
                      className="mt-0.5 font-semibold text-slate-900"
                      style={{ fontSize: fs(9) }}
                    >
                      {lang === 'th'
                        ? 'หมายเหตุ: การจองนี้ไม่สามารถขอคืนเงินได้ (Payment Non-Refundable)'
                        : lang === 'en'
                        ? 'Payment Non-Refundable (No refunds after check-in complete)'
                        : 'การจองไม่คืนเงิน / Payment Non-Refundable (No refunds after check-in complete)'}
                    </div>
                  )}
                </div>
              </>
            )}

            {guest.specialRequests.trim() && (
              <div className="col-span-12 border-t border-slate-400 px-3 py-1.5 bg-slate-50/60">
                <span
                  className="font-medium text-slate-700 mr-2"
                  style={{ fontSize: fs(9) }}
                >
                  {t('หมายเหตุ / คำขอพิเศษ:', 'Special Requests:')}
                </span>
                <span className="text-slate-800" style={{ fontSize: fs(10) }}>
                  {guest.specialRequests}
                </span>
              </div>
            )}
          </div>
        </section>

        {isInvoice ? (
          /* Invoice Itemized Billing Table & Payment Instructions */
          <section className="space-y-3">
            <div className="mb-1 border-b border-slate-400 pb-1">
              <h2
                className="font-bold tracking-wide text-slate-900 uppercase"
                style={{ fontSize: fs(10.5) }}
              >
                {t('รายการค่าห้องพักและบริการ', 'Itemized Room & Service Charges')}
              </h2>
            </div>

            <table
              className="w-full border-collapse border border-slate-400"
              style={{ fontSize: fs(9.8) }}
            >
              <thead>
                <tr className="bg-slate-100 text-slate-900 border-b border-slate-400">
                  <th className="w-9 border-r border-slate-400 px-2 py-1.5 text-center font-semibold">
                    #
                  </th>
                  <th className="border-r border-slate-400 px-3 py-1.5 text-left font-semibold">
                    {t('รายการ', 'Description')}
                  </th>
                  <th className="w-24 border-r border-slate-400 px-2 py-1.5 text-center font-semibold">
                    {t('จำนวน', 'Qty')}
                  </th>
                  <th className="w-28 border-r border-slate-400 px-2.5 py-1.5 text-right font-semibold">
                    {t('ราคา/หน่วย', 'Unit Price')}
                  </th>
                  <th className="w-32 px-3 py-1.5 text-right font-semibold">
                    {t('จำนวนเงิน', 'Amount')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {/* Line 1: Main Room Charge */}
                <tr className="border-b border-slate-300">
                  <td className="border-r border-slate-400 px-2 py-2 text-center font-mono-tabular text-slate-700">
                    1
                  </td>
                  <td className="border-r border-slate-400 px-3 py-2">
                    <div className="font-semibold text-slate-950">
                      {guest.roomType
                        ? `${t('ค่าห้องพัก', 'Accommodation')}: ${guest.roomType}`
                        : t('ค่าบริการห้องพัก', 'Room Accommodation Charge')}
                      {guest.roomNumber.trim() ? ` (${t('ห้อง', 'Room')} ${guest.roomNumber})` : ''}
                    </div>
                    <div className="text-slate-600 mt-0.5" style={{ fontSize: fs(8.8) }}>
                      {formatDisplayDate(guest.checkInDate, lang)} –{' '}
                      {formatDisplayDate(guest.checkOutDate, lang)} (
                      {nights > 0 ? `${nights} ${t('คืน', 'Night(s)')}` : '—'})
                    </div>
                  </td>
                  <td className="border-r border-slate-400 px-2 py-2 text-center font-mono-tabular text-slate-800">
                    {guest.rateType === 'per_night'
                      ? `${roomQty} ${lang === 'th' ? 'คืน' : 'Night(s)'}`
                      : `1 ${lang === 'th' ? 'รายการ' : 'Stay'}`}
                  </td>
                  <td className="border-r border-slate-400 px-2.5 py-2 text-right font-mono-tabular text-slate-800">
                    {hasRoomRate ? formatMoneyAmount(roomUnitAmount, guest.currency) : '—'}
                  </td>
                  <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-slate-950">
                    {hasRoomRate ? formatMoneyAmount(roomLineTotal, guest.currency) : '________'}
                  </td>
                </tr>

                {/* Extra Line Items */}
                {extraItems.map((item, idx) => {
                  const qty = Math.max(1, item.quantity || 1);
                  const unitPrice = parseNumericAmount(item.unitPrice);
                  const lineTotal = qty * unitPrice;
                  return (
                    <tr key={item.id} className="border-b border-slate-300">
                      <td className="border-r border-slate-400 px-2 py-2 text-center font-mono-tabular text-slate-700">
                        {idx + 2}
                      </td>
                      <td className="border-r border-slate-400 px-3 py-2 font-medium text-slate-900">
                        {item.description || t('ค่าบริการเพิ่มเติม', 'Additional Charge')}
                      </td>
                      <td className="border-r border-slate-400 px-2 py-2 text-center font-mono-tabular text-slate-800">
                        {qty}
                      </td>
                      <td className="border-r border-slate-400 px-2.5 py-2 text-right font-mono-tabular text-slate-800">
                        {formatMoneyAmount(unitPrice, guest.currency)}
                      </td>
                      <td className="px-3 py-2 text-right font-mono-tabular font-semibold text-slate-950">
                        {formatMoneyAmount(lineTotal, guest.currency)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Totals Breakdown */}
            <div className="flex justify-end">
              <div
                className="w-full max-w-[88mm] border border-slate-400 bg-slate-50/60"
                style={{ fontSize: fs(9.8) }}
              >
                <div className="flex items-center justify-between border-b border-slate-300 px-3 py-1.5">
                  <span className="text-slate-700 font-medium">
                    {t('รวมเป็นเงิน', 'Subtotal')}
                  </span>
                  <span className="font-mono-tabular font-semibold text-slate-900">
                    {hasAnyChargeAmount
                      ? formatMoneyAmount(invoiceSubtotal, guest.currency)
                      : '________'}
                  </span>
                </div>
                {invoiceDiscount > 0 && (
                  <div className="flex items-center justify-between border-b border-slate-300 px-3 py-1.5">
                    <span className="text-slate-700 font-medium">
                      {t('ส่วนลด', 'Discount')}
                    </span>
                    <span className="font-mono-tabular font-medium text-slate-900">
                      -{formatMoneyAmount(invoiceDiscount, guest.currency)}
                    </span>
                  </div>
                )}
                {invoiceDeposit > 0 && (
                  <div className="flex items-center justify-between border-b border-slate-300 px-3 py-1.5">
                    <span className="text-slate-700 font-medium">
                      {t('ชำระแล้ว / มัดจำ', 'Deposit / Paid')}
                    </span>
                    <span className="font-mono-tabular font-medium text-slate-900">
                      -{formatMoneyAmount(invoiceDeposit, guest.currency)}
                    </span>
                  </div>
                )}
                <div className="flex items-center justify-between bg-slate-100 px-3 py-2">
                  <span className="font-bold text-slate-950">
                    {t('ยอดสุทธิที่ต้องชำระ', 'Balance Due')}
                  </span>
                  <span
                    className="font-mono-tabular font-bold text-slate-950"
                    style={{ fontSize: fs(11.5) }}
                  >
                    {hasAnyChargeAmount
                      ? formatMoneyAmount(invoiceBalanceDue, guest.currency)
                      : '________'}
                  </span>
                </div>
              </div>
            </div>

            {/* Payment Instructions Box */}
            <div
              className="border border-slate-300 bg-slate-50/50 px-3 py-2 leading-relaxed text-slate-800"
              style={{ fontSize: fs(9.2) }}
            >
              <div
                className="font-bold uppercase tracking-wide text-slate-950 mb-0.5"
                style={{ fontSize: fs(9.4) }}
              >
                {t('คำแนะนำการชำระเงินและหมายเหตุ', 'Payment Instructions & Terms')}
              </div>
              <p className="whitespace-pre-line">{displayInvoicePaymentNote}</p>
              {guest.isNonRefundable && (
                <p className="mt-1 font-semibold text-slate-950">
                  {lang === 'th'
                    ? '• การจองและชำระเงินนี้ไม่สามารถขอคืนเงินได้ (Payment Non-Refundable)'
                    : lang === 'en'
                    ? '• Payment Non-Refundable (No refunds after check-in complete)'
                    : '• การจองไม่คืนเงิน / Payment Non-Refundable (No refunds after check-in complete)'}
                </p>
              )}
            </div>
          </section>
        ) : isConfirmation ? (
          /* Reservation Confirmation Rules & Information */
          <section className="space-y-2.5">
            <div className="mb-1 border-b border-slate-400 pb-1">
              <h2
                className="font-bold tracking-wide text-slate-900 uppercase"
                style={{ fontSize: fs(10.5) }}
              >
                {t('ข้อมูลและเงื่อนไขการเข้าพัก', 'Hotel Rules & Stay Information')}
              </h2>
            </div>
            <div className="space-y-2.5">
              {confirmationRules.map((rule) => {
                const rTitle =
                  lang === 'en'
                    ? (rule.titleEn || rule.title).trim()
                    : lang === 'th'
                    ? (rule.title || rule.titleEn || '').trim()
                    : pickPair(rule.titleEn, rule.title);
                const linesEn = (rule.descriptionEn || '')
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean);
                const linesTh = (rule.description || '')
                  .split('\n')
                  .map((l) => l.trim())
                  .filter(Boolean);

                return (
                  <div
                    key={rule.id}
                    className="border border-slate-300 bg-slate-50/40 px-3 py-2"
                    style={{ fontSize: fs(9.2) }}
                  >
                    {rTitle && (
                      <h3
                        className="font-bold tracking-wide text-slate-950 uppercase mb-1"
                        style={{ fontSize: fs(9.5) }}
                      >
                        {rTitle}
                      </h3>
                    )}
                    {lang === 'en' && (
                      <div className="space-y-0.5 leading-[1.4] text-slate-800">
                        {linesEn.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    )}
                    {lang === 'th' && (
                      <div className="space-y-0.5 leading-[1.4] text-slate-800">
                        {linesTh.map((line, i) => (
                          <p key={i}>{line}</p>
                        ))}
                      </div>
                    )}
                    {lang === 'bilingual' && (
                      <div className="grid grid-cols-1 gap-1 leading-[1.35] text-slate-800">
                        {linesEn.length > 0 && (
                          <div className="space-y-0.5">
                            {linesEn.map((line, i) => (
                              <p key={`en-${i}`}>{line}</p>
                            ))}
                          </div>
                        )}
                        {linesTh.length > 0 && (
                          <div
                            className="space-y-0.5 border-t border-dotted border-slate-300 pt-1 text-slate-700"
                            style={{ fontSize: fs(8.6) }}
                          >
                            {linesTh.map((line, i) => (
                              <p key={`th-${i}`}>{line}</p>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </section>
        ) : (
          <>
            {/* Section 3: Customizable Hotel Extra Info (TH / EN / Bilingual) */}
            {nonEmptyCustomInfo.length > 0 && (
              <section>
                <div className="mb-1.5 border-b border-slate-400 pb-1">
                  <h2
                    className="font-bold tracking-wide text-slate-900 uppercase"
                    style={{ fontSize: fs(10.5) }}
                  >
                    {displayCustomInfoTitle ||
                      t('ข้อมูลเพิ่มเติมของโรงแรม', 'Hotel Information')}
                  </h2>
                </div>
                <div className="border border-slate-400 bg-slate-50/70 px-3 py-2">
                  <dl
                    className="grid grid-cols-1 gap-y-1"
                    style={{ fontSize: fs(9.5) }}
                  >
                    {nonEmptyCustomInfo.map((item) => {
                      const lbl = pickPair(item.label, item.labelEn);
                      const val = pickPair(item.value, item.valueEn);
                      return (
                        <div
                          key={item.id}
                          className="flex items-baseline justify-between gap-4 border-b border-dotted border-slate-200 last:border-b-0 pb-1 last:pb-0"
                        >
                          <dt className="font-semibold text-slate-700 shrink-0">{lbl}</dt>
                          <dd className="text-slate-800 text-right">{val}</dd>
                        </div>
                      );
                    })}
                  </dl>
                </div>
              </section>
            )}

            {/* Section 4: Editable Hotel Rules & Policies (TH / EN / Bilingual) */}
            {nonEmptyPolicies.length > 0 && (
              <section>
                <div className="mb-1.5 border-b border-slate-400 pb-1">
                  <h2
                    className="font-bold tracking-wide text-slate-900 uppercase"
                    style={{ fontSize: fs(10.5) }}
                  >
                    {displayPoliciesTitle ||
                      t('กฎระเบียบและนโยบายการเข้าพัก', 'Hotel Rules & Policies')}
                  </h2>
                </div>
                <ol
                  className="space-y-1.5 leading-[1.4] text-slate-700"
                  style={{ fontSize: fs(9.2) }}
                >
                  {nonEmptyPolicies.map((pol, idx) => {
                    const pTitle = pickPair(pol.title, pol.titleEn);
                    const pDesc =
                      lang === 'bilingual' &&
                      pol.description.trim() &&
                      (pol.descriptionEn || '').trim()
                        ? null
                        : pickPair(pol.description, pol.descriptionEn);
                    return (
                      <li key={pol.id} className="flex items-start gap-1.5">
                        <span className="font-mono-tabular font-semibold text-slate-900 shrink-0">
                          {idx + 1}.
                        </span>
                        <div className="min-w-0">
                          {pTitle && (
                            <span className="font-semibold text-slate-900 mr-1.5">
                              {pTitle}:
                            </span>
                          )}
                          {pDesc !== null ? (
                            <span>{pDesc}</span>
                          ) : (
                            <span>
                              {pol.description}
                              <span className="block text-slate-800">
                                {pol.descriptionEn}
                              </span>
                            </span>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ol>
              </section>
            )}
          </>
        )}
      </div>

      {/* Section 5: Footer (Invoice / Confirmation Note OR Guest Signature Boxes) */}
      {isInvoice ? (
        <footer className="mt-3 pt-2.5 border-t border-slate-400 text-center">
          <p
            className="font-medium text-slate-800 leading-relaxed"
            style={{ fontSize: fs(9.5) }}
          >
            {displayConfirmationFooter}
          </p>
          <p
            className="mt-1 font-mono-tabular text-slate-700"
            style={{ fontSize: fs(8.8) }}
          >
            The Mud Eco Hotel · Email: themud.reservation@gmail.com · Tel: +66 62 061 2646
          </p>
        </footer>
      ) : isConfirmation ? (
        <footer className="mt-3 pt-2.5 border-t border-slate-400 text-center">
          <p
            className="font-medium text-slate-800 leading-relaxed"
            style={{ fontSize: fs(9.5) }}
          >
            {displayConfirmationFooter}
          </p>
          <p
            className="mt-1 font-mono-tabular text-slate-700"
            style={{ fontSize: fs(8.8) }}
          >
            The Mud Eco Hotel · Email: themud.reservation@gmail.com · Tel: +66 62 061 2646
          </p>
        </footer>
      ) : (
        <footer className="mt-3 pt-2.5 border-t border-slate-400">
          {(displayAcknowledgement || guest.isNonRefundable) && (
            <p
              className="leading-relaxed text-slate-700 mb-2.5"
              style={{ fontSize: fs(9.2) }}
            >
              {displayAcknowledgement}
              {guest.isNonRefundable && (
                <span className="font-semibold text-slate-950">
                  {displayAcknowledgement ? ' · ' : ''}
                  {lang === 'th'
                    ? 'การจองนี้ไม่สามารถขอคืนเงินได้ (Payment Non-Refundable)'
                    : lang === 'en'
                    ? 'Payment Non-Refundable (No refunds).'
                    : 'การจองนี้ไม่สามารถขอคืนเงินได้ / Payment Non-Refundable.'}
                </span>
              )}
            </p>
          )}

          <div className="grid grid-cols-12 gap-4 items-end">
            <div className={settings.showStaffVerifyLine ? 'col-span-7' : 'col-span-12'}>
              <div className="border border-slate-400 px-3.5 py-2 bg-white">
                <div
                  className="flex items-center justify-between font-semibold text-slate-700 mb-1"
                  style={{ fontSize: fs(9.5) }}
                >
                  <span>{t('ลายมือชื่อผู้เข้าพัก', 'Guest Signature')}</span>
                  <span className="font-normal text-slate-700">
                    {t('วันที่', 'Date')}: ____ / ____ / ________
                  </span>
                </div>
                <div className="flex h-[50px] items-center justify-center">
                  {guest.signatureDataUrl ? (
                    <img
                      src={guest.signatureDataUrl}
                      alt="Guest Signature"
                      className="max-h-[46px] object-contain"
                      referrerPolicy="no-referrer"
                    />
                  ) : null}
                </div>
                <div
                  className="border-t border-dotted border-slate-400 pt-1 flex items-center justify-between text-slate-700"
                  style={{ fontSize: fs(9) }}
                >
                  <span>
                    (
                    {guest.guestName
                      ? ` ${guest.guestName} `
                      : '....................................................'}
                    )
                  </span>
                  <span>{t('ผู้เข้าพักลงนาม', 'Signed by Guest')}</span>
                </div>
              </div>
            </div>

            {settings.showStaffVerifyLine && (
              <div className="col-span-5">
                <div className="border border-slate-400 px-3.5 py-2 bg-slate-50/50">
                  <div
                    className="font-semibold text-slate-700 mb-1"
                    style={{ fontSize: fs(9.5) }}
                  >
                    {t('เจ้าหน้าที่ต้อนรับ', 'Front Desk / Verified By')}
                  </div>
                  <div className="h-[50px]" />
                  <div
                    className="border-t border-dotted border-slate-400 pt-1 flex items-center justify-between text-slate-700"
                    style={{ fontSize: fs(9) }}
                  >
                    <span>{t('ลงชื่อพนักงาน', 'Staff')}</span>
                    <span>{t('เวลา', 'Time')}: ______:______</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </footer>
      )}
    </article>
  );
};
