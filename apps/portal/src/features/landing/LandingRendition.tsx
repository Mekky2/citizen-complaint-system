'use client';

import { formatNumber } from '@ccs/core/i18n';
import { portalPaths } from '@ccs/core/routing';
import type { Locale } from '@ccs/core/types';
import { AppButton, AppCard, AppIcon, type AppIconName, AppText } from '@ccs/ui/adaptive';
import Link from 'next/link';
import { getPortalCopy } from '../../shared/messages';
import classes from './Landing.module.css';

export interface LandingRenditionProps {
  readonly locale: Locale;
  readonly isAuthenticated: boolean;
}

interface FeatureItem {
  readonly icon: AppIconName;
  readonly title: string;
  readonly body: string;
}

interface StepItem {
  readonly title: string;
  readonly body: string;
}

export function LandingRendition({ locale, isAuthenticated }: LandingRenditionProps) {
  const copy = getPortalCopy(locale);

  const features: readonly FeatureItem[] = [
    { icon: 'mapPin', title: copy.featureLocationTitle, body: copy.featureLocationBody },
    { icon: 'shieldAlert', title: copy.featureTriageTitle, body: copy.featureTriageBody },
    { icon: 'history', title: copy.featureTrackingTitle, body: copy.featureTrackingBody },
  ];

  const steps: readonly StepItem[] = [
    { title: copy.step1Title, body: copy.step1Body },
    { title: copy.step2Title, body: copy.step2Body },
    { title: copy.step3Title, body: copy.step3Body },
    { title: copy.step4Title, body: copy.step4Body },
  ];

  return (
    <div className={classes['root']}>
      <section className={classes['hero']}>
        <div className={classes['heroInner']}>
          <span className={classes['eyebrow']}>
            <AppIcon name="shieldAlert" size={14} />
            <span>{copy.landingEyebrow}</span>
          </span>
          <h1 className={classes['heroTitle']}>{copy.landingHeroTitle}</h1>
          <p className={classes['heroBody']}>{copy.landingHeroBody}</p>
          <div className={classes['heroActions']}>
            <Link href={portalPaths.submit()} className={classes['linkButton']}>
              <AppButton
                variant="secondary"
                size="md"
                leftSection={<AppIcon name="plus" size={16} />}
              >
                {copy.landingCtaSubmit}
              </AppButton>
            </Link>
            <Link href={portalPaths.track()} className={classes['heroSecondaryLink']}>
              <AppIcon name="history" size={16} />
              <span>{copy.landingCtaTrack}</span>
            </Link>
            {isAuthenticated ? (
              <Link href={portalPaths.home()} className={classes['heroSecondaryLink']}>
                <AppIcon name="clipboardList" size={16} />
                <span>{copy.landingCtaTickets}</span>
              </Link>
            ) : null}
          </div>
        </div>
      </section>

      <section className={classes['section']}>
        <div className={classes['sectionHeader']}>
          <h2 className={classes['sectionTitle']}>{copy.landingFeaturesHeading}</h2>
          <AppText size="md" tone="muted">
            {copy.landingFeaturesSubtitle}
          </AppText>
        </div>
        <div className={classes['cardGrid']}>
          {features.map((feature) => (
            <AppCard key={feature.title} title={feature.title} icon={feature.icon}>
              <AppText size="sm" tone="muted">
                {feature.body}
              </AppText>
            </AppCard>
          ))}
        </div>
      </section>

      <section className={classes['section']}>
        <div className={classes['sectionHeader']}>
          <h2 className={classes['sectionTitle']}>{copy.landingStepsHeading}</h2>
          <AppText size="md" tone="muted">
            {copy.landingStepsSubtitle}
          </AppText>
        </div>
        <ol className={classes['stepsGrid']}>
          {steps.map((step, index) => (
            <li key={step.title}>
              <div className={classes['stepCard']}>
                <span className={classes['stepBadge']}>{formatNumber(index + 1, locale)}</span>
                <h3 className={classes['stepTitle']}>{step.title}</h3>
                <AppText size="sm" tone="muted">
                  {step.body}
                </AppText>
              </div>
            </li>
          ))}
        </ol>
      </section>

      <section className={classes['ctaPanel']}>
        <div className={classes['ctaCopy']}>
          <h2 className={classes['ctaTitle']}>{copy.landingBottomTitle}</h2>
          <AppText size="sm" tone="muted">
            {copy.landingBottomBody}
          </AppText>
        </div>
        <Link href={portalPaths.submit()} className={classes['linkButton']}>
          <AppButton variant="primary" size="md" leftSection={<AppIcon name="send" size={16} />}>
            {copy.landingCtaSubmit}
          </AppButton>
        </Link>
      </section>
    </div>
  );
}
