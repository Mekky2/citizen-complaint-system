'use client';

import type { ReactNode } from 'react';
import { BaseAvatar, BaseIcon, BasePaper } from '../base';
import { AppStatusPill, type AppTone } from './AppBadge';
import classes from './AppOperatorCard.module.css';
import { joinClasses } from './classNames';
import { deriveInitials } from './initials';

export interface AppOperatorCardProps {
  readonly operatorName: ReactNode;
  readonly operatorRole?: ReactNode | undefined;
  readonly operatorInitials?: string | undefined;
  readonly timestamp?: ReactNode | undefined;
  readonly rationale?: ReactNode | undefined;
  readonly rationaleTone?: AppTone | undefined;
  readonly stampLabel?: ReactNode | undefined;
  readonly className?: string | undefined;
}

export function AppOperatorCard({
  operatorName,
  operatorRole,
  operatorInitials,
  timestamp,
  rationale,
  rationaleTone = 'brand',
  stampLabel,
  className,
}: AppOperatorCardProps) {
  const resolvedInitials = deriveInitials(operatorName, operatorInitials);

  return (
    <BasePaper withBorder className={joinClasses(classes['card'], className)}>
      <div className={classes['row']}>
        <div className={classes['identityGroup']}>
          <BaseAvatar radius="xl" size={36} classNames={{ root: classes['avatar'] }}>
            {resolvedInitials}
          </BaseAvatar>
          <div className={classes['identityText']}>
            <div className={classes['nameRow']}>
              <span className={classes['operatorName']}>{operatorName}</span>
              <span className={classes['stampBadge']}>
                <BaseIcon
                  name="badgeCheck"
                  size={16}
                  {...(stampLabel === undefined ? { 'aria-label': 'Verified operator stamp' } : {})}
                />
                {stampLabel !== undefined ? <span>{stampLabel}</span> : null}
              </span>
            </div>
            {operatorRole !== undefined || timestamp !== undefined ? (
              <div className={classes['metaRow']}>
                {operatorRole !== undefined ? <span>{operatorRole}</span> : null}
                {operatorRole !== undefined && timestamp !== undefined ? (
                  <span aria-hidden="true">•</span>
                ) : null}
                {timestamp !== undefined ? (
                  <span className={classes['timestamp']}>{timestamp}</span>
                ) : null}
              </div>
            ) : null}
          </div>
        </div>

        {rationale !== undefined ? (
          <div className={classes['rationaleWrap']}>
            <AppStatusPill tone={rationaleTone} withDot>
              {rationale}
            </AppStatusPill>
          </div>
        ) : null}
      </div>
    </BasePaper>
  );
}
