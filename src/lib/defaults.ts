import {
  GuestRegistration,
  HotelPolicyItem,
  HotelSettings,
  LanguageMode,
  PolicyTemplate,
} from '../types/registration';
import { DEFAULT_LOGO_DATA_URL } from './defaultLogo';

export const OTA_PRESETS = [
  'Agoda',
  'Booking.com',
  'Airbnb',
  'Expedia',
  'Trip.com',
  'Traveloka',
  'Direct Booking',
  'Walk-in',
];

export const ROOM_TYPE_PRESETS = [
  'Deluxe Villa',
  'Beach Front Villa',
  'Family Suite Villa',
];

export const PAYMENT_STATUS_PRESETS = [
  'ชำระแล้วผ่าน OTA / Paid via OTA',
  'ชำระแล้ว (ไม่คืนเงิน) / Paid · Payment Non-Refundable',
  'ชำระเงินเมื่อเช็คอิน / Pay at Hotel',
  'ชำระมัดจำแล้ว / Deposit Paid',
  'ไม่คืนเงิน / Payment Non-Refundable',
  'เรียกเก็บบริษัท / Corporate Billing',
  'Complimentary',
  'Transfer Bank',
  'GB Prime (Xendit)',
  'AGO Paid',
  'TRK-Paid',
  'TIP Paid',
  'HBD -Paid',
  'EXP-Paid',
  'Paid Online',
];

export function formatPaymentStatus(status: string, lang: LanguageMode): string {
  if (!status) return '—';
  const parts = status.split('/').map((s) => s.trim());
  if (parts.length === 2) {
    if (lang === 'th') return parts[0];
    if (lang === 'en') return parts[1];
  }
  return status;
}

