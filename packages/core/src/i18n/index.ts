import {
  assertNever,
  type Locale,
  type NationalId,
  type SeverityLevel,
  type StaffRole,
  type TextDirection,
  type TicketStatus,
} from '../types';

export const DEFAULT_PORTAL_LOCALE: Locale = 'ar';
export const ADMIN_LOCALE: Locale = 'en';

export function getDirectionForLocale(locale: Locale): TextDirection {
  switch (locale) {
    case 'ar':
      return 'rtl';
    case 'en':
      return 'ltr';
    default:
      return assertNever(locale);
  }
}

export function isRtlLocale(locale: Locale): boolean {
  return getDirectionForLocale(locale) === 'rtl';
}

/**
 * Strips Unicode bidi embedding/override/isolate control characters from
 * untrusted strings on ingress so citizen text cannot reorder surrounding UI
 * (`docs/tech/localization.md`).
 */
const BIDI_CONTROL_CHARS_REGEX = /[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g;

export function stripBidiControls(value: string): string {
  return value.replace(BIDI_CONTROL_CHARS_REGEX, '');
}

/**
 * Egyptian governorate codes embedded at positions 8–9 (0-indexed 7..9) of a
 * 14-digit Egyptian National ID.
 */
export const EGYPTIAN_GOVERNORATES = {
  '01': { ar: 'القاهرة', en: 'Cairo' },
  '02': { ar: 'الإسكندرية', en: 'Alexandria' },
  '03': { ar: 'بورسعيد', en: 'Port Said' },
  '04': { ar: 'السويس', en: 'Suez' },
  '11': { ar: 'دمياط', en: 'Damietta' },
  '12': { ar: 'الدقهلية', en: 'Dakahlia' },
  '13': { ar: 'الشرقية', en: 'Sharqia' },
  '14': { ar: 'القليوبية', en: 'Qalyubia' },
  '15': { ar: 'كفر الشيخ', en: 'Kafr El Sheikh' },
  '16': { ar: 'الغربية', en: 'Gharbia' },
  '17': { ar: 'المنوفية', en: 'Monufia' },
  '18': { ar: 'البحيرة', en: 'Beheira' },
  '19': { ar: 'الإسماعيلية', en: 'Ismailia' },
  '21': { ar: 'الجيزة', en: 'Giza' },
  '22': { ar: 'بني سويف', en: 'Beni Suef' },
  '23': { ar: 'الفيوم', en: 'Fayoum' },
  '24': { ar: 'المنيا', en: 'Minya' },
  '25': { ar: 'أسيوط', en: 'Asyut' },
  '26': { ar: 'سوهاج', en: 'Sohag' },
  '27': { ar: 'قنا', en: 'Qena' },
  '28': { ar: 'أسوان', en: 'Aswan' },
  '29': { ar: 'الأقصر', en: 'Luxor' },
  '31': { ar: 'البحر الأحمر', en: 'Red Sea' },
  '32': { ar: 'الوادي الجديد', en: 'New Valley' },
  '33': { ar: 'مطروح', en: 'Matrouh' },
  '34': { ar: 'شمال سيناء', en: 'North Sinai' },
  '35': { ar: 'جنوب سيناء', en: 'South Sinai' },
  '88': { ar: 'خارج الجمهورية', en: 'Outside Egypt' },
} as const;

export type GovernorateCode = keyof typeof EGYPTIAN_GOVERNORATES;

function isGovernorateCode(code: string): code is GovernorateCode {
  return Object.hasOwn(EGYPTIAN_GOVERNORATES, code);
}

export type NationalIdErrorCode =
  | 'INVALID_LENGTH'
  | 'INVALID_CENTURY'
  | 'INVALID_BIRTH_DATE'
  | 'FUTURE_BIRTH_DATE'
  | 'UNKNOWN_GOVERNORATE'
  | 'BELOW_MIN_AGE';

export interface NationalIdParseSuccess {
  readonly ok: true;
  readonly normalized: string;
  readonly age: number;
  readonly governorateCode: GovernorateCode;
  readonly governorateName: string;
  readonly birthDate: string;
  readonly birthDateIso: string;
  readonly gender: 'male' | 'female';
  readonly genderLabel: string;
}

export interface NationalIdParseFailure {
  readonly ok: false;
  readonly errorCode: NationalIdErrorCode;
  readonly error: string;
}

export type NationalIdParseResult = NationalIdParseSuccess | NationalIdParseFailure;

export interface ParseNationalIdOptions {
  readonly minAge?: number | undefined;
  readonly locale?: Locale | undefined;
  readonly now?: Date | undefined;
}

const NATIONAL_ID_MESSAGES: Readonly<
  Record<Locale, Readonly<Record<NationalIdErrorCode, string>>>
> = {
  ar: {
    INVALID_LENGTH: 'الرقم القومي يجب أن يتكون من 14 رقمًا',
    INVALID_CENTURY: 'الرقم القومي غير صحيح: يجب أن يبدأ بالرقم 2 أو 3',
    INVALID_BIRTH_DATE: 'تاريخ الميلاد في الرقم القومي غير صحيح',
    FUTURE_BIRTH_DATE: 'تاريخ الميلاد في الرقم القومي في المستقبل',
    UNKNOWN_GOVERNORATE: 'كود المحافظة في الرقم القومي غير معروف',
    BELOW_MIN_AGE: 'عمر صاحب الرقم أقل من الحد الأدنى المطلوب',
  },
  en: {
    INVALID_LENGTH: 'National ID must be exactly 14 digits',
    INVALID_CENTURY: 'Invalid National ID: must start with 2 or 3',
    INVALID_BIRTH_DATE: 'Invalid birth date encoded in National ID',
    FUTURE_BIRTH_DATE: 'Birth date in National ID cannot be in the future',
    UNKNOWN_GOVERNORATE: 'Unknown governorate code in National ID',
    BELOW_MIN_AGE: 'Citizen age is below the minimum required age',
  },
};

function formatBelowMinAgeMessage(locale: Locale, age: number, minAge: number): string {
  return locale === 'ar'
    ? `عمر صاحب الرقم ${age} سنة — الحد الأدنى ${minAge} سنة`
    : `Age is ${age} years — minimum required is ${minAge} years`;
}

/**
 * Normalizes whitespace and validates an Egyptian 14-digit National ID
 * structurally (century digit 2/3, valid calendar YYMMDD birth date not in the
 * future, valid governorate code, optional minimum age check).
 *
 * Mod-11 check-digit verification is explicitly out of scope for v1 MVP
 * (`docs/tech/access-control.md`, `D22`).
 */
export function parseNationalId(
  raw: string,
  options: ParseNationalIdOptions = {},
): NationalIdParseResult {
  const locale: Locale = options.locale ?? 'ar';
  const minAge = options.minAge ?? 18;
  const now = options.now ?? new Date();

  const normalized = raw.replace(/\s+/g, '');
  if (!/^\d{14}$/.test(normalized)) {
    return {
      ok: false,
      errorCode: 'INVALID_LENGTH',
      error: NATIONAL_ID_MESSAGES[locale].INVALID_LENGTH,
    };
  }

  const centuryDigit = normalized.charAt(0);
  if (centuryDigit !== '2' && centuryDigit !== '3') {
    return {
      ok: false,
      errorCode: 'INVALID_CENTURY',
      error: NATIONAL_ID_MESSAGES[locale].INVALID_CENTURY,
    };
  }

  const year = (centuryDigit === '2' ? 1900 : 2000) + Number(normalized.slice(1, 3));
  const month = Number(normalized.slice(3, 5));
  const day = Number(normalized.slice(5, 7));

  if (month < 1 || month > 12 || day < 1 || day > 31) {
    return {
      ok: false,
      errorCode: 'INVALID_BIRTH_DATE',
      error: NATIONAL_ID_MESSAGES[locale].INVALID_BIRTH_DATE,
    };
  }

  const birth = new Date(year, month - 1, day);
  if (birth.getFullYear() !== year || birth.getMonth() !== month - 1 || birth.getDate() !== day) {
    return {
      ok: false,
      errorCode: 'INVALID_BIRTH_DATE',
      error: NATIONAL_ID_MESSAGES[locale].INVALID_BIRTH_DATE,
    };
  }

  if (birth.getTime() > now.getTime()) {
    return {
      ok: false,
      errorCode: 'FUTURE_BIRTH_DATE',
      error: NATIONAL_ID_MESSAGES[locale].FUTURE_BIRTH_DATE,
    };
  }

  const govCode = normalized.slice(7, 9);
  if (!isGovernorateCode(govCode)) {
    return {
      ok: false,
      errorCode: 'UNKNOWN_GOVERNORATE',
      error: NATIONAL_ID_MESSAGES[locale].UNKNOWN_GOVERNORATE,
    };
  }

  let age = now.getFullYear() - year;
  if (now.getMonth() < month - 1 || (now.getMonth() === month - 1 && now.getDate() < day)) {
    age -= 1;
  }

  if (minAge > 0 && age < minAge) {
    return {
      ok: false,
      errorCode: 'BELOW_MIN_AGE',
      error: formatBelowMinAgeMessage(locale, age, minAge),
    };
  }

  const pad2 = (n: number): string => String(n).padStart(2, '0');
  const genderDigit = Number(normalized.charAt(12));
  const gender = genderDigit % 2 === 1 ? 'male' : 'female';
  const genderLabel =
    locale === 'ar' ? (gender === 'male' ? 'ذكر' : 'أنثى') : gender === 'male' ? 'Male' : 'Female';

  return {
    ok: true,
    normalized,
    age,
    governorateCode: govCode,
    governorateName: EGYPTIAN_GOVERNORATES[govCode][locale],
    birthDate: `${pad2(day)}/${pad2(month)}/${year}`,
    birthDateIso: `${year}-${pad2(month)}-${pad2(day)}`,
    gender,
    genderLabel,
  };
}

/**
 * Structural + calendar-date + governorate check matching `access-control.md`
 * (without enforcing an age floor unless `minAge` > 0 is passed).
 */
export function isValidNationalIdStructural(raw: string, minAge = 0): boolean {
  return parseNationalId(raw, { minAge }).ok;
}

/**
 * Masks an Egyptian National ID for display, keeping only the last 4 digits.
 */
export function maskNationalId(id: NationalId | string): string {
  const clean = id.replace(/\s+/g, '');
  if (clean.length < 4) {
    return '**************';
  }
  return `${'*'.repeat(clean.length - 4)}${clean.slice(-4)}`;
}

/**
 * CLDR Arabic 6-form plural rules (`zero`, `one`, `two`, `few`, `many`, `other`)
 * using Western Arabic numerals (`ar-EG-u-nu-latn` / `en-US`) per
 * `docs/tech/localization.md`.
 */
export type PluralCategory = 'zero' | 'one' | 'two' | 'few' | 'many' | 'other';

export interface PluralForms {
  readonly zero?: string | undefined;
  readonly one?: string | undefined;
  readonly two?: string | undefined;
  readonly few?: string | undefined;
  readonly many?: string | undefined;
  readonly other: string;
}

function getIntlLocale(locale: Locale): string {
  return locale === 'ar' ? 'ar-EG-u-nu-latn' : 'en-US';
}

export function formatNumber(value: number, locale: Locale = 'ar'): string {
  return new Intl.NumberFormat(getIntlLocale(locale)).format(value);
}

export function formatPlural(count: number, locale: Locale, forms: PluralForms): string {
  const rules = new Intl.PluralRules(locale);
  const category = rules.select(count) as PluralCategory;
  const template = forms[category] ?? forms.other;
  return template.replace(/\{count\}/g, formatNumber(count, locale));
}

export function formatDateTime(value: string | Date, locale: Locale = 'ar'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(date);
}

export function formatDate(value: string | Date, locale: Locale = 'ar'): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  return new Intl.DateTimeFormat(getIntlLocale(locale), {
    dateStyle: 'medium',
  }).format(date);
}

