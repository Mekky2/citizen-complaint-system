'use client';

import type { AppError } from '@ccs/core/errors';
import { parseNationalId, stripBidiControls } from '@ccs/core/i18n';
import {
  useAsyncState,
  useDirectionCondition,
  useMutationState,
  useNetworkCondition,
} from '@ccs/core/react';
import {
  type ComplaintResponse,
  type DepartmentOption,
  DepartmentOptionSchema,
  NationalIdSchema,
} from '@ccs/core/schemas';
import { TAXONOMY_LIST } from '@ccs/core/taxonomy';
import { type InteractiveStatus, isDepartmentKey, type Locale } from '@ccs/core/types';
import type { AppFileRejection, AppFileWithPath } from '@ccs/ui/adaptive';
import { Effect, Exit } from 'effect';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  fetchDepartmentsEffect,
  submitComplaintEffect,
  uploadComplaintAttachmentsEffect,
} from '../../lib/api';
import { formatAppErrorMessage, toDevErrorDetails } from '../../lib/errorMessages';
import { useCitizenSessionCondition } from '../../lib/session';
import { formatNationalIdVerified, getPortalCopy } from '../../shared/messages';
import { toMutationInteractiveStatus } from '../../shared/statusMeta';
import {
  type ComplaintFormErrors,
  type ComplaintFormFields,
  ComplaintSubmitRendition,
  type SelectedAttachmentPreview,
} from './ComplaintSubmitRendition';
import type { MapCoordinates } from './MapPinPicker';

interface SubmitWorkflowInput {
  readonly authority: 'water' | 'electricity' | 'roads' | 'garbage';
  readonly description: string;
  readonly coordinates: MapCoordinates;
  readonly addressText?: string | undefined;
  readonly governorate?: string | undefined;
  readonly citizenName: string;
  readonly nationalId: string;
  readonly files: readonly File[];
}

function submitComplaintWorkflowEffect(
  input: SubmitWorkflowInput,
  signal: AbortSignal,
): Effect.Effect<ComplaintResponse, AppError> {
  return Effect.gen(function* () {
    const attachments = yield* uploadComplaintAttachmentsEffect(input.files);
    return yield* submitComplaintEffect(
      {
        authority: input.authority,
        description: input.description,
        location: {
          lat: input.coordinates.lat,
          lon: input.coordinates.lon,
          ...(input.addressText !== undefined ? { address_text: input.addressText } : {}),
          ...(input.governorate !== undefined ? { governorate: input.governorate } : {}),
        },
        citizen: {
          name: input.citizenName,
          national_id: input.nationalId,
        },
        attachments: [...attachments],
      },
      signal,
    );
  });
}

function buildFallbackDepartments(): readonly DepartmentOption[] {
  return TAXONOMY_LIST.map((dept) =>
    DepartmentOptionSchema.parse({
      id: dept.key,
      key: dept.key,
      name_en: dept.label.en,
      name_ar: dept.label.ar,
      label_en: dept.label.en,
      label_ar: dept.label.ar,
      categories: [],
    }),
  );
}

/** Free-text address = street/landmark + city. Governorate travels as its own structured field. */
function composeAddressText(fields: ComplaintFormFields): string | undefined {
  const parts = [fields.addressText, fields.city]
    .map((part) => stripBidiControls(part).trim())
    .filter((part) => part.length > 0);
  return parts.length > 0 ? parts.join(' — ') : undefined;
}

function composeDescription(fields: ComplaintFormFields): string {
  const cleanTitle = stripBidiControls(fields.title).trim();
  const cleanDesc = stripBidiControls(fields.description).trim();
  if (cleanTitle.length > 0) {
    return `${cleanTitle}\n${cleanDesc}`;
  }
  return cleanDesc;
}

