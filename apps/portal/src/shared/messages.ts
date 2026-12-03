import {
  formatNumber,
  formatPlural,
  getPortalMessage,
  type NationalIdParseSuccess,
} from '@ccs/core/i18n';
import type { Locale } from '@ccs/core/types';

export interface PortalCopy {
  readonly brandTitle: string;
  readonly brandSubtitle: string;
  readonly navHome: string;
  readonly navSubmit: string;
  readonly navTrack: string;
  readonly navMyTickets: string;
  readonly navCitizenHome: string;
  readonly navProfile: string;
  readonly navLogin: string;
  readonly navRegister: string;
  readonly navLogout: string;
  readonly languageToggle: string;
  readonly offlineTitle: string;
  readonly offlineBanner: string;
  readonly menuOpenLabel: string;
  readonly menuCloseLabel: string;
  readonly footerNote: string;

  // Landing
  readonly landingEyebrow: string;
  readonly landingHeroTitle: string;
  readonly landingHeroBody: string;
  readonly landingCtaSubmit: string;
  readonly landingCtaTrack: string;
  readonly landingCtaTickets: string;
  readonly landingFeaturesHeading: string;
  readonly landingFeaturesSubtitle: string;
  readonly featureLocationTitle: string;
  readonly featureLocationBody: string;
  readonly featureTriageTitle: string;
  readonly featureTriageBody: string;
  readonly featureTrackingTitle: string;
  readonly featureTrackingBody: string;
  readonly landingStepsHeading: string;
  readonly landingStepsSubtitle: string;
  readonly step1Title: string;
  readonly step1Body: string;
  readonly step2Title: string;
  readonly step2Body: string;
  readonly step3Title: string;
  readonly step3Body: string;
  readonly step4Title: string;
  readonly step4Body: string;
  readonly landingBottomTitle: string;
  readonly landingBottomBody: string;

  // Auth
  readonly loginTitle: string;
  readonly loginSubtitle: string;
  readonly loginIdentifierLabel: string;
  readonly loginIdentifierPlaceholder: string;
  readonly loginPasswordLabel: string;
  readonly loginSubmit: string;
  readonly loginBusy: string;
  readonly loginFooterPrompt: string;
  readonly registerTitle: string;
  readonly registerSubtitle: string;
  readonly registerNameLabel: string;
  readonly registerNamePlaceholder: string;
  readonly registerPhoneLabel: string;
  readonly registerPhonePlaceholder: string;
  readonly registerNationalIdLabel: string;
  readonly registerNationalIdPlaceholder: string;
  readonly registerEmailLabel: string;
  readonly registerEmailPlaceholder: string;
  readonly registerPasswordLabel: string;
  readonly registerSubmit: string;
  readonly registerBusy: string;
  readonly registerFooterPrompt: string;
  readonly fullNameArabicError: string;
  readonly fullNameFourPartsError: string;
  readonly fullNameMinLettersError: string;
  readonly phoneInvalidError: string;
  readonly passwordMinError: string;
  readonly emailInvalidError: string;
  readonly nationalIdRequiredError: string;
  readonly identifierRequiredError: string;
  readonly passwordRequiredError: string;

  // Submit complaint
  readonly submitTitle: string;
  readonly submitSubtitle: string;
  readonly submitButton: string;
  readonly submittingButton: string;
  readonly authorityLabel: string;
  readonly authorityPlaceholder: string;
  readonly complaintTitleLabel: string;
  readonly complaintTitlePlaceholder: string;
  readonly descriptionLabel: string;
  readonly descriptionPlaceholder: string;
  readonly descriptionHint: string;
  readonly descriptionMinError: string;
  readonly authorityRequiredError: string;
  readonly locationSectionTitle: string;
  readonly locationRequiredError: string;
  readonly addressLabel: string;
  readonly addressPlaceholder: string;
  readonly governorateLabel: string;
  readonly governoratePlaceholder: string;
  readonly cityLabel: string;
  readonly cityPlaceholder: string;
  readonly citizenSectionTitle: string;
  readonly citizenSectionSubtitle: string;
  readonly citizenNameLabel: string;
  readonly citizenNamePlaceholder: string;
  readonly citizenNameError: string;
  readonly nationalIdLabel: string;
  readonly attachmentsSectionTitle: string;
  readonly attachmentsDropTitle: string;
  readonly attachmentsDropHint: string;
  readonly attachmentsAcceptLabel: string;
  readonly attachmentsRejectLabel: string;
  readonly attachmentsRemoveLabel: string;
  readonly attachmentsLimitError: string;
  readonly attachmentsUploadError: string;
  readonly submittedHeading: string;
  readonly submittedBody: string;
  readonly ticketIdLabel: string;
  readonly copyTicketId: string;
  readonly copiedTicketId: string;
  readonly trackThisTicket: string;
  readonly submitAnother: string;
  readonly rejectionHeading: string;

