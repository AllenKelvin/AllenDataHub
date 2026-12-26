import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Card } from '@/components/ui';
import { formatGHS } from '@/lib/format';
import { networkByKey } from '@/lib/payments';
import { getWithdrawResult } from '@/lib/wallet';
import { WITHDRAW_FAIL_COPY } from '@/lib/withdraw';
import { maskGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

export default function WithdrawFailed() {
  const router = useRouter();
  const { colors } = useTheme();
  const r = getWithdrawResult();
  const shake = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.sequence([
      Animated.timing(shake, { toValue: 1, duration: 70, useNativeDriver: true }),
      Animated.timing(shake, { toValue: -1, duration: 110, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 1, duration: 110, useNativeDriver: true }),
      Animated.timing(shake, { toValue: 0, duration: 70, useNativeDriver: true }),
    ]).start();
  }, [shake]);
  if (!r) return null;
  const copy = WITHDRAW_FAIL_COPY[(r.reason as keyof typeof WITHDRAW_FAIL_COPY) ?? 'service'] ?? WITHDRAW_FAIL_COPY.service;
  const net = networkByKey(r.w.network);

  return (
    <Screen
      scroll
      footer={
        <View style={{ gap: 10 }}>
          <Button title="Try again" icon="refresh-cw" onPress={() => router.replace('/wallet/withdraw')} />
          <Button title="Back to wallet" variant="ghost" onPress={() => router.back()} />
        </View>
      }
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={{ alignItems: 'center', marginTop: 32, gap: 10 }}>
        <Animated.View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] }}>
          <Icon name="x" size={56} color={colors.onCoral} />
        </Animated.View>
        <Text variant="title" style={{ marginTop: 8, textAlign: 'center' }} accessibilityRole="header">{copy.title}</Text>
        <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 12 }}>{copy.body}</Text>
      </View>
      <Card style={{ marginTop: 28, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text variant="body" tone="muted">Amount</Text><Text variant="bodyBold">{formatGHS(r.w.amount)}</Text></View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text variant="body" tone="muted">To</Text><Text variant="bodyBold">{net.label} · {maskGhanaPhone(r.w.phone)}</Text></View>
        {r.w.reference ? <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}><Text variant="body" tone="muted">Reference</Text><Text variant="bodyBold">{r.w.reference}</Text></View> : null}
      </Card>
    </Screen>
  );
}
