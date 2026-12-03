'use client';

import { canUseDevShortcuts } from '@ccs/core/env';
import type { ReactNode } from 'react';
import { BaseBadge, BaseCollapse, BasePaper, BaseText, useBaseDisclosure } from '../base';
import { AppButton } from './AppButton';
import { AppCopyButton } from './AppCopyButton';
import classes from './AppDevErrorDebugger.module.css';
import { AppIcon } from './AppIcon';
import { joinClasses } from './classNames';

export interface AppDevErrorDetails {
  code?: string | undefined;
  field?: string | null | undefined;
  violation?: string | null | undefined;
  fix?: string | null | undefined;
  retryable?: boolean | undefined;
  message?: string | undefined;
  debugTraceback?: string | null | undefined;
}

export interface AppDevErrorDebuggerProps extends AppDevErrorDetails {
  error?: AppDevErrorDetails | null | undefined;
  title?: ReactNode | undefined;
  defaultOpened?: boolean | undefined;
  className?: string | undefined;
}

interface ResolvedDevErrorDetails {
  readonly code: string | undefined;
  readonly field: string | null | undefined;
  readonly violation: string | null | undefined;
  readonly fix: string | null | undefined;
  readonly retryable: boolean | undefined;
  readonly message: string | undefined;
  readonly debugTraceback: string | null | undefined;
}

function resolveDetails(props: AppDevErrorDebuggerProps): ResolvedDevErrorDetails {
  const source = props.error ?? undefined;
  return {
    code: props.code ?? source?.code,
    field: props.field !== undefined ? props.field : source?.field,
    violation: props.violation !== undefined ? props.violation : source?.violation,
    fix: props.fix !== undefined ? props.fix : source?.fix,
    retryable: props.retryable !== undefined ? props.retryable : source?.retryable,
    message: props.message ?? source?.message,
    debugTraceback:
      props.debugTraceback !== undefined ? props.debugTraceback : source?.debugTraceback,
  };
}

function AppDevErrorDebuggerPanel(props: AppDevErrorDebuggerProps) {
  const { title = 'Dev Error Diagnostics', defaultOpened = false, className } = props;
  const details = resolveDetails(props);
  const [opened, { toggle }] = useBaseDisclosure(defaultOpened);

  const hasAnyDetail =
    details.code !== undefined ||
    (details.field !== undefined && details.field !== null) ||
    (details.violation !== undefined && details.violation !== null) ||
    (details.fix !== undefined && details.fix !== null) ||
    details.retryable !== undefined ||
    details.message !== undefined ||
    (details.debugTraceback !== undefined && details.debugTraceback !== null);

  if (!hasAnyDetail) {
    return null;
  }

  const serializedForCopy = JSON.stringify(
    {
      code: details.code ?? null,
      field: details.field ?? null,
      violation: details.violation ?? null,
      fix: details.fix ?? null,
      retryable: details.retryable ?? null,
      message: details.message ?? null,
      debugTraceback: details.debugTraceback ?? null,
    },
    null,
    2,
  );

  return (
    <BasePaper dir="ltr" className={joinClasses(classes['panel'], className)}>
      <div className={classes['header']}>
        <button
          type="button"
          onClick={toggle}
          aria-expanded={opened}
          className={classes['toggleButton']}
        >
          <span className={classes['headerTitleGroup']}>
            <AppIcon name="shieldAlert" size={16} />
            <BaseText size="sm" fw={600} className={classes['title']}>
              {title}
            </BaseText>
            {details.code !== undefined ? (
              <BaseBadge variant="light" color="civicDanger" size="sm">
                {details.code}
              </BaseBadge>
            ) : null}
            {details.retryable !== undefined ? (
              <BaseBadge variant="light" color="civicTeal" size="sm">
                {details.retryable ? 'retryable' : 'non-retryable'}
              </BaseBadge>
            ) : null}
          </span>
          <AppIcon name={opened ? 'chevronDown' : 'chevronRight'} size={16} />
        </button>
        <div className={classes['headerActions']}>
          <AppCopyButton
            value={serializedForCopy}
            copyLabel="Copy diagnostics"
            copiedLabel="Copied"
            label="Copy"
          />
          <AppButton variant="ghost" size="xs" onClick={toggle}>
            {opened ? 'Hide' : 'Inspect'}
          </AppButton>
        </div>
      </div>

      <BaseCollapse expanded={opened}>
        <div className={classes['body']}>
          <dl className={classes['metaGrid']}>
            {details.code !== undefined ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>code</dt>
                <dd className={classes['metaValue']}>{details.code}</dd>
              </div>
            ) : null}
            {details.field !== undefined && details.field !== null ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>field</dt>
                <dd className={classes['metaValue']}>{details.field}</dd>
              </div>
            ) : null}
            {details.violation !== undefined && details.violation !== null ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>violation</dt>
                <dd className={classes['metaValue']}>{details.violation}</dd>
              </div>
            ) : null}
            {details.fix !== undefined && details.fix !== null ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>fix</dt>
                <dd className={classes['metaValue']}>{details.fix}</dd>
              </div>
            ) : null}
            {details.retryable !== undefined ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>retryable</dt>
                <dd className={classes['metaValue']}>{String(details.retryable)}</dd>
              </div>
            ) : null}
            {details.message !== undefined ? (
              <div className={classes['metaRow']}>
                <dt className={classes['metaKey']}>message</dt>
                <dd className={classes['metaValue']}>{details.message}</dd>
              </div>
            ) : null}
          </dl>

          {details.debugTraceback !== undefined && details.debugTraceback !== null ? (
            <div className={classes['tracebackSection']}>
              <BaseText size="xs" fw={600} className={classes['tracebackLabel']}>
                debugTraceback
              </BaseText>
              <pre dir="ltr" className={classes['traceback']}>
                {details.debugTraceback}
              </pre>
            </div>
          ) : null}
        </div>
      </BaseCollapse>
    </BasePaper>
  );
}

/**
 * Development-only error diagnostics panel.
 * Returns `null` immediately outside `dev` / `test` (`!canUseDevShortcuts()`).
 */
export function AppDevErrorDebugger(props: AppDevErrorDebuggerProps) {
  if (!canUseDevShortcuts()) {
    return null;
  }

  return <AppDevErrorDebuggerPanel {...props} />;
}