  // Map picker
  readonly mapUseLocation: string;
  readonly mapLocating: string;
  readonly mapStreetLayer: string;
  readonly mapSatelliteLayer: string;
  readonly mapCoordsLabel: string;
  readonly mapCoordsApply: string;
  readonly mapCoordsError: string;
  readonly mapHintIdle: string;
  readonly mapHintLocating: string;
  readonly mapHintDenied: string;
  readonly mapHintUnsupported: string;
  readonly mapHintReady: string;
  readonly mapHintPoor: string;
  readonly mapOutsideEgypt: string;
  readonly mapAccuracyLabel: string;
  readonly mapAccuracyExcellent: string;
  readonly mapAccuracyGood: string;
  readonly mapAccuracyPoor: string;
  readonly mapLoading: string;

  // Tracking
  readonly trackTitle: string;
  readonly trackSubtitle: string;
  readonly ticketIdPlaceholder: string;
  readonly trackButton: string;
  readonly trackSearching: string;
  readonly trackNotFoundTitle: string;
  readonly trackNotFoundBody: string;
  readonly trackDepartmentLabel: string;
  readonly trackCategoryLabel: string;
  readonly trackCreatedLabel: string;
  readonly trackUpdatedLabel: string;
  readonly trackDeclineReasonLabel: string;
  readonly trackPendingClassification: string;

  // Citizen Home, My Tickets, Detail, Profile
  readonly citizenHomeGreeting: string;
  readonly citizenHomeSubtitle: string;
  readonly statTotalLabel: string;
  readonly statActiveLabel: string;
  readonly statCompletedLabel: string;
  readonly recentTicketsTitle: string;
  readonly viewAllTickets: string;
  readonly myTicketsTitle: string;
  readonly myTicketsSubtitle: string;
  readonly statusFilterLabel: string;
  readonly statusFilterAll: string;
  readonly emptyTicketsTitle: string;
  readonly emptyTicketsBody: string;
  readonly emptyFilteredTitle: string;
  readonly authRequiredTitle: string;
  readonly authRequiredBody: string;
  readonly retryLabel: string;
  readonly refreshLabel: string;
  readonly backToTickets: string;
  readonly detailHeadingPrefix: string;
  readonly detailUntitled: string;
  readonly detailDescriptionTitle: string;
  readonly detailLocationTitle: string;
  readonly detailAttachmentsTitle: string;
  readonly detailTimelineTitle: string;
  readonly detailAuditTitle: string;
  readonly detailNoAudit: string;
  readonly detailOpenMaps: string;
  readonly detailPendingReviewNotice: string;
  readonly profileTitle: string;
  readonly profileSubtitle: string;
  readonly profileCardTitle: string;
  readonly profileAccountType: string;
  readonly profileCitizenRole: string;
  readonly profileReadOnlyNote: string;
  readonly notProvided: string;

  // System states & App Router pages
  readonly loadingData: string;
  readonly refreshingData: string;
  readonly notFoundTitle: string;
  readonly notFoundBody: string;
  readonly routeErrorTitle: string;
  readonly backToHome: string;
}

