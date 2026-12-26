import * as Haptics from 'expo-haptics';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, ActivityIndicator, Animated, LayoutChangeEvent, PanResponder, Pressable, View } from 'react-native';
import { Icon } from '@/components/Icon';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

const THUMB = 56;
const PAD = 4;

type Props = {
  label: string;
  onComplete: () => void;
  disabled?: boolean;
  loading?: boolean;
};

/**
 * Swipe-to-pay slider. Drag the thumb past 85% to confirm; it springs back otherwise.
 * Screen-reader users get a normal button (double-tap) so the gesture is never required.
 */
export function SwipeToPay({ label, onComplete, disabled, loading }: Props) {
  const { colors } = useTheme();
  const [width, setWidth] = useState(0);
  const x = useRef(new Animated.Value(0)).current;
  const done = useRef(false);
  const lastTick = useRef(0);
  const [screenReader, setScreenReader] = useState(false);
  const max = Math.max(0, width - THUMB - PAD * 2);

  useEffect(() => {
    AccessibilityInfo.isScreenReaderEnabled().then(setScreenReader).catch(() => {});
  }, []);

  // Slide back when the page goes back to idle (after a failed attempt, for example).
  useEffect(() => {
    if (!loading) {
      done.current = false;
      Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
    }
  }, [loading, x]);

  const complete = useCallback(() => {
    done.current = true;
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
    onComplete();
  }, [onComplete]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => !disabled && !done.current,
        onMoveShouldSetPanResponder: () => !disabled && !done.current,
        onPanResponderGrant: () => Haptics.selectionAsync().catch(() => {}),
        onPanResponderMove: (_, g) => {
          const v = Math.min(Math.max(0, g.dx), max);
          x.setValue(v);
          const step = Math.floor((v / (max || 1)) * 8); // light tick on the way
          if (step !== lastTick.current) {
            lastTick.current = step;
            Haptics.selectionAsync().catch(() => {});
          }
        },
        onPanResponderRelease: (_, g) => {
          lastTick.current = 0;
          if (g.dx >= max * 0.85 && max > 0) {
            Animated.timing(x, { toValue: max, duration: 120, useNativeDriver: true }).start(complete);
          } else {
            Animated.spring(x, { toValue: 0, useNativeDriver: true, friction: 7 }).start();
          }
        },
        onPanResponderTerminate: () => Animated.spring(x, { toValue: 0, useNativeDriver: true }).start(),
      }),
    [disabled, max, x, complete],
  );

  const onLayout = (e: LayoutChangeEvent) => setWidth(e.nativeEvent.layout.width);
  const fade = x.interpolate({ inputRange: [0, Math.max(1, max * 0.5)], outputRange: [1, 0], extrapolate: 'clamp' });
  const fill = x.interpolate({ inputRange: [0, Math.max(1, max)], outputRange: [THUMB + PAD * 2, Math.max(THUMB + PAD * 2, width)], extrapolate: 'clamp' });

  if (screenReader) {
    return (
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        disabled={disabled || loading}
        onPress={onComplete}
        style={{ height: THUMB + PAD * 2, borderRadius: 32, backgroundColor: disabled ? colors.border : colors.hero, alignItems: 'center', justifyContent: 'center' }}
      >
        <Text variant="subheading" tone="onHero">{label}</Text>
      </Pressable>
    );
  }

  return (
    <View
      onLayout={onLayout}
      style={{ height: THUMB + PAD * 2, borderRadius: 32, backgroundColor: disabled ? colors.surfaceAlt : colors.hero, overflow: 'hidden', justifyContent: 'center', opacity: disabled ? 0.7 : 1 }}
    >
      <Animated.View style={{ position: 'absolute', left: 0, top: 0, bottom: 0, width: fill, backgroundColor: colors.accent, opacity: 0.22 }} />
      <Animated.View style={{ opacity: fade, alignItems: 'center', paddingLeft: THUMB }}>
        <Text variant="subheading" tone={disabled ? 'muted' : 'onHero'}>{loading ? 'Sending request…' : label}</Text>
      </Animated.View>
      <Animated.View
        {...pan.panHandlers}
        accessible={false}
        style={{
          position: 'absolute',
          left: PAD,
          width: THUMB,
          height: THUMB,
          borderRadius: THUMB / 2,
          backgroundColor: colors.accent,
          alignItems: 'center',
          justifyContent: 'center',
          transform: [{ translateX: x }],
        }}
      >
        {loading ? <ActivityIndicator color={colors.onAccent} /> : <Icon name="chevrons-right" size={26} color={colors.onAccent} />}
      </Animated.View>
    </View>
  );
}