export function formatRelativeTime(
  value: string | Date,
  locale: Locale = 'ar',
  now: Date = new Date(),
): string {
  const date = typeof value === 'string' ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) {
    return '—';
  }
  const diffSeconds = (date.getTime() - now.getTime()) / 1000;
  const absSeconds = Math.abs(diffSeconds);
  if (absSeconds < 60) {
    return locale === 'ar' ? 'الآن' : 'just now';
  }
  const rtf = new Intl.RelativeTimeFormat(getIntlLocale(locale), { numeric: 'auto' });
  if (absSeconds < 3600) {
    return rtf.format(Math.round(diffSeconds / 60), 'minute');
  }
  if (absSeconds < 86400) {
    return rtf.format(Math.round(diffSeconds / 3600), 'hour');
  }
  return rtf.format(Math.round(diffSeconds / 86400), 'day');
}

const TICKET_STATUS_LABELS: Readonly<Record<TicketStatus, Readonly<Record<Locale, string>>>> = {
  Received: {
    ar: 'تم الاستلام',
    en: 'Received',
  },
  Declined: {
    ar: 'مرفوض عند الفحص المبدئي',
    en: 'Declined',
  },
  Pending: {
    ar: 'قيد المراجعة',
    en: 'Pending Review',
  },
  Approved: {
    ar: 'معتمد — بانتظار التوجيه',
    en: 'Approved',
  },
  Dismissed: {
    ar: 'مغلق (غير مطابق)',
    en: 'Dismissed',
  },
  'In Progress': {
    ar: 'قيد التنفيذ الميداني',
    en: 'In Progress',
  },
  Verifying: {
    ar: 'بانتظار تأكيد الإنجاز',
    en: 'Verifying',
  },
  Done: {
    ar: 'تم الحل والإغلاق',
    en: 'Done',
  },
};