const AR_COPY: PortalCopy = {
  brandTitle: getPortalMessage('appTitle', 'ar'),
  brandSubtitle: getPortalMessage('appSubtitle', 'ar'),
  navHome: 'الرئيسية',
  navSubmit: getPortalMessage('navSubmit', 'ar'),
  navTrack: getPortalMessage('navTrack', 'ar'),
  navMyTickets: 'بلاغاتي',
  navCitizenHome: 'ملخص البلاغات',
  navProfile: 'حسابي',
  navLogin: 'تسجيل الدخول',
  navRegister: 'إنشاء حساب',
  navLogout: 'تسجيل الخروج',
  languageToggle: getPortalMessage('languageToggle', 'ar'),
  offlineTitle: 'انقطاع الاتصال',
  offlineBanner: getPortalMessage('offlineBanner', 'ar'),
  menuOpenLabel: 'فتح القائمة',
  menuCloseLabel: 'إغلاق القائمة',
  footerNote: 'بوابة إلكترونية موحدة لتلقي بلاغات المرافق والخدمات البلدية ومتابعة تنفيذها.',

  landingEyebrow: 'الخدمات البلدية الرقمية',
  landingHeroTitle: 'بلّغ عن المشكلة في شارعك، وتابع إصلاحها خطوة بخطوة.',
  landingHeroBody:
    'منصة موحدة لاستقبال بلاغات المياه والكهرباء والطرق والنظافة مع تحديد الموقع بدقة ومتابعة حالة التذكرة بشفافية كاملة.',
  landingCtaSubmit: getPortalMessage('navSubmit', 'ar'),
  landingCtaTrack: getPortalMessage('navTrack', 'ar'),
  landingCtaTickets: 'استعراض بلاغاتي',
  landingFeaturesHeading: 'كيف تساعدك البوابة؟',
  landingFeaturesSubtitle: 'تجربة واضحة من لحظة تقديم الشكوى حتى إغلاقها بعد التحقق الميداني.',
  featureLocationTitle: 'تحديد موقع دقيق',
  featureLocationBody: 'حدد موقع المشكلة على الخريطة أو عبر GPS مع إضافة وصف وأقرب معلم.',
  featureTriageTitle: 'توجيه ومراجعة موثوقة',
  featureTriageBody: 'يتم التحقق من مطابقة الجهة المختصة وتصنيف البلاغ لمساعدة فريق المراجعة.',
  featureTrackingTitle: 'متابعة لحظية برقم التذكرة',
  featureTrackingBody: 'احصل على رمز تذكرة فريد لمتابعة كل مرحلة من الاستلام حتى تمام الإصلاح.',
  landingStepsHeading: 'مراحل معالجة البلاغ',
  landingStepsSubtitle: 'أربع خطوات واضحة تضمن وصول شكواك للجهة المسؤولة.',
  step1Title: 'تقديم الشكوى',
  step1Body: 'اختر الجهة المختصة وأدخل الوصف وموقع الدبوس والبيانات الأساسية.',
  step2Title: 'الفحص والتوجيه',
  step2Body: 'تُراجع الشكوى وتُصنف حسب الأولوية ضمن الجهة المعنية.',
  step3Title: 'الإسناد الميداني',
  step3Body: 'يعتمد المراجع البلاغ ويسند المهمة إلى فريق الصيانة المختص.',
  step4Title: 'التنفيذ والتحقق',
  step4Body: 'ينفذ الفريق الإصلاح ويرفع ما يثبت الإنجاز قبل إغلاق البلاغ.',
  landingBottomTitle: 'هل رصدت مشكلة تحتاج لتدخل عاجل؟',
  landingBottomBody: 'قدّم بلاغك الآن في دقائق واحصل على رقم متابعة فوري.',

  loginTitle: 'تسجيل الدخول',
  loginSubtitle: 'ادخل برقم الموبايل أو البريد الإلكتروني لمتابعة بلاغاتك.',
  loginIdentifierLabel: 'رقم الموبايل أو البريد الإلكتروني',
  loginIdentifierPlaceholder: '01012345678 أو name@example.com',
  loginPasswordLabel: 'كلمة المرور',
  loginSubmit: 'دخول',
  loginBusy: 'جارٍ تسجيل الدخول...',
  loginFooterPrompt: 'مستخدم جديد؟',
  registerTitle: 'إنشاء حساب مواطن',
  registerSubtitle: 'سجّل بياناتك الأساسية لربط بلاغاتك ومتابعتها بسهولة.',
  registerNameLabel: 'الاسم الرباعي بالعربية',
  registerNamePlaceholder: 'مثال: أحمد محمد علي حسن',
  registerPhoneLabel: 'رقم الموبايل المصري',
  registerPhonePlaceholder: '01012345678',
  registerNationalIdLabel: getPortalMessage('nationalIdLabel', 'ar'),
  registerNationalIdPlaceholder: '14 رقمًا بدون مسافات',
  registerEmailLabel: 'البريد الإلكتروني (اختياري)',
  registerEmailPlaceholder: 'name@example.com',
  registerPasswordLabel: 'كلمة المرور',
  registerSubmit: 'إنشاء الحساب',
  registerBusy: 'جارٍ إنشاء الحساب...',
  registerFooterPrompt: 'لديك حساب بالفعل؟',
  fullNameArabicError: 'اكتب الاسم بالحروف العربية فقط',
  fullNameFourPartsError: 'اكتب الاسم رباعيًا (الأول والأب والجد واللقب)',
  fullNameMinLettersError: 'كل جزء من الاسم لا يقل عن حرفين',
  phoneInvalidError: 'أدخل رقم موبايل مصري صحيح (مثال: 01012345678)',
  passwordMinError: 'كلمة المرور لا تقل عن 8 أحرف',
  emailInvalidError: 'صيغة البريد الإلكتروني غير صحيحة',
  nationalIdRequiredError: 'الرقم القومي مطلوب',
  identifierRequiredError: 'أدخل رقم الموبايل أو البريد الإلكتروني',
  passwordRequiredError: 'أدخل كلمة المرور',

  submitTitle: getPortalMessage('submitTitle', 'ar'),
  submitSubtitle: 'املأ تفاصيل المشكلة وحدد موقعها على الخريطة لإرسال البلاغ للجهة المختصة.',
  submitButton: getPortalMessage('submitButton', 'ar'),
  submittingButton: getPortalMessage('submittingButton', 'ar'),
  authorityLabel: getPortalMessage('authorityLabel', 'ar'),
  authorityPlaceholder: getPortalMessage('authorityPlaceholder', 'ar'),
  complaintTitleLabel: 'عنوان مختصر للبلاغ (اختياري)',
  complaintTitlePlaceholder: 'مثال: كسر ماسورة مياه أمام المدرسة',
  descriptionLabel: getPortalMessage('descriptionLabel', 'ar'),
  descriptionPlaceholder: getPortalMessage('descriptionPlaceholder', 'ar'),
  descriptionHint: 'اشرح المشكلة بوضوح (10 أحرف على الأقل) دون إدخال بيانات حساسة زائدة.',
  descriptionMinError: 'يجب أن يكون وصف المشكلة 10 أحرف على الأقل',
  authorityRequiredError: 'يرجى اختيار الجهة المختصة',
  locationSectionTitle: getPortalMessage('locationLabel', 'ar'),
  locationRequiredError: 'يرجى تحديد موقع المشكلة على الخريطة أو إدخال الإحداثيات',
  addressLabel: getPortalMessage('addressLabel', 'ar'),
  addressPlaceholder: getPortalMessage('addressPlaceholder', 'ar'),
  governorateLabel: 'المحافظة (اختياري)',
  governoratePlaceholder: 'مثال: القاهرة',
  cityLabel: 'المدينة / الحي (اختياري)',
  cityPlaceholder: 'مثال: المعادي',
  citizenSectionTitle: 'بيانات مقدم البلاغ',
  citizenSectionSubtitle: 'تُحفظ للتحقق الإداري ولا تُمرر إلى نماذج التحليل الآلي.',
  citizenNameLabel: getPortalMessage('citizenNameLabel', 'ar'),
  citizenNamePlaceholder: 'أدخل الاسم الكامل',
  citizenNameError: 'أدخل الاسم الكامل (حرفان على الأقل)',
  nationalIdLabel: getPortalMessage('nationalIdLabel', 'ar'),
  attachmentsSectionTitle: getPortalMessage('attachmentsLabel', 'ar'),
  attachmentsDropTitle: 'اسحب الصور هنا أو اضغط للاختيار',
  attachmentsDropHint: 'JPEG أو PNG فقط — بحد أقصى 5 صور وحجم 5 ميجابايت لكل صورة',
  attachmentsAcceptLabel: 'أفلت الصور هنا لإرفاقها',
  attachmentsRejectLabel: 'نوع الملف أو حجمه غير مسموح به',
  attachmentsRemoveLabel: 'إزالة الصورة',
  attachmentsLimitError: 'الحد الأقصى للمرفقات هو 5 صور',
  attachmentsUploadError: 'تعذر رفع الصور المرفقة. تحقق من الاتصال وحاول مجددًا.',
  submittedHeading: getPortalMessage('submittedHeading', 'ar'),
  submittedBody: 'احتفظ برقم التذكرة التالي لمتابعة حالة الشكوى في أي وقت.',
  ticketIdLabel: getPortalMessage('ticketIdLabel', 'ar'),
  copyTicketId: getPortalMessage('copyTicketId', 'ar'),
  copiedTicketId: 'تم النسخ',
  trackThisTicket: 'متابعة التذكرة الآن',
  submitAnother: 'تقديم شكوى أخرى',
  rejectionHeading: 'تم رفض البلاغ عند التحقق المبدئي',

  mapUseLocation: 'استخدام موقعي الحالي',
  mapLocating: 'جارٍ تحديد الموقع...',
  mapStreetLayer: 'خريطة الشوارع',
  mapSatelliteLayer: 'صور الأقمار الصناعية',
  mapCoordsLabel: 'إحداثيات يدوية (خط العرض، خط الطول)',
  mapCoordsApply: 'تطبيق الإحداثيات',
  mapCoordsError: 'أدخل الإحداثيات بصيغة صحيحة مثل: 30.0444, 31.2357',
  mapHintIdle: 'اضغط على الخريطة لوضع الدبوس أو اسحب الدبوس لتعديل الموقع.',
  mapHintLocating: 'جارٍ التقاط أدق إشارة GPS متاحة...',
  mapHintDenied: 'تعذر الوصول لموقع المتصفح. يمكنك الضغط مباشرة على الخريطة.',
  mapHintUnsupported: 'المتصفح لا يدعم تحديد الموقع التلقائي. حدد الموقع على الخريطة.',
  mapHintReady: 'تم تحديد الموقع. يمكنك سحب الدبوس للضبط الدقيق.',
  mapHintPoor: 'دقة GPS منخفضة؛ استخدم طبقة الأقمار الصناعية لضبط الدبوس يدويًا.',
  mapOutsideEgypt: 'الإحداثيات المحددة خارج النطاق الجغرافي لمصر — يرجى المراجعة.',
  mapAccuracyLabel: 'دقة GPS',
  mapAccuracyExcellent: 'ممتازة',
  mapAccuracyGood: 'جيدة',
  mapAccuracyPoor: 'ضعيفة',
  mapLoading: 'جارٍ تحميل الخريطة...',

  trackTitle: getPortalMessage('trackTitle', 'ar'),
  trackSubtitle: 'أدخل رمز التذكرة المكون من 8 أحرف للاطلاع على آخر حالة للمعالجة.',
  ticketIdPlaceholder: getPortalMessage('ticketIdPlaceholder', 'ar'),
  trackButton: getPortalMessage('trackButton', 'ar'),
  trackSearching: 'جارٍ البحث...',
  trackNotFoundTitle: 'لم يتم العثور على تذكرة مطابقة',
  trackNotFoundBody: 'تأكد من صحة رمز التذكرة المكون من 8 أحرف (بدون 0/O أو 1/I/L) وحاول مرة أخرى.',
  trackDepartmentLabel: 'الجهة المختصة',
  trackCategoryLabel: 'التصنيف',
  trackCreatedLabel: 'تاريخ التقديم',
  trackUpdatedLabel: 'آخر تحديث',
  trackDeclineReasonLabel: 'سبب الرفض',
  trackPendingClassification: 'قيد التصنيف',

  citizenHomeGreeting: 'أهلاً بك في بوابة المواطن',
  citizenHomeSubtitle: 'تابع حالة بلاغاتك أو قدّم بلاغًا جديدًا بسهولة.',
  statTotalLabel: 'إجمالي البلاغات',
  statActiveLabel: 'قيد المعالجة',
  statCompletedLabel: 'مكتملة',
  recentTicketsTitle: 'أحدث البلاغات',
  viewAllTickets: 'عرض جميع البلاغات',
  myTicketsTitle: 'بلاغاتي',
  myTicketsSubtitle: 'سجل البلاغات المقدمة وحالة كل منها.',
  statusFilterLabel: 'تصفية حسب الحالة',
  statusFilterAll: 'جميع الحالات',
  emptyTicketsTitle: 'لا توجد بلاغات مسجلة حتى الآن',
  emptyTicketsBody: 'يمكنك تقديم أول بلاغ لك من خلال النموذج الإلكتروني.',
  emptyFilteredTitle: 'لا توجد بلاغات مطابقة للتصفية الحالية',
  authRequiredTitle: 'يرجى تسجيل الدخول أولاً',
  authRequiredBody:
    'لعرض سجل بلاغاتك وملفك الشخصي يلزم تسجيل الدخول، أو يمكنك المتابعة باستخدام رقم التذكرة مباشرة.',
  retryLabel: 'إعادة المحاولة',
  refreshLabel: 'تحديث',
  backToTickets: 'العودة إلى بلاغاتي',
  detailHeadingPrefix: 'بلاغ رقم',
  detailUntitled: 'بلاغ بلدي',
  detailDescriptionTitle: 'وصف البلاغ',
  detailLocationTitle: 'الموقع الجغرافي',
  detailAttachmentsTitle: 'المرفقات',
  detailTimelineTitle: 'مراحل الحالة',
  detailAuditTitle: 'سجل التحديثات',
  detailNoAudit: 'لا توجد تحديثات مسجلة بعد.',
  detailOpenMaps: 'فتح في خرائط جوجل',
  detailPendingReviewNotice: 'بلاغك قيد مراجعة الجهة المختصة وسيتم تحديث الحالة فور اتخاذ إجراء.',
  profileTitle: 'حسابي',
  profileSubtitle: 'بيانات حسابك المسجلة في بوابة شكاوى المواطنين.',
  profileCardTitle: 'البيانات الشخصية',
  profileAccountType: 'نوع الحساب',
  profileCitizenRole: 'مواطن',
  profileReadOnlyNote:
    'بيانات الحساب للعرض فقط. يمكنك استخدام خدمة تقديم ومتابعة البلاغات في أي وقت.',
  notProvided: '—',

  loadingData: 'جارٍ تحميل البيانات...',
  refreshingData: 'جارٍ تحديث البيانات...',
  notFoundTitle: 'الصفحة غير موجودة',
  notFoundBody:
    'الرابط المطلوب غير متاح أو تم نقله. يمكنك العودة إلى الصفحة الرئيسية أو متابعة شكوى برقم التذكرة.',
  routeErrorTitle: 'حدث خطأ أثناء عرض الصفحة',
  backToHome: 'العودة إلى الرئيسية',
};

