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
import { networkByKey } from '@/lib/payments';
import { getWithdrawResult } from '@/lib/wallet';
import { receiveFor } from '@/lib/withdraw';
import { maskGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

export default function WithdrawSuccess() {
  const router = useRouter();
  const { colors } = useTheme();
  const r = getWithdrawResult();
  const pop = useRef(new Animated.Value(0)).current;
  useEffect(() => { Animated.spring(pop, { toValue: 1, friction: 5, tension: 80, useNativeDriver: true }).start(); }, [pop]);
  if (!r) return null;
  const { w, pending } = r;
  const net = networkByKey(w.network);

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      {pending ? null : <Confetti count={36} />}
      <Screen scroll footer={<Button title="Done" onPress={() => router.back()} />}>
        <View style={{ alignItems: 'center', marginTop: 32, gap: 10 }}>
          <Animated.View style={{ width: 112, height: 112, borderRadius: 56, backgroundColor: pending ? colors.surfaceAlt : colors.accent, alignItems: 'center', justifyContent: 'center', opacity: pop, transform: [{ scale: pop.interpolate({ inputRange: [0, 1], outputRange: [0.2, 1] }) }] }}>
            <Icon name={pending ? 'clock' : 'check'} size={56} color={pending ? colors.text : colors.onAccent} />
          </Animated.View>
          <Text variant="title" style={{ marginTop: 8, textAlign: 'center' }} accessibilityRole="header">{pending ? 'Withdrawal in progress' : 'Money sent'}</Text>
          <Text variant="big">{formatGHS(receiveFor(w.amount))}</Text>
          <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 12 }}>
            {pending ? 'It is taking a little longer than usual. We will notify you when it arrives. If it fails, the money returns to your wallet.' : `On its way to your ${net.label} wallet. You will get a message from ${net.short} shortly.`}
          </Text>
        </View>
        <Card style={{ marginTop: 28, gap: 10 }}>
          <Line label="To" value={`${net.label} · ${maskGhanaPhone(w.phone)}`} />
          <Line label="Withdrawn from wallet" value={formatGHS(w.amount)} />
          <Line label="Fee" value={formatGHS(w.fee)} />
          <Line label="Date" value={new Date(w.at).toLocaleString('en-GH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })} />
          <Line label="Reference" value={w.reference} />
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
