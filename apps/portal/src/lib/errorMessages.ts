import type { AppError, ValidationError } from '@ccs/core/errors';
import { formatNumber, getPortalMessage } from '@ccs/core/i18n';
import { assertNever, type Locale } from '@ccs/core/types';
import type { AppDevErrorDetails } from '@ccs/ui/adaptive';

function isTaggedAppError(error: unknown): error is AppError {
  return typeof error === 'object' && error !== null && '_tag' in error;
}

function formatValidationFieldErrors(
  fieldErrors: ValidationError['fieldErrors'],
  locale: Locale,
): string | undefined {
  if (!fieldErrors) {
    return undefined;
  }
  const listSeparator = locale === 'ar' ? '، ' : ', ';
  const entries = Object.entries(fieldErrors)
    .filter(([, messages]) => messages.length > 0)
    .map(([field, messages]) => `${field}: ${messages.join(listSeparator)}`);

  if (entries.length === 0) {
    return undefined;
  }

  return locale === 'ar'
    ? `تفاصيل الحقول: ${entries.join(' • ')}`
    : `Field errors: ${entries.join(' • ')}`;
}

function appendFixGuidance(message: string, fix: string | undefined, locale: Locale): string {
  const trimmedFix = fix?.trim();
  if (!trimmedFix || trimmedFix.length === 0 || message.includes(trimmedFix)) {
    return message;
  }
  return locale === 'ar'
    ? `${message} — الإجراء المقترح: ${trimmedFix}`
    : `${message} — Suggested fix: ${trimmedFix}`;
}

export function formatAppErrorMessage(error: AppError | Error | undefined, locale: Locale): string {
  if (!error) {
    return locale === 'ar'
      ? 'حدث خطأ غير متوقع. يرجى المحاولة لاحقًا.'
      : 'An unexpected error occurred. Please try again.';
  }

  if (!isTaggedAppError(error)) {
    return error.message || (locale === 'ar' ? 'حدث خطأ غير متوقع.' : 'Unexpected error.');
  }

  switch (error._tag) {
    case 'ConsistencyRejectionError':
      return appendFixGuidance(error.reason, error.fix, locale);
    case 'ValidationError': {
      const fieldSummary = formatValidationFieldErrors(error.fieldErrors, locale);
      const baseMessage = fieldSummary ? `${error.message} (${fieldSummary})` : error.message;
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'RateLimitError': {
      const baseMessage =
        error.retryAfterSeconds !== undefined
          ? locale === 'ar'
            ? `تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار ${formatNumber(Math.ceil(error.retryAfterSeconds), 'ar')} ثانية ثم المحاولة مجددًا.`
            : `Too many requests. Please wait ${formatNumber(Math.ceil(error.retryAfterSeconds), 'en')} seconds and try again.`
          : locale === 'ar'
            ? 'تم تجاوز الحد المسموح من الطلبات. يرجى الانتظار قليلاً ثم المحاولة مجددًا.'
            : 'Too many requests. Please wait a moment and try again.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'ServiceUnavailableError':
      return appendFixGuidance(getPortalMessage('serviceUnavailable', locale), error.fix, locale);
    case 'NetworkError': {
      const baseMessage =
        locale === 'ar'
          ? 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.'
          : 'Unable to reach the server. Check your connection and try again.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'UnauthorizedError': {
      const baseMessage =
        locale === 'ar'
          ? 'بيانات الدخول غير صحيحة أو انتهت الجلسة.'
          : 'Invalid credentials or your session has expired.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'ForbiddenError': {
      const baseMessage =
        locale === 'ar'
          ? 'غير مصرح لك بالوصول إلى هذا الإجراء.'
          : 'You are not authorized to access this resource.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'NotFoundError': {
      const baseMessage =
        locale === 'ar'
          ? 'لم يتم العثور على السجل المطلوب.'
          : 'The requested record was not found.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    case 'BoundaryDecodeError': {
      const baseMessage =
        locale === 'ar'
          ? 'استجابة الخادم غير متوافقة مع الصيغة المتوقعة.'
          : 'The server returned an unexpected response format.';
      return appendFixGuidance(baseMessage, error.fix, locale);
    }
    default:
      return assertNever(error);
  }
}

export function toDevErrorDetails(
  error: AppError | Error | undefined,
): AppDevErrorDetails | undefined {
  if (!error) {
    return undefined;
  }

  if (!isTaggedAppError(error)) {
    return {
      code: error.name || 'Error',
      message: error.message,
      ...(error.stack ? { debugTraceback: error.stack } : {}),
    };
  }

  const validationFieldSummary =
    error._tag === 'ValidationError' && error.fieldErrors
      ? Object.keys(error.fieldErrors).join(', ')
      : undefined;
  const resolvedField =
    error.field ??
    (validationFieldSummary && validationFieldSummary.length > 0
      ? validationFieldSummary
      : undefined);

  return {
    code: error.code ?? error._tag,
    ...(resolvedField !== undefined ? { field: resolvedField } : {}),
    ...(error.violation !== undefined ? { violation: error.violation } : {}),
    ...(error.fix !== undefined ? { fix: error.fix } : {}),
    ...(error.retryable !== undefined ? { retryable: error.retryable } : {}),
    message: error.message,
    ...(error.debugTraceback !== undefined ? { debugTraceback: error.debugTraceback } : {}),
  };
}