const EN_COPY: PortalCopy = {
  brandTitle: getPortalMessage('appTitle', 'en'),
  brandSubtitle: getPortalMessage('appSubtitle', 'en'),
  navHome: 'Home',
  navSubmit: getPortalMessage('navSubmit', 'en'),
  navTrack: getPortalMessage('navTrack', 'en'),
  navMyTickets: 'My Complaints',
  navCitizenHome: 'Citizen Home',
  navProfile: 'Profile',
  navLogin: 'Sign In',
  navRegister: 'Register',
  navLogout: 'Sign Out',
  languageToggle: getPortalMessage('languageToggle', 'en'),
  offlineTitle: 'Offline',
  offlineBanner: getPortalMessage('offlineBanner', 'en'),
  menuOpenLabel: 'Open menu',
  menuCloseLabel: 'Close menu',
  footerNote: 'Unified municipal complaint intake and public ticket tracking portal.',

  landingEyebrow: 'Digital Municipal Services',
  landingHeroTitle: 'Report neighborhood issues and track every step toward resolution.',
  landingHeroBody:
    'A single portal for reporting water, electricity, roads, and sanitation issues with exact map coordinates and transparent ticket status tracking.',
  landingCtaSubmit: getPortalMessage('navSubmit', 'en'),
  landingCtaTrack: getPortalMessage('navTrack', 'en'),
  landingCtaTickets: 'View My Complaints',
  landingFeaturesHeading: 'How the portal works for you',
  landingFeaturesSubtitle: 'Clear intake, verified routing, and transparent closure.',
  featureLocationTitle: 'Pinpoint Location',
  featureLocationBody:
    'Drop a pin on the interactive map or use GPS, plus optional landmark notes.',
  featureTriageTitle: 'Consistent Authority Routing',
  featureTriageBody:
    'Submissions are checked against the selected department and prepared for human review.',
  featureTrackingTitle: '8-Character Ticket Tracking',
  featureTrackingBody:
    'Receive a unique ticket code immediately to track progress from intake to closure.',
  landingStepsHeading: 'Complaint Lifecycle',
  landingStepsSubtitle: 'Four transparent steps from submission to verified fix.',
  step1Title: 'Submit Report',
  step1Body: 'Select the department, describe the problem, and drop a pin.',
  step2Title: 'Screening & Categorization',
  step2Body: 'The complaint is checked and routed to the department review queue.',
  step3Title: 'Crew Assignment',
  step3Body: 'A department reviewer approves the report and dispatches a field crew.',
  step4Title: 'Fix & Verification',
  step4Body: 'The crew completes the repair and submits proof before closure.',
  landingBottomTitle: 'Spot a municipal issue nearby?',
  landingBottomBody: 'Submit your report in minutes and get an instant tracking code.',

  loginTitle: 'Sign In',
  loginSubtitle: 'Sign in with your mobile number or email to view your complaints.',
  loginIdentifierLabel: 'Mobile Number or Email',
  loginIdentifierPlaceholder: '01012345678 or name@example.com',
  loginPasswordLabel: 'Password',
  loginSubmit: 'Sign In',
  loginBusy: 'Signing in...',
  loginFooterPrompt: 'New citizen?',
  registerTitle: 'Create Citizen Account',
  registerSubtitle: 'Register your details to link and monitor your submitted complaints.',
  registerNameLabel: 'Full Arabic Name (4 parts)',
  registerNamePlaceholder: 'e.g. أحمد محمد علي حسن',
  registerPhoneLabel: 'Egyptian Mobile Number',
  registerPhonePlaceholder: '01012345678',
  registerNationalIdLabel: getPortalMessage('nationalIdLabel', 'en'),
  registerNationalIdPlaceholder: '14 digits without spaces',
  registerEmailLabel: 'Email (Optional)',
  registerEmailPlaceholder: 'name@example.com',
  registerPasswordLabel: 'Password',
  registerSubmit: 'Create Account',
  registerBusy: 'Creating account...',
  registerFooterPrompt: 'Already have an account?',
  fullNameArabicError: 'Enter the name using Arabic letters only',
  fullNameFourPartsError: 'Enter a 4-part full name (first, father, grandfather, family)',
  fullNameMinLettersError: 'Each name part must be at least 2 letters',
  phoneInvalidError: 'Enter a valid Egyptian mobile number (e.g. 01012345678)',
  passwordMinError: 'Password must be at least 8 characters',
  emailInvalidError: 'Invalid email address format',
  nationalIdRequiredError: 'National ID is required',
  identifierRequiredError: 'Enter your mobile number or email',
  passwordRequiredError: 'Enter your password',

  submitTitle: getPortalMessage('submitTitle', 'en'),
  submitSubtitle: 'Provide the issue details and drop a map pin to route your complaint.',
  submitButton: getPortalMessage('submitButton', 'en'),
  submittingButton: getPortalMessage('submittingButton', 'en'),
  authorityLabel: getPortalMessage('authorityLabel', 'en'),
  authorityPlaceholder: getPortalMessage('authorityPlaceholder', 'en'),
  complaintTitleLabel: 'Short Title (Optional)',
  complaintTitlePlaceholder: 'e.g. Burst water pipe near school',
  descriptionLabel: getPortalMessage('descriptionLabel', 'en'),
  descriptionPlaceholder: getPortalMessage('descriptionPlaceholder', 'en'),
  descriptionHint:
    'Describe the issue clearly (at least 10 characters) without unnecessary personal data.',
  descriptionMinError: 'Description must be at least 10 characters',
  authorityRequiredError: 'Please select the responsible department',
  locationSectionTitle: getPortalMessage('locationLabel', 'en'),
  locationRequiredError: 'Please pick a location on the map or enter coordinates',
  addressLabel: getPortalMessage('addressLabel', 'en'),
  addressPlaceholder: getPortalMessage('addressPlaceholder', 'en'),
  governorateLabel: 'Governorate (Optional)',
  governoratePlaceholder: 'e.g. Cairo',
  cityLabel: 'City / District (Optional)',
  cityPlaceholder: 'e.g. Maadi',
  citizenSectionTitle: 'Reporter Details',
  citizenSectionSubtitle: 'Recorded for municipal verification and masked before any AI call.',
  citizenNameLabel: getPortalMessage('citizenNameLabel', 'en'),
  citizenNamePlaceholder: 'Enter full name',
  citizenNameError: 'Full name must be at least 2 characters',
  nationalIdLabel: getPortalMessage('nationalIdLabel', 'en'),
  attachmentsSectionTitle: getPortalMessage('attachmentsLabel', 'en'),
  attachmentsDropTitle: 'Drop photos here or click to browse',
  attachmentsDropHint: 'JPEG or PNG only — up to 5 photos, max 5 MB each',
  attachmentsAcceptLabel: 'Drop photos to attach',
  attachmentsRejectLabel: 'Unsupported file type or size limit exceeded',
  attachmentsRemoveLabel: 'Remove photo',
  attachmentsLimitError: 'Maximum 5 attachments allowed',
  attachmentsUploadError: 'Failed to upload photos. Please check your connection and try again.',
  submittedHeading: getPortalMessage('submittedHeading', 'en'),
  submittedBody: 'Save this Ticket ID to track progress at any time.',
  ticketIdLabel: getPortalMessage('ticketIdLabel', 'en'),
  copyTicketId: getPortalMessage('copyTicketId', 'en'),
  copiedTicketId: 'Copied',
  trackThisTicket: 'Track This Ticket',
  submitAnother: 'Submit Another Complaint',
  rejectionHeading: 'Complaint Declined During Screening',

  mapUseLocation: 'Use My Current Location',
  mapLocating: 'Locating...',
  mapStreetLayer: 'Street Map',
  mapSatelliteLayer: 'Satellite',
  mapCoordsLabel: 'Manual Coordinates (lat, lon)',
  mapCoordsApply: 'Apply Coordinates',
  mapCoordsError: 'Enter coordinates as: 30.0444, 31.2357',
  mapHintIdle: 'Click the map to place the pin or drag it to refine the exact spot.',
  mapHintLocating: 'Refining GPS accuracy...',
  mapHintDenied: 'Location permission denied. Click directly on the map to drop the pin.',
  mapHintUnsupported: 'Geolocation is unavailable. Click on the map to drop the pin.',
  mapHintReady: 'Location pinned. Drag the marker if you need finer placement.',
  mapHintPoor: 'GPS accuracy is weak; switch to Satellite layer and adjust the pin manually.',
  mapOutsideEgypt: 'Selected coordinates are outside Egypt bounds — please double-check.',
  mapAccuracyLabel: 'GPS accuracy',
  mapAccuracyExcellent: 'Excellent',
  mapAccuracyGood: 'Good',
  mapAccuracyPoor: 'Weak',
  mapLoading: 'Loading map...',

  trackTitle: getPortalMessage('trackTitle', 'en'),
  trackSubtitle: 'Enter your 8-character Ticket ID to check the current status.',
  ticketIdPlaceholder: getPortalMessage('ticketIdPlaceholder', 'en'),
  trackButton: getPortalMessage('trackButton', 'en'),
  trackSearching: 'Searching...',
  trackNotFoundTitle: 'No matching ticket found',
  trackNotFoundBody: 'Verify the 8-character Ticket ID (excluding 0/O and 1/I/L) and try again.',
  trackDepartmentLabel: 'Department',
  trackCategoryLabel: 'Category',
  trackCreatedLabel: 'Submitted',
  trackUpdatedLabel: 'Last Updated',
  trackDeclineReasonLabel: 'Decline Reason',
  trackPendingClassification: 'Pending classification',

  citizenHomeGreeting: 'Welcome to the Citizen Portal',
  citizenHomeSubtitle: 'Monitor your active reports or submit a new complaint.',
  statTotalLabel: 'Total Complaints',
  statActiveLabel: 'In Progress',
  statCompletedLabel: 'Completed',
  recentTicketsTitle: 'Recent Complaints',
  viewAllTickets: 'View all complaints',
  myTicketsTitle: 'My Complaints',
  myTicketsSubtitle: 'All complaints submitted under your account and their current status.',
  statusFilterLabel: 'Filter by status',
  statusFilterAll: 'All statuses',
  emptyTicketsTitle: 'No complaints submitted yet',
  emptyTicketsBody: 'Submit your first complaint using the online intake form.',
  emptyFilteredTitle: 'No complaints match the selected filter',
  authRequiredTitle: 'Sign in required',
  authRequiredBody:
    'Sign in to view your account history, or track any complaint anonymously using its Ticket ID.',
  retryLabel: 'Retry',
  refreshLabel: 'Refresh',
  backToTickets: 'Back to My Complaints',
  detailHeadingPrefix: 'Ticket',
  detailUntitled: 'Municipal Complaint',
  detailDescriptionTitle: 'Complaint Description',
  detailLocationTitle: 'Location',
  detailAttachmentsTitle: 'Attachments',
  detailTimelineTitle: 'Lifecycle Progress',
  detailAuditTitle: 'Status History',
  detailNoAudit: 'No status updates recorded yet.',
  detailOpenMaps: 'Open in Google Maps',
  detailPendingReviewNotice:
    'Your complaint is awaiting department review. Status updates appear here once reviewed.',
  profileTitle: 'My Profile',
  profileSubtitle: 'Your registered citizen account details.',
  profileCardTitle: 'Personal Information',
  profileAccountType: 'Account Type',
  profileCitizenRole: 'Citizen',
  profileReadOnlyNote: 'Account fields are read-only in this portal.',
  notProvided: '—',

  loadingData: 'Loading data...',
  refreshingData: 'Refreshing data...',
  notFoundTitle: 'Page not found',
  notFoundBody:
    'The requested page could not be found. Return to the home page or track a complaint by Ticket ID.',
  routeErrorTitle: 'Something went wrong',
  backToHome: 'Back to Home',
};

