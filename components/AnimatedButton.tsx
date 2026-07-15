import React from 'react';
import { Pressable, StyleSheet, ViewStyle, Text, TextStyle, StyleProp, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated';
import { useThemeColors, Radius, Typography } from '@/constants/theme';
import { Ionicons } from '@expo/vector-icons';

interface AnimatedButtonProps {
  onPress: () => void;
  title: string;
  icon?: keyof typeof Ionicons.glyphMap;
  variant?: 'primary' | 'secondary' | 'danger';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
  disabled?: boolean;
}

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export function AnimatedButton({
  onPress,
  title,
  icon,
  variant = 'primary',
  style,
  textStyle,
  disabled = false,
}: AnimatedButtonProps) {
  const Colors = useThemeColors();
  const scale = useSharedValue(1);
  const opacity = useSharedValue(1);

  const handlePressIn = () => {
    scale.value = withSpring(0.97, { damping: 15, stiffness: 300 });
    opacity.value = withTiming(0.8, { duration: 100 });
  };

  const handlePressOut = () => {
    scale.value = withSpring(1, { damping: 15, stiffness: 300 });
    opacity.value = withTiming(1, { duration: 150 });
  };

  const animatedStyle = useAnimatedStyle(() => ({
    transform: [{ scale: scale.value }],
    opacity: opacity.value,
  }));

  const getBackgroundColor = () => {
    if (disabled) return Colors.surfaceElevated;
    if (variant === 'danger') return Colors.urgent;
    if (variant === 'secondary') return Colors.surfaceElevated;
    return Colors.blue;
  };

  const getTextColor = () => {
    if (disabled) return Colors.textMuted;
    if (variant === 'secondary') return Colors.text;
    return '#fff';
  };

  const getBorderColor = () => {
    if (variant === 'secondary') return Colors.border;
    return 'transparent';
  };

  return (
    <AnimatedPressable
      onPress={onPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      style={[
        styles.container,
        {
          backgroundColor: getBackgroundColor(),
          borderColor: getBorderColor(),
          borderWidth: variant === 'secondary' ? StyleSheet.hairlineWidth : 0,
        },
        animatedStyle,
        style,
      ]}
    >
      <View style={styles.content}>
        {icon && (
          <Ionicons name={icon} size={18} color={getTextColor()} style={styles.icon} />
        )}
        <Text style={[styles.text, { color: getTextColor() }, textStyle]}>
          {title}
        </Text>
      </View>
    </AnimatedPressable>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: Radius.sm,
    overflow: 'hidden',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    paddingHorizontal: 20,
  },
  text: {
    ...Typography.h3,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  icon: {
    marginRight: 8,
  },
});