export function getTodayISO(offsetDays = 0): string {
  const date = new Date();
  date.setDate(date.getDate() + offsetDays);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function createDefaultGuest(): GuestRegistration {
  const today = getTodayISO(0);
  const checkout = getTodayISO(2);
  const randomCode = Math.floor(1000 + Math.random() * 9000);
  return {
    id: crypto.randomUUID ? crypto.randomUUID() : `guest-${Date.now()}`,
    registrationNo: `REG-${today.replace(/-/g, '').slice(2)}-${randomCode}`,
    guestName: '',
    phone: '',
    email: '',
    idOrPassport: '',
    nationality: '',
    checkInDate: today,
    checkOutDate: checkout,
    adults: 2,
    children: 0,
    roomNumber: '',
    roomType: '',
    roomRate: '',
    currency: 'THB',
    rateType: 'total',
    paymentStatus: 'ชำระแล้วผ่าน OTA / Paid via OTA',
    isNonRefundable: true,
    otaChannel: 'Agoda',
    bookingRef: '',
    specialRequests: '',
    signatureDataUrl: '',
    signedDate: today,
    invoiceNo: `INV-${today.replace(/-/g, '').slice(2)}-${randomCode}`,
    invoiceDueDate: today,
    invoiceItems: [],
    invoiceDiscount: '',
    invoiceDepositPaid: '',
  };
}

export const DEFAULT_CONFIRMATION_RULES: HotelPolicyItem[] = [
  {
    id: 'conf-1',
    title: 'ข้อมูลเวลาเช็คอินและเช็คเอาท์',
    titleEn: 'CHECK-IN & CHECK-OUT INFORMATION',
    description:
      'เวลาเช็คอิน: 14:00 – 21:00 น.\nหากเช็คอินหลังเวลา 21:00 น. กรุณาติดต่อแจ้งล่วงหน้า:\nEmail: themud.reservation@gmail.com\nTel: +66 62 061 2646\nเวลาเช็คเอาท์: ก่อน 12:00 น.',
    descriptionEn:
      'Check-in Time: 14:00 – 21:00 hrs.\nFor check-in after 21:00 hrs., please contact us in advance via:\nEmail: themud.reservation@gmail.com\nTel: +66 62 061 2646\nCheck-out Time: Before 12:00 hrs.',
  },
  {
    id: 'conf-2',
    title: 'เอกสารที่ต้องใช้ในวันเช็คอิน',
    titleEn: 'REQUIRED DOCUMENTS AT CHECK-IN',
    description:
      'บัตรประจำตัวประชาชนหรือหนังสือเดินทางที่ยังไม่หมดอายุสำหรับผู้เข้าพักทุกท่าน\nเอกสารยืนยันการจองหรือรายละเอียดการจองภายใต้ชื่อผู้เข้าพัก',
    descriptionEn:
      "Valid identification documents (National ID card or passport) for all guests staying at the property.\nBooking confirmation or reservation details under the guest's name.",
  },
  {
    id: 'conf-3',
    title: 'กรณีมีผู้เข้าพักเพิ่มเติม',
    titleEn: 'ADDITIONAL GUESTS',
    description:
      'หากมีผู้เข้าพักเพิ่มเติม กรุณาแจ้งเจ้าหน้าที่ต้อนรับก่อนวันเช็คอิน เพื่อดำเนินการอัปเดตข้อมูลการลงทะเบียนเข้าพักให้ถูกต้อง',
    descriptionEn:
      'If you have additional guests, please inform our reception staff before check-in so that we can update the guest registration accordingly.',
  },
  {
    id: 'conf-4',
    title: 'นโยบายการชำระเงินและการยกเลิก',
    titleEn: 'PAYMENT & CANCELLATION POLICY',
    description: 'ขอเรียนแจ้งว่าการชำระเงินทั้งหมดไม่สามารถขอคืนเงินได้ (Non-refundable)',
    descriptionEn: 'Please note that all payments are non-refundable.',
  },
];

export const DEFAULT_HOTEL_SETTINGS: HotelSettings = {
  settingsVersion: 3,
  hotelName: 'The Mud Eco Hotel',
  hotelSubtitle: 'เดอะ มัด อีโค โฮเทล',
  address: '57 1 ตำบล อ่างทอง อำเภอเกาะสมุย สุราษฎร์ธานี 84140',
  addressEn: '57 1, Ang Thong Subdistrict, Koh Samui District, Surat Thani 84140',
  phone: '+66 (0) 77-960172 ',
  email: 'themudsamui@gmail.com / themud.reservation@gmail.com',
  website: '',
  logoDataUrl: DEFAULT_LOGO_DATA_URL,
  logoSizePx: 98,
  logoAlignment: 'center',
  fontScale: 100,
  hotelNameSizePx: 22,
  documentTitle: 'GUEST REGISTRATION CARD',
  documentSubtitle: 'ใบลงทะเบียนผู้เข้าพัก',
  confirmationTitle: 'RESERVATION CONFIRMATION',
  confirmationSubtitle: 'ใบยืนยันการจองห้องพัก',
  languageMode: 'en',
  showPassportField: true,
  showStaffVerifyLine: true,
  guestInfoSectionTitle: 'ข้อมูลผู้เข้าพัก',
  guestInfoSectionTitleEn: 'Guest Information',
  billedToSectionTitle: 'เรียกเก็บเงินจาก / ข้อมูลผู้เข้าพัก',
  billedToSectionTitleEn: 'Billed To / Guest Information',
  stayDetailsSectionTitle: 'รายละเอียดการเข้าพักและการจอง',
  stayDetailsSectionTitleEn: 'Stay & Reservation Details',
  customInfoTitle: 'ข้อมูลการเข้าพักและบริการของโรงแรม',
  customInfoTitleEn: 'Hotel Information & Services',
  customInfoItems: [
    {
      id: 'info-1797248196479-ctm3',
      label: 'เวลาเช็คอิน / เช็คเอาท์',
      labelEn: 'Check-in / Check-out Time',
      value: 'เช็คอิน 14:00 น.  |  เช็คเอาท์ 12:00 น.',
      valueEn: 'Check-in 14:00 PM - 21:00 PM  |  Check-out 12:00 hrs',
    },
    {
      id: 'info-1797248196479-yxlc',
      label: 'บริการเช็คอินก่อนเวลา',
      labelEn: 'Early Check-in',
      value:
        'มีค่าใช้จ่ายเพิ่มเติมชั่วโมงละ 200 บาท จนกว่าจะถึงเวลาเช็กอินตามปกติ (ขึ้นอยู่กับความพร้อมให้บริการของห้องพัก)',
      valueEn:
        'An additional charge of THB 200 per hour will apply until the standard check-in time (subject to room availability).',
    },
    {
      id: 'info-1797248196479-iyfw',
      label: 'เช็คเอ้าท์ล่าช้า',
      labelEn: 'Late Check-out:',
      value:
        '- From 12:00 PM to 6:00 PM: 50% of the room rate for one night will be charged.\n- After 6:00 PM: The full room rate for one night will be charged.',
      valueEn:
        '- From 12:00 PM to 6:00 PM: 50% of the room rate for one night will be charged.\n- After 6:00 PM: The full room rate for one night will be charged.',
    },
  ],
  policiesTitle: 'กฎระเบียบและนโยบายการเข้าพัก',
  policiesTitleEn: 'Hotel Rules & Policies',
  policies: [
    {
      id: 'pol-1797248196479-ytx9',
      title: 'เวลาเช็คเอาท์',
      titleEn: 'Check-out ',
      description:
        'กรุณาเช็คเอาท์ก่อนเวลา 12:00 น. และคืนกุญแจและคีย์การ์ดที่เคาน์เตอร์ต้อนรับ กรณีเช็คเอาท์ล่าช้าอาจมีค่าธรรมเนียมเพิ่มเติมตามอัตราที่โรงแรมกำหนด',
      descriptionEn:
        'Please check out before 12:00 hrs and return your key at reception. Late check-out is subject to availability and additional charges.',
    },
    {
      id: 'pol-1797248196479-snqy',
      title: 'การคุ้มครองข้อมูลส่วนบุคคล (PDPA)',
      titleEn: 'Privacy & Data Protection',
      description:
        'ข้อมูลส่วนบุคคลของผู้เข้าพักจะถูกนำไปใช้เพื่อการลงทะเบียนเข้าพักตามกฎหมายโรงแรมและการให้บริการของทางโรงแรมเท่านั้น',
      descriptionEn:
        'Personal data collected is used solely for legal guest registration compliance and providing hospitality services during your stay.',
    },
    {
      id: 'pol-1797248196479-x3xp',
      title: '',
      titleEn: '',
      description:
        'ห้ามสูบบุหรี่ภายในห้องพักหรือภายในอาคาร โปรดสูบบุหรี่ในพื้นที่กลางแจ้งหรือบริเวณที่จัดไว้ให้เท่านั้น ไม่อนุญาตให้สูบกัญชาในทุกพื้นที่ของโรงแรมรวมถึงภายในห้องพัก',
      descriptionEn:
        'No smoking inside the room or building. Please smoke outside or in designated smoking areas only. No cannabis/marijuana smoking is allowed anywhere on hotel premises or inside guest rooms.',
    },
    {
      id: 'pol-1797248196479-imft',
      title: '',
      titleEn: '',
      description: 'ไม่อนุญาตให้นำสัตว์เลี้ยงเข้าพัก',
      descriptionEn: 'No pets allowed.',
    },
    {
      id: 'pol-1797248196479-fjgf',
      title: '',
      titleEn: '',
      description: 'ห้ามนำวัตถุไวไฟ วัตถุระเบิด หรือสารพิษเข้ามาในบริเวณโรงแรม',
      descriptionEn:
        'No flammable, explosive, or poisonous substances. Any flammable, explosive, or poisonous substances are not permitted on hotel property.',
    },
    {
      id: 'pol-1797248196479-18yy',
      title: '',
      titleEn: '',
      description:
        'ห้ามกระทำการที่ผิดกฎหมายหรือเกี่ยวข้องกับอาชญากรรม เช่น การทะเลาะวิวาท การเล่นการพนัน การใช้ยาเสพติด หรือกิจกรรมอื่นใดที่ผิดกฎหมายภายในโรงแรม',
      descriptionEn:
        ' No Illegal or Criminal Activities: Fighting, gambling, using drugs, or other illegal activities are strictly not permitted in the hotel.',
    },
    {
      id: 'pol-1797248196479-5vfu',
      title: '',
      titleEn: '',
      description:
        'หากเฟอร์นิเจอร์หรือทรัพย์สินของโรงแรมเกิดความเสียหาย ผู้เข้าพักจะต้องเป็น',
      descriptionEn:
        ' Guests will be charged for any damage to hotel furniture that they cause.',
    },
    {
      id: 'pol-1797248196479-vd17',
      title: '',
      titleEn: '',
      description:
        'โปรดระมัดระวังไม่ให้เกิดคราบสกปรกบนผ้าปูที่นอนและผ้าห่ม หากพบรอยเปื้อนจากเลือด สารเคมี หรือคราบอื่น ๆ ผู้เข้าพักจะต้องชำระค่าปรับตามที่โรงแรมกำหนด',
      descriptionEn:
        'Do not make any stains on the bedsheets and blankets. Guests will be fined for blood, chemicals, or other stains on the bedsheets and blankets. ',
    },
    {
      id: 'pol-1797248196479-y7jq',
      title: '',
      titleEn: '',
      description:
        'โปรดลดระดับเสียงหลังเวลา 21:00 น. และไม่อนุญาตให้ใช้ลำโพงบลูทูธ เพื่อป้องกันการรบกวนผู้เข้าพักท่านอื่น',
      descriptionEn:
        'Please keep noise to a minimum after 21:00 hrs. Bluetooth speakers are not allowed to avoid disturbing other guests.',
    },
    {
      id: 'pol-1797248196479-h3wc',
      title: '',
      titleEn: '',
      description:
        'ที่พักแห่งนี้เป็นทรัพย์สินส่วนบุคคล สิ่งอำนวยความสะดวกภายในห้องพักไม่รวมอยู่ในราคาห้องพัก หากเกิดการสูญหายหรือเสียหาย ผู้เข้าพักจะต้องชำระค่าใช้จ่ายเพิ่มเติม ผู้เข้าพักมีหน้าที่ดูแลทรัพย์สินส่วนตัวและทรัพย์สินของโรงแรมตลอดระยะเวลาที่เข้าพัก โปรดตรวจสอบความเสียหายของทรัพย์สินภายในห้องพักทันทีเมื่อเข้าพัก',
      descriptionEn:
        'The property is privately owned, and management room amenities are not included in the room rate. Any loss or damage will incur additional charges. Guests are responsible for all belongings and room property during their stay. Please check for any damages upon arrival.\n',
    },
  ],
  confirmationRulesTitle: 'ข้อมูลและเงื่อนไขการเข้าพัก',
  confirmationRulesTitleEn: 'Hotel Rules & Stay Information',
  confirmationRules: DEFAULT_CONFIRMATION_RULES,
  confirmationFooterNote:
    'ขอขอบคุณที่ไว้วางใจเลือกเข้าพักกับ The Mud Eco Hotel เรายินดีต้อนรับและพร้อมให้บริการท่าน',
  confirmationFooterNoteEn:
    'Thank you for choosing The Mud Eco Hotel. We look forward to welcoming you.',
  footerContactLine:
    'The Mud Eco Hotel · Email: themud.reservation@gmail.com · Tel: +66 62 061 2646',
  invoiceTitle: 'INVOICE',
  invoiceSubtitle: 'ใบแจ้งหนี้ / ใบเรียกเก็บเงิน',
  invoiceItemsTitle: 'รายการค่าห้องพักและบริการ',
  invoiceItemsTitleEn: 'Itemized Room & Service Charges',
  invoicePaymentTitle: 'คำแนะนำการชำระเงินและหมายเหตุ',
  invoicePaymentTitleEn: 'Payment Instructions & Terms',
  invoicePaymentNote:
    'กรุณาชำระเงินก่อนวันเช็คอินหรือชำระที่เคาน์เตอร์ต้อนรับ · สอบถามข้อมูลเพิ่มเติม โทร +66 62 061 2646 หรืออีเมล themud.reservation@gmail.com',
  invoicePaymentNoteEn:
    'Please settle payment prior to check-in or at our Front Desk. For inquiries, contact Tel: +66 62 061 2646 or Email: themud.reservation@gmail.com',
  acknowledgementText:
    'ข้าพเจ้าขอยืนยันว่าข้อมูลข้างต้นเป็นความจริง และยินยอมปฏิบัติตามกฎระเบียบและนโยบายของทางโรงแรมทุกประการ',
  acknowledgementTextEn:
    'I hereby confirm that the above details are accurate and agree to abide by all hotel rules and policies.',
};

export function cloneDefaultHotelSettings(): HotelSettings {
  return {
    ...DEFAULT_HOTEL_SETTINGS,
    customInfoItems: DEFAULT_HOTEL_SETTINGS.customInfoItems.map((i) => ({ ...i })),
    policies: DEFAULT_HOTEL_SETTINGS.policies.map((p) => ({ ...p })),
    confirmationRules: (DEFAULT_HOTEL_SETTINGS.confirmationRules || []).map((r) => ({ ...r })),
  };
}

export const BUILTIN_POLICY_TEMPLATES: PolicyTemplate[] = [
  {
    id: 'tpl-boutique-standard',
    name: 'มาตรฐานโรงแรมอีโค / รีสอร์ท (Eco Hotel Standard)',
    isBuiltIn: true,
    customInfoTitle: DEFAULT_HOTEL_SETTINGS.customInfoTitle,
    customInfoTitleEn: DEFAULT_HOTEL_SETTINGS.customInfoTitleEn,
    customInfoItems: DEFAULT_HOTEL_SETTINGS.customInfoItems,
    policiesTitle: DEFAULT_HOTEL_SETTINGS.policiesTitle,
    policiesTitleEn: DEFAULT_HOTEL_SETTINGS.policiesTitleEn,
    policies: DEFAULT_HOTEL_SETTINGS.policies,
    acknowledgementText: DEFAULT_HOTEL_SETTINGS.acknowledgementText,
    acknowledgementTextEn: DEFAULT_HOTEL_SETTINGS.acknowledgementTextEn,
  },
  {
    id: 'tpl-pool-villa',
    name: 'พูลวิลล่า / วิลล่าส่วนตัว (Private Pool Villa)',
    isBuiltIn: true,
    customInfoTitle: 'ข้อมูลบริการวิลล่า',
    customInfoTitleEn: 'Villa Services & Information',
    customInfoItems: [
      {
        id: 'v-info-1',
        label: 'เวลาเช็คอิน / เช็คเอาท์',
        labelEn: 'Check-in / Check-out',
        value: 'เช็คอิน 15:00 น.  |  เช็คเอาท์ 11:00 น.',
        valueEn: 'Check-in 15:00 hrs  |  Check-out 11:00 hrs',
      },
      {
        id: 'v-info-2',
        label: 'ดูแลสระว่ายน้ำ',
        labelEn: 'Pool Maintenance',
        value: 'ทุกวัน เวลา 09:00 – 11:00 น.',
        valueEn: 'Daily from 09:00 – 11:00 hrs',
      },
      {
        id: 'v-info-3',
        label: 'ผู้ดูแลวิลล่า',
        labelEn: 'Villa Host Contact',
        value: 'ติดต่อเคาน์เตอร์ต้อนรับ (07:00 – 22:00 น.)',
        valueEn: 'Front Desk / WhatsApp (07:00 – 22:00 hrs)',
      },
    ],
    policiesTitle: 'กฎระเบียบการเข้าพักวิลล่า',
    policiesTitleEn: 'Villa House Rules',
    policies: [
      {
        id: 'v-pol-1',
        title: 'เงินประกันความเสียหาย',
        titleEn: 'Security Deposit',
        description:
          'ทางวิลล่าขอเก็บเงินมัดจำประกันความเสียหายในวันเช็คอิน และจะคืนเต็มจำนวนในวันเช็คเอาท์หลังจากตรวจสอบความเรียบร้อยแล้ว',
        descriptionEn:
          'A refundable security deposit is required upon check-in and returned in full at check-out after room inspection.',
      },
      {
        id: 'v-pol-2',
        title: 'งดส่งเสียงดังหลัง 22:00 น.',
        titleEn: 'Quiet Hours After 22:00',
        description:
          'เพื่อความเป็นส่วนตัวของผู้เข้าพักใกล้เคียง กรุณางดจัดปาร์ตี้หรือเปิดเพลงเสียงดังบริเวณภายนอกหลังเวลา 22:00 น.',
        descriptionEn:
          'To respect neighboring guests, please refrain from loud music or outdoor parties after 22:00 hrs.',
      },
      {
        id: 'v-pol-3',
        title: 'การใช้สระว่ายน้ำและความปลอดภัย',
        titleEn: 'Pool Safety',
        description:
          'ห้ามนำภาชนะแก้วลงในสระว่ายน้ำ และผู้ปกครองต้องดูแลบุตรหลานอย่างใกล้ชิดตลอดเวลา',
        descriptionEn:
          'No glassware is permitted inside or around the pool area. Children must be supervised at all times.',
      },
      {
        id: 'v-pol-4',
        title: 'เขตปลอดบุหรี่ภายในตัวอาคาร',
        titleEn: 'No Indoor Smoking',
        description:
          'ห้ามสูบบุหรี่หรือบุหรี่ไฟฟ้าภายในห้องนอนและห้องนั่งเล่น หากฝ่าฝืนมีค่าปรับทำความสะอาด 5,000 บาท',
        descriptionEn:
          'Smoking or vaping is strictly prohibited inside bedrooms and indoor living areas (5,000 THB cleaning fee).',
      },
    ],
    acknowledgementText:
      'ข้าพเจ้ารับทราบเงื่อนไขการเข้าพักวิลล่า กฎการใช้สระว่ายน้ำ และยินยอมรับผิดชอบต่อความเสียหายที่เกิดขึ้นระหว่างการเข้าพัก',
    acknowledgementTextEn:
      'I acknowledge and agree to the Villa House Rules, pool safety guidelines, and security deposit terms.',
  },
  {
    id: 'tpl-express-city',
    name: 'โรงแรมในเมือง / เช็คอินด่วน (Express City Hotel)',
    isBuiltIn: true,
    customInfoTitle: 'ข้อมูลสำคัญสำหรับผู้เข้าพัก',
    customInfoTitleEn: 'Stay Information',
    customInfoItems: [
      {
        id: 'c-info-1',
        label: 'เช็คอิน / เช็คเอาท์',
        labelEn: 'Check-in / Check-out',
        value: '14:00 น. / 12:00 น. (ฝากสัมภาระฟรีที่ล็อบบี้)',
        valueEn: '14:00 hrs / 12:00 hrs (Free luggage storage)',
      },
      {
        id: 'c-info-2',
        label: 'คีย์การ์ดและการเข้าออก',
        labelEn: 'Keycard & Access',
        value: 'ใช้คีย์การ์ดขึ้นลิฟต์และเปิดห้อง · ค่าปรับคีย์การ์ดหาย 500 บาท',
        valueEn: 'Keycard required for lift & room · Lost card fee 500 THB',
      },
    ],
    policiesTitle: 'ข้อกำหนดและนโยบายโรงแรม',
    policiesTitleEn: 'Hotel Policy',
    policies: [
      {
        id: 'c-pol-1',
        title: 'ห้ามสูบบุหรี่และห้ามนำสัตว์เลี้ยงเข้าพัก',
        titleEn: 'No Smoking & No Pets',
        description:
          'ห้องพักปลอดบุหรี่ 100% (ค่าปรับ 2,000 บาท) และไม่อนุญาตให้นำสัตว์เลี้ยงเข้าภายในอาคาร',
        descriptionEn:
          'All rooms are 100% non-smoking (2,000 THB penalty) and pets are not permitted on the premises.',
      },
      {
        id: 'c-pol-2',
        title: 'ผู้เยี่ยมเยือน',
        titleEn: 'Visitors Policy',
        description:
          'เพื่อความปลอดภัย กรุณาลงทะเบียนผู้มาติดต่อที่เคาน์เตอร์ต้อนรับและไม่อนุญาตให้พักค้างคืนเกินจำนวนที่จอง',
        descriptionEn:
          'For guest safety, all visitors must register at reception and unregistered overnight guests are not allowed.',
      },
      {
        id: 'c-pol-3',
        title: 'การเปลี่ยนแปลงและยกเลิก',
        titleEn: 'Amendments & Cancellation',
        description:
          'การเปลี่ยนแปลงหรือยกเลิกห้องพักเป็นไปตามเงื่อนไขของช่องทางที่ทำการจอง',
        descriptionEn:
          'Booking modifications or cancellations are subject to the original booking channel policy.',
      },
    ],
    acknowledgementText:
      'ข้าพเจ้าได้ตรวจสอบรายละเอียดการเข้าพักถูกต้องและยอมรับกฎระเบียบของโรงแรม',
    acknowledgementTextEn:
      'I confirm the stay details above are correct and accept the hotel rules and policies.',
  },
];

export function calculateNights(checkIn: string, checkOut: string): number {
  if (!checkIn || !checkOut) return 0;
  const start = new Date(checkIn);
  const end = new Date(checkOut);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return 0;
  const diff = Math.round((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24));
  return Math.max(0, diff);
}

export function formatDisplayDate(
  dateStr: string,
  lang: LanguageMode = 'bilingual'
): string {
  if (!dateStr) return '—';
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  if (lang === 'th') {
    return parsed.toLocaleDateString('th-TH', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    });
  }
  return parsed.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export function parseNumericAmount(value?: string): number {
  if (!value) return 0;
  const cleaned = value.replace(/,/g, '').trim();
  const num = Number(cleaned);
  return Number.isFinite(num) ? num : 0;
}

export function formatMoneyAmount(amount: number, currency: string): string {
  const hasDecimals = Math.abs(amount % 1) > 0.001;
  return `${amount.toLocaleString('en-US', {
    minimumFractionDigits: hasDecimals ? 2 : 0,
    maximumFractionDigits: 2,
  })} ${currency}`;
}

export function formatCurrencyValue(value: string, currency: string): string {
  if (!value.trim()) return '—';
  const cleaned = value.replace(/,/g, '').trim();
  const num = Number(cleaned);
  if (!Number.isNaN(num) && cleaned !== '') {
    return `${num.toLocaleString('en-US', {
      minimumFractionDigits: cleaned.includes('.') ? 2 : 0,
      maximumFractionDigits: 2,
    })} ${currency}`;
  }
  return `${value} ${currency}`;
}
