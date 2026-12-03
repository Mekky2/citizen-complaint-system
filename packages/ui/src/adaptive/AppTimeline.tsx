'use client';

import type { ReactNode } from 'react';
import { BaseIcon, BaseTimeline, BaseTimelineItem } from '../base';
import classes from './AppTimeline.module.css';
import { joinClasses } from './classNames';

export type AppTimelineStepStatus = 'completed' | 'active' | 'pending';

export interface AppTimelineStep {
  readonly key: string;
  readonly title: ReactNode;
  readonly description?: ReactNode | undefined;
  readonly timestamp?: ReactNode | undefined;
  readonly actor?: ReactNode | undefined;
  readonly status: AppTimelineStepStatus;
}

export interface AppTimelineProps {
  readonly steps: ReadonlyArray<AppTimelineStep>;
  readonly className?: string | undefined;
}

const ITEM_STATUS_CLASS_MAP: Record<AppTimelineStepStatus, string | undefined> = {
  completed: classes['itemCompleted'],
  active: classes['itemActive'],
  pending: classes['itemPending'],
};

const BULLET_STATUS_CLASS_MAP: Record<AppTimelineStepStatus, string | undefined> = {
  completed: classes['bulletCompleted'],
  active: classes['bulletActive'],
  pending: classes['bulletPending'],
};

function renderStepBullet(status: AppTimelineStepStatus): ReactNode {
  switch (status) {
    case 'completed':
      return <BaseIcon name="check" size={14} strokeWidth={2.5} />;
    case 'active':
      return <span className={classes['activeCore']} aria-hidden="true" />;
    case 'pending':
      return undefined;
  }
}

export function AppTimeline({ steps, className }: AppTimelineProps) {
  let highestNonPendingIndex = -1;
  for (let i = 0; i < steps.length; i += 1) {
    if (steps[i]?.status !== 'pending') {
      highestNonPendingIndex = i;
    }
  }

  return (
    <BaseTimeline
      active={highestNonPendingIndex}
      bulletSize={24}
      lineWidth={2}
      classNames={{
        root: joinClasses(classes['timelineRoot'], className),
        itemTitle: classes['itemTitle'],
      }}
    >
      {steps.map((step) => {
        const bullet = renderStepBullet(step.status);
        return (
          <BaseTimelineItem
            key={step.key}
            title={step.title}
            {...(bullet !== undefined ? { bullet } : {})}
            classNames={{
              item: joinClasses(classes['item'], ITEM_STATUS_CLASS_MAP[step.status]),
              itemBullet: joinClasses(classes['itemBullet'], BULLET_STATUS_CLASS_MAP[step.status]),
            }}
          >
            <div className={classes['itemBody']}>
              {step.description !== undefined ? (
                <div className={classes['itemDescription']}>{step.description}</div>
              ) : null}
              {step.timestamp !== undefined || step.actor !== undefined ? (
                <div className={classes['itemMetaRow']}>
                  {step.timestamp !== undefined ? (
                    <span className={classes['itemTimestamp']}>{step.timestamp}</span>
                  ) : null}
                  {step.actor !== undefined ? (
                    <span className={classes['itemActor']}>{step.actor}</span>
                  ) : null}
                </div>
              ) : null}
            </div>
          </BaseTimelineItem>
        );
      })}
    </BaseTimeline>
  );
}
