'use client';

import {
  type AppAbility,
  type CategoryKey,
  formatSeverity,
  getCategoryLabel,
  getDepartmentCategories,
  type InteractiveStatus,
  isCategoryKey,
  isSeverityLevel,
  SEVERITY_LEVELS,
  type SeverityLevel,
  type TicketDetail,
} from '@ccs/core';
import {
  AppButton,
  AppCard,
  AppDevErrorDebugger,
  type AppDevErrorDetails,
  AppErrorBanner,
  AppSelect,
  AppStatusPill,
  AppText,
  AppTextInput,
} from '@ccs/ui/adaptive';
import { SEVERITY_TONE_MAP } from '../../shared/ticketPresentation';
import classes from './TicketDetail.module.css';

export interface AiRecommendationsCardComponentProps {
  readonly ability: AppAbility;
  readonly ticket: TicketDetail;
  readonly overrideCategory: CategoryKey | '';
  readonly overrideSeverity: SeverityLevel;
  readonly overrideNote: string;
  readonly overrideError: string | undefined;
  readonly overrideErrorDetails: AppDevErrorDetails | null;
  readonly overrideStatus: InteractiveStatus;
  readonly savingOverride: boolean;
  readonly onCategoryChange: (category: CategoryKey) => void;
  readonly onSeverityChange: (severity: SeverityLevel) => void;
  readonly onNoteChange: (note: string) => void;
  readonly onSaveOverride: () => void;
}

export function AiRecommendationsCardComponent({
  ability,
  ticket,
  overrideCategory,
  overrideSeverity,
  overrideNote,
  overrideError,
  overrideErrorDetails,
  overrideStatus,
  savingOverride,
  onCategoryChange,
  onSeverityChange,
  onNoteChange,
  onSaveOverride,
}: AiRecommendationsCardComponentProps) {
  const departmentCategories = ticket.department ? getDepartmentCategories(ticket.department) : [];
  const categoryOptions = departmentCategories.map((cat) => ({
    value: cat.key,
    label: cat.label.en,
  }));
  const severityOptions = SEVERITY_LEVELS.map((level) => ({
    value: level,
    label: formatSeverity(level, 'en'),
  }));

  const canOverride =
    ability.can('triage', 'Ticket') &&
    (ticket.status === 'Pending' || ticket.status === 'Approved');

  return (
    <AppCard
      title="AI Triage & Recommendations"
      subtitle="Automated department classification and English operational guidance"
      icon="sparkles"
      actions={
        <AppStatusPill tone={SEVERITY_TONE_MAP[ticket.severity]}>
          {formatSeverity(ticket.severity, 'en')}
        </AppStatusPill>
      }
    >
      <div className={classes['stack']}>
        {ticket.needs_manual_review ? (
          <AppErrorBanner
            tone="warning"
            title="Needs Manual Review"
            message="The automated analysis pipeline could not complete full classification. Review the complaint and set category and severity manually."
          />
        ) : null}

        <div className={classes['metaGrid']}>
          <div className={classes['metaItem']}>
            <span className={classes['metaLabel']}>Assigned Category</span>
            <span className={classes['metaValue']}>
              {ticket.category
                ? getCategoryLabel(ticket.category, 'en')
                : 'Unclassified (manual override required)'}
            </span>
          </div>
          <div className={classes['metaItem']}>
            <span className={classes['metaLabel']}>Severity Assessment</span>
            <span className={classes['metaValue']}>{formatSeverity(ticket.severity, 'en')}</span>
          </div>
        </div>

        <div>
          <span className={classes['metaLabel']}>Recommended Actions</span>
          {ticket.recommendations.length > 0 ? (
            <ol className={classes['recommendationList']}>
              {ticket.recommendations.map((item) => (
                <li key={`${ticket.ticket_id}-${item}`}>{item}</li>
              ))}
            </ol>
          ) : (
            <AppText size="sm" tone="muted">
              No automated recommendations were generated for this ticket.
            </AppText>
          )}
        </div>

        {canOverride ? (
          <div className={classes['overrideBox']}>
            <AppText size="sm" fw={600}>
              Manual Category & Severity Override
            </AppText>
            {overrideError !== undefined ? (
              <div className={classes['stack']}>
                <AppErrorBanner tone="danger" message={overrideError} />
                <AppDevErrorDebugger error={overrideErrorDetails} />
              </div>
            ) : null}
            <div className={classes['overrideRow']}>
              <AppSelect
                label="Category"
                placeholder="Select category"
                data={categoryOptions}
                value={overrideCategory || null}
                onChange={(value) => {
                  if (value !== null && isCategoryKey(value)) {
                    onCategoryChange(value);
                  }
                }}
                disabled={savingOverride}
              />
              <AppSelect
                label="Severity"
                data={severityOptions}
                value={overrideSeverity}
                onChange={(value) => {
                  if (value !== null && isSeverityLevel(value)) {
                    onSeverityChange(value);
                  }
                }}
                disabled={savingOverride}
              />
            </div>
            <AppTextInput
              label="Override Note (optional)"
              placeholder="Reason for manual classification change"
              value={overrideNote}
              onChange={(event) => onNoteChange(event.currentTarget.value)}
              disabled={savingOverride}
            />
            <div className={classes['actionRow']}>
              <AppButton
                variant="secondary"
                size="sm"
                status={overrideStatus}
                workingLabel="Saving..."
                onClick={onSaveOverride}
              >
                Save Classification Override
              </AppButton>
            </div>
          </div>
        ) : null}
      </div>
    </AppCard>
  );
}
