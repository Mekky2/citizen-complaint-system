import type { AppError } from '@ccs/core/errors';
import { getPortalMessage } from '@ccs/core/i18n';
import { assertNever, type Locale } from '@ccs/core/types';

function isTaggedAppError(error: unknown): error is AppError {
  return typeof error === 'object' && error !== null && '_tag' in error;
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
      return error.reason;
    case 'ValidationError':
      return error.message;
    case 'ServiceUnavailableError':
      return getPortalMessage('serviceUnavailable', locale);
    case 'NetworkError':
      return locale === 'ar'
        ? 'تعذر الاتصال بالخادم. تحقق من اتصال الإنترنت وحاول مرة أخرى.'
        : 'Unable to reach the server. Check your connection and try again.';
    case 'UnauthorizedError':
      return locale === 'ar'
        ? 'بيانات الدخول غير صحيحة أو انتهت الجلسة.'
        : 'Invalid credentials or your session has expired.';
    case 'ForbiddenError':
      return locale === 'ar'
        ? 'غير مصرح لك بالوصول إلى هذا الإجراء.'
        : 'You are not authorized to access this resource.';
    case 'NotFoundError':
      return locale === 'ar'
        ? 'لم يتم العثور على السجل المطلوب.'
        : 'The requested record was not found.';
    case 'BoundaryDecodeError':
      return locale === 'ar'
        ? 'استجابة الخادم غير متوافقة مع الصيغة المتوقعة.'
        : 'The server returned an unexpected response format.';
    default:
      return assertNever(error);
  }
}