export function ComplaintSubmitView() {
  const { direction } = useDirectionCondition('rtl');
  const { isOnline } = useNetworkCondition();
  const sessionCondition = useCitizenSessionCondition();

  const locale: Locale = direction === 'rtl' ? 'ar' : 'en';
  const copy = getPortalCopy(locale);

  const fallbackDepartments = useMemo(() => buildFallbackDepartments(), []);
  const departmentsQuery = useAsyncState<readonly DepartmentOption[], AppError>(
    () => fetchDepartmentsEffect(),
    [],
  );

  const departments =
    departmentsQuery.isSuccess && departmentsQuery.data && departmentsQuery.data.length > 0
      ? departmentsQuery.data
      : fallbackDepartments;

  const initialName =
    sessionCondition.status === 'authenticated'
      ? (sessionCondition.session.profile?.name ?? '')
      : '';
  const initialNid =
    sessionCondition.status === 'authenticated'
      ? (sessionCondition.session.profile?.national_id ?? '')
      : '';

  const [fields, setFields] = useState<ComplaintFormFields>({
    authority: '',
    title: '',
    description: '',
    addressText: '',
    governorate: '',
    city: '',
    citizenName: initialName,
    nationalId: initialNid,
  });
  const [coordinates, setCoordinates] = useState<MapCoordinates | null>(null);
  const [attachments, setAttachments] = useState<readonly SelectedAttachmentPreview[]>([]);
  const [attachmentError, setAttachmentError] = useState<string | undefined>(undefined);
  const [touched, setTouched] = useState<Record<string, boolean>>({});

  const previewsRef = useRef<readonly SelectedAttachmentPreview[]>([]);
  previewsRef.current = attachments;

  useEffect(() => {
    return () => {
      for (const item of previewsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const submitMutation = useMutationState<SubmitWorkflowInput, ComplaintResponse, AppError>(
    submitComplaintWorkflowEffect,
  );

  const cleanDesc = stripBidiControls(fields.description).trim();
  const cleanCitizenName = stripBidiControls(fields.citizenName).trim();
  const trimmedNid = fields.nationalId.trim();
  const nidParse =
    trimmedNid.length > 0 ? parseNationalId(trimmedNid, { locale, minAge: 0 }) : null;

  const computedErrors: ComplaintFormErrors = {
    authority: isDepartmentKey(fields.authority) ? undefined : copy.authorityRequiredError,
    description: cleanDesc.length >= 10 ? undefined : copy.descriptionMinError,
    location: coordinates !== null ? undefined : copy.locationRequiredError,
    citizenName: cleanCitizenName.length >= 2 ? undefined : copy.citizenNameError,
    nationalId:
      trimmedNid.length === 0
        ? copy.nationalIdRequiredError
        : nidParse && !nidParse.ok
          ? nidParse.error
          : NationalIdSchema.safeParse(trimmedNid).success
            ? undefined
            : copy.nationalIdRequiredError,
    attachments: attachmentError,
  };

  const visibleErrors: ComplaintFormErrors = {
    authority: touched['authority'] ? computedErrors.authority : undefined,
    description: touched['description'] ? computedErrors.description : undefined,
    location: touched['location'] ? computedErrors.location : undefined,
    citizenName: touched['citizenName'] ? computedErrors.citizenName : undefined,
    nationalId: touched['nationalId'] ? computedErrors.nationalId : undefined,
    attachments: attachmentError,
  };

  const handleFieldChange = (field: keyof ComplaintFormFields, value: string): void => {
    if (submitMutation.isError) {
      submitMutation.reset();
    }
    setFields((prev) => ({ ...prev, [field]: value }));
  };

  const handleFieldBlur = (field: keyof ComplaintFormFields): void => {
    setTouched((prev) => ({ ...prev, [field]: true }));
  };

  // Stable identity: an inline arrow here re-renders MapPinPicker on every
  // keystroke and re-triggers its GPS auto-locate effect (watchPosition churn).
  const handleCoordinatesChange = useCallback((coords: MapCoordinates): void => {
    setTouched((prev) => ({ ...prev, location: true }));
    setCoordinates(coords);
  }, []);

  const handleDropFiles = (dropped: AppFileWithPath[]): void => {
    setAttachmentError(undefined);
    const remainingSlots = 5 - attachments.length;
    if (remainingSlots <= 0) {
      setAttachmentError(copy.attachmentsLimitError);
      return;
    }
    const accepted = dropped.slice(0, remainingSlots);
    if (dropped.length > remainingSlots) {
      setAttachmentError(copy.attachmentsLimitError);
    }
    const nextItems: SelectedAttachmentPreview[] = accepted.map((file, idx) => ({
      id: `${Date.now()}-${idx}-${file.name}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setAttachments((prev) => [...prev, ...nextItems]);
  };

  const handleRejectFiles = (_rejections: AppFileRejection[]): void => {
    setAttachmentError(copy.attachmentsRejectLabel);
  };

  const handleRemoveAttachment = (id: string): void => {
    setAttachmentError(undefined);
    setAttachments((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  };

  const handleSubmit = async (): Promise<void> => {
    setTouched({
      authority: true,
      description: true,
      location: true,
      citizenName: true,
      nationalId: true,
    });

    if (
      !isDepartmentKey(fields.authority) ||
      coordinates === null ||
      computedErrors.description !== undefined ||
      computedErrors.citizenName !== undefined ||
      computedErrors.nationalId !== undefined ||
      !isOnline
    ) {
      return;
    }

    const addressText = composeAddressText(fields);
    const fullDescription = composeDescription(fields);
    const governorate = stripBidiControls(fields.governorate).trim();

    const exit = await submitMutation.execute({
      authority: fields.authority,
      description: fullDescription,
      coordinates,
      ...(addressText !== undefined ? { addressText } : {}),
      ...(governorate.length > 0 ? { governorate } : {}),
      citizenName: cleanCitizenName,
      nationalId: trimmedNid,
      files: attachments.map((item) => item.file),
    });

    if (exit && Exit.isSuccess(exit)) {
      for (const item of attachments) {
        URL.revokeObjectURL(item.previewUrl);
      }
      setAttachments([]);
    }
  };

  const handleReset = (): void => {
    submitMutation.reset();
    setFields({
      authority: '',
      title: '',
      description: '',
      addressText: '',
      governorate: '',
      city: '',
      citizenName: initialName,
      nationalId: initialNid,
    });
    setCoordinates(null);
    setAttachments([]);
    setAttachmentError(undefined);
    setTouched({});
  };

  const verifiedText = nidParse?.ok ? formatNationalIdVerified(nidParse, locale) : undefined;

  const submissionError = (() => {
    if (!submitMutation.isError || !submitMutation.error) {
      return undefined;
    }
    const err = submitMutation.error;
    const devError = toDevErrorDetails(err);
    if ('_tag' in err && err._tag === 'ConsistencyRejectionError') {
      return {
        tone: 'warning' as const,
        title: copy.rejectionHeading,
        message: formatAppErrorMessage(err, locale),
        devError,
      };
    }
    return {
      tone: 'danger' as const,
      message: formatAppErrorMessage(err, locale),
      devError,
    };
  })();

  const submitStatus: InteractiveStatus = toMutationInteractiveStatus({
    isLoading: submitMutation.isLoading,
    isSuccess: submitMutation.isSuccess,
    isError: submitMutation.isError,
    isDisabled: !isOnline,
  });

  const dropzoneStatus: InteractiveStatus = (() => {
    if (submitMutation.isLoading && attachments.length > 0) {
      return 'working';
    }
    if (!isOnline || submitMutation.isLoading || attachments.length >= 5) {
      return 'disabled';
    }
    if (attachmentError !== undefined) {
      return 'failure';
    }
    if (attachments.length > 0) {
      return 'success';
    }
    return 'idle';
  })();

  return (
    <ComplaintSubmitRendition
      locale={locale}
      departments={departments}
      fields={fields}
      coordinates={coordinates}
      attachments={attachments}
      errors={visibleErrors}
      nationalIdVerifiedText={verifiedText}
      submissionError={submissionError}
      submittedTicketId={submitMutation.isSuccess ? submitMutation.data?.ticket_id : undefined}
      submitStatus={submitStatus}
      dropzoneStatus={dropzoneStatus}
      onFieldChange={handleFieldChange}
      onFieldBlur={handleFieldBlur}
      onCoordinatesChange={handleCoordinatesChange}
      onDropFiles={handleDropFiles}
      onRejectFiles={handleRejectFiles}
      onRemoveAttachment={handleRemoveAttachment}
      onSubmit={() => {
        void handleSubmit();
      }}
      onReset={handleReset}
    />
  );
}
