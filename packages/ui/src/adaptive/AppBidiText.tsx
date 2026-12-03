'use client';

import type { ReactNode } from 'react';
import classes from './AppBidiText.module.css';
import { joinClasses } from './classNames';

export interface AppBidiTextProps {
  children: ReactNode;
  block?: boolean | undefined;
  className?: string | undefined;
}

/**
 * Renders untrusted/mixed-direction text inside an isolated <bdi dir="auto"> node
 * so Arabic and English runs never bleed ordering into surrounding LTR/RTL chrome.
 */
export function AppBidiText({ children, block = false, className }: AppBidiTextProps) {
  return (
    <bdi
      dir="auto"
      className={joinClasses(classes['bidi'], block ? classes['block'] : undefined, className)}
    >
      {children}
    </bdi>
  );
}
