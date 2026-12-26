import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Card } from '@/components/ui';
import { formatGHS } from '@/lib/format';
import { FAIL_COPY, getLastResult, networkByKey } from '@/lib/payments';
import { maskGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

export default function PayFailed() {
  const router = useRouter();
  const { colors } = useTheme();
  const r = getLastResult();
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
  const copy = FAIL_COPY[r.reason ?? 'unknown'];
  const net = networkByKey(r.network);

  return (
    <Screen
      scroll
      footer={
        <View style={{ gap: 10 }}>
          <Button title="Try again" icon="refresh-cw" onPress={() => router.replace('/pay')} />
          <Button title="Use another network or number" variant="outline" onPress={() => router.replace('/pay')} />
          <Button title="Back to cart" variant="ghost" onPress={() => router.replace('/buyer/cart')} />
        </View>
      }
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={{ alignItems: 'center', marginTop: 32, gap: 10 }}>
        <Animated.View
          style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: colors.coral, alignItems: 'center', justifyContent: 'center', transform: [{ translateX: shake.interpolate({ inputRange: [-1, 1], outputRange: [-12, 12] }) }] }}
        >
          <Icon name="x" size={56} color={colors.onCoral} />
        </Animated.View>
        <Text variant="title" style={{ marginTop: 8, textAlign: 'center' }} accessibilityRole="header">{copy.title}</Text>
        <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 12 }}>{copy.body}</Text>
      </View>
      <Card style={{ marginTop: 28, gap: 10 }}>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="body" tone="muted">Amount</Text>
          <Text variant="bodyBold">{formatGHS(r.amount)}</Text>
        </View>
        <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
          <Text variant="body" tone="muted">Tried with</Text>
          <Text variant="bodyBold">{net.label} · {maskGhanaPhone(r.phone)}</Text>
        </View>
        {r.reference ? (
          <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <Text variant="body" tone="muted">Reference</Text>
            <Text variant="bodyBold">{r.reference}</Text>
          </View>
        ) : null}
      </Card>
      <Text variant="caption" tone="muted" style={{ marginTop: 14, textAlign: 'center' }}>Your cart is saved. Need help? Message support with the reference above.</Text>
    </Screen>
  );
}