export function formatTicketStatus(status: TicketStatus, locale: Locale = 'ar'): string {
  return TICKET_STATUS_LABELS[status][locale];
}

const SEVERITY_LABELS: Readonly<Record<SeverityLevel, Readonly<Record<Locale, string>>>> = {
  Critical: { ar: 'حرجة', en: 'Critical' },
  High: { ar: 'عالية', en: 'High' },
  Medium: { ar: 'متوسطة', en: 'Medium' },
  Low: { ar: 'منخفضة', en: 'Low' },
  Unclassified: { ar: 'غير مصنفة', en: 'Unclassified' },
};

export function formatSeverity(severity: SeverityLevel, locale: Locale = 'en'): string {
  return SEVERITY_LABELS[severity][locale];
}

const STAFF_ROLE_LABELS: Readonly<Record<StaffRole, Readonly<Record<Locale, string>>>> = {
  reviewer: { ar: 'مراجع إداري', en: 'Department Reviewer' },
  maintenance: { ar: 'فريق الصيانة', en: 'Maintenance Crew' },
  super_admin: { ar: 'مشرف عام', en: 'Super Administrator' },
  admin: { ar: 'مدير النظام', en: 'Administrator' },
};

export function formatStaffRole(role: StaffRole, locale: Locale = 'en'): string {
  return STAFF_ROLE_LABELS[role][locale];
}

