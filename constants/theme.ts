export const Colors = {
  background: '#0d0d0d',
  surface: '#1a1a1a',
  surfaceElevated: '#222222',
  border: '#2a2a2a',
  borderSubtle: '#1e1e1e',

  blue: '#1c69d4',
  blueDark: '#0d1a2d',
  blueBorder: '#1c4080',

  text: '#ffffff',
  textSecondary: '#888888',
  textMuted: '#555555',

  urgent: '#e74c3c',
  urgentBg: '#2d0a0a',
  warning: '#f0a500',
  warningBg: '#2a1e00',
  success: '#2ecc71',
  successBg: '#0d2218',

  stripe: '#635bff',
};

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 20,
  xxl: 28,
};

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
};

export const Typography = {
  h1: { fontSize: 24, fontWeight: '700' as const, color: Colors.text },
  h2: { fontSize: 18, fontWeight: '600' as const, color: Colors.text },
  h3: { fontSize: 15, fontWeight: '600' as const, color: Colors.text },
  body: { fontSize: 13, fontWeight: '400' as const, color: Colors.text },
  caption: { fontSize: 11, fontWeight: '400' as const, color: Colors.textSecondary },
  label: { fontSize: 9, fontWeight: '600' as const, color: Colors.textMuted, letterSpacing: 1.2, textTransform: 'uppercase' as const },
};
