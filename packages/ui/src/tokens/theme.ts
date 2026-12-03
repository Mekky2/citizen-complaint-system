import {
  type CSSVariablesResolver,
  createTheme,
  type MantineColorsTuple,
  type MantineThemeOverride,
} from '@mantine/core';

const civicTeal: MantineColorsTuple = [
  'var(--ccs-teal-0)',
  'var(--ccs-teal-1)',
  'var(--ccs-teal-2)',
  'var(--ccs-teal-3)',
  'var(--ccs-teal-4)',
  'var(--ccs-teal-5)',
  'var(--ccs-teal-6)',
  'var(--ccs-teal-7)',
  'var(--ccs-teal-8)',
  'var(--ccs-teal-9)',
];

const civicDanger: MantineColorsTuple = [
  'var(--ccs-action-danger-bg)',
  'var(--ccs-status-danger-bg)',
  'var(--ccs-status-danger-bg)',
  'var(--ccs-status-danger-border)',
  'var(--ccs-status-danger-dot)',
  'var(--ccs-action-danger-fg)',
  'var(--ccs-action-danger-fg)',
  'var(--ccs-status-danger-fg)',
  'var(--ccs-status-danger-fg)',
  'var(--ccs-status-danger-fg)',
];

export const ccsTheme: MantineThemeOverride = createTheme({
  primaryColor: 'civicTeal',
  primaryShade: 6,
  white: 'var(--ccs-surface-elevated)',
  black: 'var(--ccs-text-primary)',
  colors: {
    civicTeal,
    civicDanger,
  },
  fontFamily: 'var(--ccs-font-sans)',
  fontFamilyMonospace: 'var(--ccs-font-mono)',
  headings: {
    fontFamily: 'var(--ccs-font-sans)',
    fontWeight: '700',
    textWrap: 'wrap',
    sizes: {
      h1: { fontSize: 'var(--ccs-fs-h1)', lineHeight: 'var(--ccs-lh-tight)', fontWeight: '700' },
      h2: { fontSize: 'var(--ccs-fs-h2)', lineHeight: 'var(--ccs-lh-tight)', fontWeight: '700' },
      h3: { fontSize: 'var(--ccs-fs-h3)', lineHeight: 'var(--ccs-lh-tight)', fontWeight: '700' },
      h4: { fontSize: 'var(--ccs-fs-xl)', lineHeight: 'var(--ccs-lh-base)', fontWeight: '600' },
      h5: { fontSize: 'var(--ccs-fs-lg)', lineHeight: 'var(--ccs-lh-base)', fontWeight: '600' },
      h6: { fontSize: 'var(--ccs-fs-md)', lineHeight: 'var(--ccs-lh-base)', fontWeight: '600' },
    },
  },
  fontSizes: {
    xs: 'var(--ccs-fs-xs)',
    sm: 'var(--ccs-fs-sm)',
    md: 'var(--ccs-fs-md)',
    lg: 'var(--ccs-fs-lg)',
    xl: 'var(--ccs-fs-xl)',
  },
  lineHeights: {
    xs: 'var(--ccs-lh-tight)',
    sm: 'var(--ccs-lh-tight)',
    md: 'var(--ccs-lh-base)',
    lg: 'var(--ccs-lh-relaxed)',
    xl: 'var(--ccs-lh-relaxed)',
  },
  radius: {
    xs: 'var(--ccs-radius-sm)',
    sm: 'var(--ccs-radius-control)',
    md: 'var(--ccs-radius-card)',
    lg: 'var(--ccs-radius-panel)',
    xl: 'var(--ccs-radius-xl)',
  },
  defaultRadius: 'sm',
  spacing: {
    xs: 'var(--ccs-space-xs)',
    sm: 'var(--ccs-space-sm)',
    md: 'var(--ccs-space-md)',
    lg: 'var(--ccs-space-lg)',
    xl: 'var(--ccs-space-xl)',
  },
  shadows: {
    xs: 'var(--ccs-elevation-card)',
    sm: 'var(--ccs-elevation-card)',
    md: 'var(--ccs-elevation-popover)',
    lg: 'var(--ccs-elevation-modal)',
    xl: 'var(--ccs-elevation-modal)',
  },
  focusRing: 'auto',
  cursorType: 'pointer',
  components: {
    Button: {
      defaultProps: {
        radius: 'sm',
      },
    },
    Card: {
      defaultProps: {
        radius: 'md',
        withBorder: true,
      },
    },
    Paper: {
      defaultProps: {
        radius: 'md',
      },
    },
    Modal: {
      defaultProps: {
        radius: 'lg',
        shadow: 'lg',
      },
    },
    Drawer: {
      defaultProps: {
        shadow: 'lg',
      },
    },
    TextInput: {
      defaultProps: {
        radius: 'sm',
      },
    },
    PasswordInput: {
      defaultProps: {
        radius: 'sm',
      },
    },
    Textarea: {
      defaultProps: {
        radius: 'sm',
      },
    },
    Select: {
      defaultProps: {
        radius: 'sm',
      },
    },
  },
});

export const ccsCssVariablesResolver: CSSVariablesResolver = () => ({
  variables: {
    '--mantine-color-white': 'var(--ccs-surface-elevated)',
    '--mantine-color-black': 'var(--ccs-text-primary)',
    '--mantine-font-family': 'var(--ccs-font-sans)',
    '--mantine-font-family-monospace': 'var(--ccs-font-mono)',
    '--mantine-font-family-headings': 'var(--ccs-font-sans)',
  },
  light: {
    '--mantine-color-body': 'var(--ccs-surface-canvas)',
    '--mantine-color-text': 'var(--ccs-text-primary)',
    '--mantine-color-dimmed': 'var(--ccs-text-muted)',
    '--mantine-color-default': 'var(--ccs-surface-elevated)',
    '--mantine-color-default-hover': 'var(--ccs-surface-row-hover)',
    '--mantine-color-default-color': 'var(--ccs-text-primary)',
    '--mantine-color-default-border': 'var(--ccs-border-subtle)',
    '--mantine-color-error': 'var(--ccs-action-danger-fg)',
    '--mantine-color-success': 'var(--ccs-status-success-fg)',
    '--mantine-color-placeholder': 'var(--ccs-text-muted)',
  },
  dark: {
    '--mantine-color-body': 'var(--ccs-surface-canvas)',
    '--mantine-color-text': 'var(--ccs-text-primary)',
    '--mantine-color-dimmed': 'var(--ccs-text-muted)',
    '--mantine-color-default': 'var(--ccs-surface-elevated)',
    '--mantine-color-default-hover': 'var(--ccs-surface-row-hover)',
    '--mantine-color-default-color': 'var(--ccs-text-primary)',
    '--mantine-color-default-border': 'var(--ccs-border-subtle)',
    '--mantine-color-error': 'var(--ccs-action-danger-fg)',
    '--mantine-color-success': 'var(--ccs-status-success-fg)',
    '--mantine-color-placeholder': 'var(--ccs-text-muted)',
  },
});
