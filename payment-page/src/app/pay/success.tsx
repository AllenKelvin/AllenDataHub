import { Stack, useRouter } from 'expo-router';
import React, { useEffect, useRef } from 'react';
import { Animated, View } from 'react-native';
import { Button } from '@/components/Button';
import { Confetti } from '@/components/Confetti';
import { Icon } from '@/components/Icon';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Card } from '@/components/ui';
import { formatGHS } from '@/lib/format';
import { getLastResult, networkByKey } from '@/lib/payments';
import { maskGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

export default function PaySuccess() {
  const router = useRouter();
  const { colors } = useTheme();
  const r = getLastResult();
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start();
  }, [pop]);

  if (!r) return null;
  const net = networkByKey(r.network);
  const when = new Date(r.at).toLocaleString('en-GH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <Confetti count={40} />
      <Screen
        scroll
        footer={
          <View style={{ gap: 10 }}>
            <Button title="Track my order" iconRight="arrow-right" onPress={() => router.replace(`/buyer/tracking/${r.orderId}`)} />
            <Button title="Back to home" variant="outline" onPress={() => router.replace('/buyer/home')} />
          </View>
        }
      >
        <View style={{ alignItems: 'center', marginTop: 32, gap: 10 }}>
          <Animated.View
            style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: colors.accent, alignItems: 'center', justifyContent: 'center', opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}
          >
            <Icon name="check" size={56} color={colors.onAccent} />
          </Animated.View>
          <Text variant="title" style={{ marginTop: 8, textAlign: 'center' }} accessibilityRole="header">Payment successful</Text>
          <Text variant="big">{formatGHS(r.amount)}</Text>
          <Text variant="body" tone="muted" style={{ textAlign: 'center' }}>Your order is in. The store has been notified.</Text>
        </View>
        <Card style={{ marginTop: 28, gap: 10 }}>
          <Line label="Paid with" value={net.label} />
          <Line label="From number" value={maskGhanaPhone(r.phone)} />
          <Line label="Date" value={when} />
          <Line label="Reference" value={r.reference} />
        </Card>
      </Screen>
    </View>
  );
}

function Line({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between', gap: 12 }}>
      <Text variant="body" tone="muted">{label}</Text>
      <Text variant="bodyBold" style={{ flexShrink: 1, textAlign: 'right' }}>{value}</Text>
    </View>
  );
}
