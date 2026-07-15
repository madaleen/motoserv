import React from 'react';
import { View, StyleSheet, ViewProps } from 'react-native';
import { BlurView } from 'expo-blur';
import { LinearGradient } from 'expo-linear-gradient';
import { useThemeColors, Radius } from '@/constants/theme';
import { useStore } from '@/lib/store';

interface PremiumCardProps extends ViewProps {
  children: React.ReactNode;
  intensity?: number;
  flat?: boolean;
}

export function PremiumCard({ children, style, intensity = 40, flat = false, ...rest }: PremiumCardProps) {
  const Colors = useThemeColors();
  const theme = useStore((state) => state.theme);

  if (flat) {
    return (
      <View 
        style={[
          styles.flatContainer, 
          { backgroundColor: Colors.surface, borderColor: Colors.border },
          style
        ]} 
        {...rest}
      >
        {children}
      </View>
    );
  }

  return (
    <View style={[styles.container, style]} {...rest}>
      <BlurView
        intensity={intensity}
        tint={theme === 'dark' ? 'dark' : 'light'}
        style={StyleSheet.absoluteFill}
      />
      <LinearGradient
        colors={[
          theme === 'dark' ? 'rgba(255,255,255,0.05)' : 'rgba(255,255,255,0.8)',
          theme === 'dark' ? 'rgba(255,255,255,0.01)' : 'rgba(255,255,255,0.3)',
        ]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={StyleSheet.absoluteFill}
      />
      <View style={[styles.inner, { borderColor: Colors.glassBorder }]}>
        {children}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.lg,
    overflow: 'hidden',
  },
  inner: {
    borderWidth: StyleSheet.hairlineWidth,
    borderRadius: Radius.lg,
    padding: 20,
  },
  flatContainer: {
    borderRadius: Radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    padding: 20,
  }
});
