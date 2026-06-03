import { useStore } from '@/lib/store';

export const LightColors = {
  background: '#f4f4f6',
  surface: '#ffffff',
  surfaceElevated: '#f9f9fb',
  border: '#e5e5ea',
  borderSubtle: '#f2f2f7',
  blue: '#0066cc',
  blueDark: '#e8f2ff',
  blueBorder: '#b3d7ff',
  text: '#000000',
  textSecondary: '#6e6e73',
  textMuted: '#a1a1a6',
  urgent: '#d9381e',
  urgentBg: '#ffebeb',
  warning: '#b27a00',
  warningBg: '#fff9e6',
  success: '#1c8c46',
  successBg: '#e6f7ed',
  stripe: '#635bff',
};

export const DarkColors = {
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

export function useThemeColors() {
  const theme = useStore((state) => state.theme);
  return theme === 'light' ? LightColors : DarkColors;
}

export const Colors = DarkColors;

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
  h1: { fontSize: 24, fontWeight: '700' as const },
  h2: { fontSize: 18, fontWeight: '600' as const },
  h3: { fontSize: 15, fontWeight: '600' as const },
  body: { fontSize: 13, fontWeight: '400' as const },
  caption: { fontSize: 11, fontWeight: '400' as const },
  label: {
    fontSize: 9,
    fontWeight: '600' as const,
    letterSpacing: 1.2,
    textTransform: 'uppercase' as const,
  },
};