const COPY_BY_LOCALE: Readonly<Record<Locale, PortalCopy>> = {
  ar: AR_COPY,
  en: EN_COPY,
};

export function getPortalCopy(locale: Locale): PortalCopy {
  return COPY_BY_LOCALE[locale];
}

export function formatNationalIdVerified(parsed: NationalIdParseSuccess, locale: Locale): string {
  const ageText = formatNumber(parsed.age, locale);
  return locale === 'ar'
    ? `تم التحقق — تاريخ الميلاد ${parsed.birthDate}، العمر ${ageText} سنة، ${parsed.governorateName}`
    : `Verified — DOB ${parsed.birthDate}, Age ${ageText}, ${parsed.governorateName}`;
}

export function formatTicketCount(count: number, locale: Locale): string {
  if (locale === 'ar') {
    return formatPlural(count, 'ar', {
      zero: 'لا توجد بلاغات',
      one: 'بلاغ واحد',
      two: 'بلاغان',
      few: '{count} بلاغات',
      many: '{count} بلاغًا',
      other: '{count} بلاغ',
    });
  }
  return formatPlural(count, 'en', {
    zero: '0 complaints',
    one: '{count} complaint',
    other: '{count} complaints',
  });
}

export function formatMapAccuracyMeters(meters: number, locale: Locale): string {
  const rounded = formatNumber(Math.round(meters), locale);
  return locale === 'ar' ? `±${rounded} م` : `±${rounded} m`;
}