/**
 * Generates an external Google Maps coordinate link (`docs/plan.md` Task 5.3).
 */
export function getGoogleMapsUrl(lat: number, lon: number): string {
  return `https://www.google.com/maps?q=${encodeURIComponent(String(lat))},${encodeURIComponent(String(lon))}`;
}

/**
 * Typed UI message catalog for the citizen portal (`apps/portal/`) and shared
 * locale-aware helpers (`docs/tech/localization.md`).
 */
export const PORTAL_MESSAGES = {
  ar: {
    appTitle: 'بوابة شكاوى المواطنين',
    appSubtitle: 'نظام تلقي ومتابعة البلاغات البلدية',
    navSubmit: 'تقديم شكوى',
    navTrack: 'متابعة شكوى',
    languageToggle: 'English',
    submitTitle: 'تقديم شكوى جديدة',
    submitButton: 'إرسال الشكوى',
    submittingButton: 'جارٍ التحقق والإرسال...',
    authorityLabel: 'الجهة المختصة',
    authorityPlaceholder: 'اختر الجهة المعنية',
    descriptionLabel: 'وصف المشكلة',
    descriptionPlaceholder: 'اشرح المشكلة بوضوح مع ذكر أقرب معلم إن أمكن...',
    locationLabel: 'تحديد الموقع على الخريطة',
    addressLabel: 'العنوان أو أقرب معلم (اختياري)',
    addressPlaceholder: 'مثال: شارع النيل أمام مدرسة النيل',
    citizenNameLabel: 'الاسم الكامل',
    nationalIdLabel: 'الرقم القومي (14 رقمًا)',
    attachmentsLabel: 'صور توضيحية (اختياري — بحد أقصى 5 صور)',
    trackTitle: 'متابعة حالة الشكوى',
    ticketIdLabel: 'رقم التذكرة',
    ticketIdPlaceholder: 'أدخل رمز التذكرة المكون من 8 أحرف',
    trackButton: 'بحث',
    offlineBanner: 'لا يوجد اتصال بالإنترنت حاليًا',
    serviceUnavailable: 'خدمة التحقق غير متاحة مؤقتًا، يرجى المحاولة لاحقًا.',
    submittedHeading: 'تم استلام شكواك بنجاح',
    copyTicketId: 'نسخ رقم التذكرة',
  },
  en: {
    appTitle: 'Citizen Complaint Portal',
    appSubtitle: 'Municipal Issue Reporting & Tracking',
    navSubmit: 'Submit Complaint',
    navTrack: 'Track Complaint',
    languageToggle: 'العربية',
    submitTitle: 'Submit a New Complaint',
    submitButton: 'Submit Complaint',
    submittingButton: 'Validating & Submitting...',
    authorityLabel: 'Department / Authority',
    authorityPlaceholder: 'Select responsible department',
    descriptionLabel: 'Problem Description',
    descriptionPlaceholder: 'Describe the issue clearly and mention nearby landmarks...',
    locationLabel: 'Pin Location on Map',
    addressLabel: 'Street / Landmark (Optional)',
    addressPlaceholder: 'e.g. El-Nil Street in front of El-Nil School',
    citizenNameLabel: 'Full Name',
    nationalIdLabel: 'National ID (14 digits)',
    attachmentsLabel: 'Photos (Optional — up to 5 images)',
    trackTitle: 'Track Complaint Status',
    ticketIdLabel: 'Ticket ID',
    ticketIdPlaceholder: 'Enter 8-character ticket code',
    trackButton: 'Search',
    offlineBanner: 'You are currently offline',
    serviceUnavailable: 'Validation service is temporarily unavailable. Please try again shortly.',
    submittedHeading: 'Your complaint has been received',
    copyTicketId: 'Copy Ticket ID',
  },
} as const;

export type PortalMessageKey = keyof typeof PORTAL_MESSAGES.ar;

export function getPortalMessage(key: PortalMessageKey, locale: Locale = 'ar'): string {
  return PORTAL_MESSAGES[locale][key];
}

export function formatAttachmentCount(count: number, locale: Locale = 'ar'): string {
  if (locale === 'ar') {
    return formatPlural(count, 'ar', {
      zero: 'لا توجد صور مرفقة',
      one: 'صورة واحدة مرفقة',
      two: 'صورتان مرفقتان',
      few: '{count} صور مرفقة',
      many: '{count} صورة مرفقة',
      other: '{count} صورة مرفقة',
    });
  }
  return formatPlural(count, 'en', {
    zero: 'No photos attached',
    one: '{count} photo attached',
    other: '{count} photos attached',
  });
}
