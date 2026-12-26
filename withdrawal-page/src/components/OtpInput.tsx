import * as Haptics from 'expo-haptics';
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Easing, Platform, Pressable, TextInput, View } from 'react-native';
import { Text } from '@/components/Text';
import { useTheme } from '@/theme/ThemeProvider';

export type OtpStatus = 'idle' | 'error' | 'success';

type Props = {
  length?: number;
  value: string;
  onChange: (v: string) => void;
  /** Called once when every box is filled (auto-submit). */
  onComplete?: (code: string) => void;
  status?: OtpStatus;
  disabled?: boolean;
  autoFocus?: boolean;
};

const GREEN = '#1F9D55';
const GREEN_BG = 'rgba(31,157,85,0.12)';

/**
 * Centered one-time-code input: one box per digit, a pop animation as each digit lands,
 * red + shake + vibration on a wrong code, green + a little bounce on a correct one.
 * Auto-fill: iOS offers the code from the SMS above the keyboard (oneTimeCode),
 * Android reads it through the SMS autofill service (sms-otp). Pasting a whole code works too.
 */
export function OtpInput({ length = 6, value, onChange, onComplete, status = 'idle', disabled, autoFocus = true }: Props) {
  const { colors } = useTheme();
  const input = useRef<TextInput>(null);
  const [focused, setFocused] = useState(false);
  const pops = useRef(Array.from({ length }, () => new Animated.Value(1))).current;
  const shake = useRef(new Animated.Value(0)).current;
  const win = useRef(new Animated.Value(0)).current;
  const caret = useRef(new Animated.Value(1)).current;
  const prevLen = useRef(0);

  // Pop the box that just got a digit.
  useEffect(() => {
    if (value.length > prevLen.current && value.length <= length) {
      const i = value.length - 1;
      Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
      pops[i].setValue(0.55);
      Animated.spring(pops[i], { toValue: 1, friction: 4, tension: 160, useNativeDriver: true }).start();
    }
    prevLen.current = value.length;
    if (value.length === length) onComplete?.(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  // Wrong code: shake + vibrate. Right code: bounce the row.
  useEffect(() => {
    if (status === 'error') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
      shake.setValue(0);
      Animated.sequence([
        Animated.timing(shake, { toValue: 1, duration: 60, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 100, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 1, duration: 100, useNativeDriver: true }),
        Animated.timing(shake, { toValue: -1, duration: 100, useNativeDriver: true }),
        Animated.timing(shake, { toValue: 0, duration: 60, useNativeDriver: true }),
      ]).start();
    } else if (status === 'success') {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => {});
      win.setValue(0);
      Animated.sequence([
        Animated.stagger(60, pops.map((p) => Animated.sequence([
          Animated.timing(p, { toValue: 1.18, duration: 120, easing: Easing.out(Easing.quad), useNativeDriver: true }),
          Animated.spring(p, { toValue: 1, friction: 5, useNativeDriver: true }),
        ]))),
      ]).start();
      Animated.timing(win, { toValue: 1, duration: 300, useNativeDriver: false }).start();
    }
  }, [status, shake, win, pops]);

  // Blinking caret in the active box.
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(caret, { toValue: 0, duration: 500, useNativeDriver: true }),
      Animated.timing(caret, { toValue: 1, duration: 500, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [caret]);

  const boxColor = (filled: boolean, active: boolean) => {
    if (status === 'error') return { border: colors.danger, bg: 'rgba(201,58,34,0.08)', text: colors.danger };
    if (status === 'success') return { border: GREEN, bg: GREEN_BG, text: GREEN };
    return { border: active ? colors.text : filled ? colors.text : colors.border, bg: colors.surface, text: colors.text };
  };

  return (
    <View style={{ alignItems: 'center' }}>
      <Pressable accessible={false} onPress={() => input.current?.focus()}>
        <Animated.View
          style={{ flexDirection: 'row', justifyContent: 'center', gap: 10, transform: [{ translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] }}
        >
          {Array.from({ length }).map((_, i) => {
            const ch = value[i];
            const active = focused && !disabled && i === Math.min(value.length, length - 1) && status === 'idle';
            const c = boxColor(!!ch, active);
            return (
              <Animated.View
                key={i}
                style={{
                  width: 46, height: 58, borderRadius: 14, borderWidth: active ? 2.5 : 2, borderColor: c.border, backgroundColor: c.bg,
                  alignItems: 'center', justifyContent: 'center', transform: [{ scale: pops[i] }],
                }}
              >
                {ch ? (
                  <Text variant="heading" style={{ color: c.text, fontSize: 26, lineHeight: 32 }}>{ch}</Text>
                ) : active ? (
                  <Animated.View style={{ width: 2, height: 26, borderRadius: 1, backgroundColor: colors.text, opacity: caret }} />
                ) : null}
              </Animated.View>
            );
          })}
        </Animated.View>
      </Pressable>

      {/* The real input is invisible and covers the boxes, so tapping, pasting and autofill all work. */}
      <TextInput
        ref={input}
        value={value}
        onChangeText={(t) => onChange(t.replace(/\D/g, '').slice(0, length))}
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
        editable={!disabled}
        autoFocus={autoFocus}
        keyboardType="number-pad"
        maxLength={length}
        textContentType="oneTimeCode"
        autoComplete={Platform.OS === 'android' ? 'sms-otp' : 'one-time-code'}
        importantForAutofill="yes"
        caretHidden
        accessibilityLabel={`Enter the ${length}-digit code`}
        style={{ position: 'absolute', left: 0, right: 0, top: 0, bottom: 0, opacity: 0.015, color: 'transparent' }}
      />
    </View>
  );
}
