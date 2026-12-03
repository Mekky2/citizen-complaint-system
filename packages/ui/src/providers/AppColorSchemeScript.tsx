import { ColorSchemeScript, type ColorSchemeScriptProps } from '@mantine/core';

export interface AppColorSchemeScriptProps {
  defaultColorScheme?: ColorSchemeScriptProps['defaultColorScheme'] | undefined;
  forceColorScheme?: ColorSchemeScriptProps['forceColorScheme'] | undefined;
  localStorageKey?: string | undefined;
}

export function AppColorSchemeScript({
  defaultColorScheme = 'light',
  forceColorScheme,
  localStorageKey,
}: AppColorSchemeScriptProps) {
  return (
    <ColorSchemeScript
      defaultColorScheme={defaultColorScheme}
      {...(forceColorScheme !== undefined ? { forceColorScheme } : {})}
      {...(localStorageKey !== undefined ? { localStorageKey } : {})}
    />
  );
}
