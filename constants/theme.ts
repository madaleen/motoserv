import { useStore } from '@/lib/store';
import { Platform } from 'react-native';

export const LightColors = {
  background: '#F4F4F8',
  surface: '#FFFFFF',
  surfaceElevated: '#EAEAEF',
  border: '#DCDCE4',
  borderSubtle: '#F0F0F5',
  blue: '#2563EB',
  blueDark: '#EFF6FF',
  blueBorder: '#BFDBFE',
  text: '#111827',
  textSecondary: '#374151',
  textMuted: '#9CA3AF',
  urgent: '#DC2626',
  urgentBg: '#FEF2F2',
  warning: '#D97706',
  warningBg: '#FFFBEB',
  success: '#16A34A',
  successBg: '#F0FDF4',
  stripe: '#635bff',

  // Premium specifics
  glassBackground: 'rgba(255, 255, 255, 0.85)',
  glassBorder: 'rgba(0, 0, 0, 0.08)',
};

export const DarkColors = {
  background: '#0a0a0a', // Deep asphalt black
  surface: '#151515', // Dark charcoal
  surfaceElevated: '#1f1f1f',
  border: '#2a2a2a', // Gunmetal
  borderSubtle: '#121212',
  blue: '#C83232', // Crimson red for accents instead of blue
  blueDark: '#2B1111', // Blood red dark
  blueBorder: '#5C1A1A',
  text: '#EFEFEF', // Crisp white
  textSecondary: '#A0A0A0', // Steel gray
  textMuted: '#666666',
  urgent: '#FF2A2A',
  urgentBg: '#220000',
  warning: '#D4AF37', // Gold/brass
  warningBg: '#2A2000',
  success: '#32A852',
  successBg: '#0A2510',
  stripe: '#635bff',

  // Premium specifics
  glassBackground: 'rgba(21, 21, 21, 0.85)',
  glassBorder: 'rgba(255, 255, 255, 0.08)',
};

export function useThemeColors() {
  const theme = useStore((state) => state.theme);
  return theme === 'light' ? LightColors : DarkColors;
}

export const Colors = DarkColors;

export const Spacing = {
  xs: 6,
  sm: 10,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 40,
};

export const Radius = {
  sm: 12,
  md: 16,
  lg: 24,
  xl: 32,
  round: 9999,
};

// We will use Inter font family if loaded, otherwise fallback to system font.
const fontFamily = Platform.select({ ios: 'Inter-Regular', android: 'Inter-Regular', default: 'System' });
const fontBold = Platform.select({ ios: 'Inter-Bold', android: 'Inter-Bold', default: 'System' });
const fontSemiBold = Platform.select({ ios: 'Inter-SemiBold', android: 'Inter-SemiBold', default: 'System' });

export const Typography = {
  h1: { fontSize: 32, fontFamily: fontBold, letterSpacing: -0.5 },
  h2: { fontSize: 24, fontFamily: fontBold, letterSpacing: -0.3 },
  h3: { fontSize: 18, fontFamily: fontSemiBold, letterSpacing: -0.2 },
  body: { fontSize: 15, fontFamily, lineHeight: 22 },
  caption: { fontSize: 13, fontFamily, color: '#868E96' },
  label: {
    fontSize: 11,
    fontFamily: fontSemiBold,
    letterSpacing: 1.5,
    textTransform: 'uppercase' as const,
  },
};
