import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { Screen, ScreenHeader } from '@/components/Screen';
import { SwipeToPay } from '@/components/SwipeToPay';
import { Text } from '@/components/Text';
import { Card } from '@/components/ui';
import { useCart } from '@/context/CartContext';
import { useData } from '@/context/DataContext';
import { formatGHS } from '@/lib/format';
import {
  APPROVAL_SECONDS, FailReason, Network, NETWORKS, checkCharge, getPending, guessNetwork, loadPrefs, networkByKey,
  NetworkKey, savePrefs, setLastResult, setPending, startCharge, submitOtp,
} from '@/lib/payments';
import { maskGhanaPhone, normalizeGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

type Phase = 'form' | 'starting' | 'otp' | 'waiting';

export default function PayPage() {
  const router = useRouter();
  const { colors } = useTheme();
  const { placeOrder } = useData();
  const { clear } = useCart();
  const pending = getPending();

  const [networkKey, setNetworkKey] = useState<NetworkKey>('mtn');
  const [phone, setPhone] = useState<string>(''); // e164
  const [editing, setEditing] = useState(false);
  const [draftPhone, setDraftPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [phase, setPhase] = useState<Phase>('form');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [hint, setHint] = useState<string | undefined>();
  const [left, setLeft] = useState(APPROVAL_SECONDS);
  const reference = useRef('');
  const cancelled = useRef(false);
  const network = networkByKey(networkKey);

  // Restore last network and number, else use the profile number from checkout.
  useEffect(() => {
    loadPrefs().then((p) => {
      const saved = p.phone ?? (pending?.defaultPhone ? normalizeGhanaPhone(pending.defaultPhone) ?? undefined : undefined);
      if (saved) {
        setPhone(saved);
        setNetworkKey(p.network ?? guessNetwork(saved) ?? 'mtn');
      } else {
        setEditing(true);
      }
    });
  }, [pending?.defaultPhone]);

  const total = pending?.total ?? 0;

  const fail = useCallback((reason: FailReason) => {
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error).catch(() => {});
    setLastResult({ ok: false, reference: reference.current, network: networkKey, phone, amount: total, reason, at: Date.now() });
    router.replace('/pay/failed');
  }, [networkKey, phone, total, router]);

  const succeed = useCallback(() => {
    if (!pending) return;
    // Only now, after the server confirmed the charge, is the order created.
    const order = placeOrder({ ...pending.draft, payment: network.label });
    clear();
    setLastResult({ ok: true, reference: reference.current, network: networkKey, phone, amount: total, orderId: order.id, at: Date.now() });
    setPending(null);
    router.replace('/pay/success');
  }, [pending, placeOrder, network.label, clear, networkKey, phone, total, router]);

  // Poll while waiting + countdown.
  useEffect(() => {
    if (phase !== 'waiting') return;
    cancelled.current = false;
    setLeft(APPROVAL_SECONDS);
    const started = Date.now();
    const tick = setInterval(() => {
      const remaining = APPROVAL_SECONDS - Math.floor((Date.now() - started) / 1000);
      setLeft(Math.max(0, remaining));
    }, 500);
    const poll = setInterval(async () => {
      if (cancelled.current) return;
      const s = await checkCharge(reference.current);
      if (cancelled.current) return;
      if (s.status === 'success') succeed();
      else if (s.status === 'failed') fail(s.reason);
      else if (Date.now() - started >= APPROVAL_SECONDS * 1000) fail('timeout');
    }, 3000);
    return () => {
      cancelled.current = true;
      clearInterval(tick);
      clearInterval(poll);
    };
  }, [phase, succeed, fail]);

  if (!pending) {
    return (
      <Screen>
        <ScreenHeader title="Payment" />
        <Text variant="body" tone="muted" style={{ marginTop: 24 }}>Nothing to pay for. Go back to your cart.</Text>
        <Button title="Back to cart" style={{ marginTop: 16 }} onPress={() => router.replace('/buyer/cart')} />
      </Screen>
    );
  }

  const savePhone = () => {
    const e = normalizeGhanaPhone(draftPhone);
    if (!e) {
      setPhoneError('Enter a Ghana mobile number, like 024 412 3456');
      return;
    }
    setPhoneError(undefined);
    setPhone(e);
    setEditing(false);
    const g = guessNetwork(e);
    if (g) setNetworkKey(g); // a hint; the buyer can still change it
    Haptics.selectionAsync().catch(() => {});
  };

  const handleStart = async (r: Awaited<ReturnType<typeof startCharge>>) => {
    reference.current = r.reference || reference.current;
    if (r.status === 'failed') return fail(r.reason);
    setHint(r.displayText);
    await savePrefs({ network: networkKey, phone });
    setPhase(r.status === 'send_otp' ? 'otp' : 'waiting');
  };

  const pay = async () => {
    if (!phone) {
      setEditing(true);
      return;
    }
    setPhase('starting');
    handleStart(await startCharge({ phone, network, amount: total, email: pending.email }));
  };

  const sendOtp = async () => {
    if (otp.trim().length < 4) {
      setOtpError('Enter the code from the SMS');
      return;
    }
    setOtpError(undefined);
    setPhase('starting');
    const r = await submitOtp(reference.current, otp.trim());
    if (r.status === 'failed' && r.reason === 'wrong_otp') {
      setPhase('otp');
      setOtpError('That code was not accepted. Check it and try again.');
      return;
    }
    handleStart(r);
  };

  const cancel = () => {
    cancelled.current = true;
    setLastResult({ ok: false, reference: reference.current, network: networkKey, phone, amount: total, reason: 'cancelled', at: Date.now() });
    router.replace('/pay/failed');
  };

  if (phase === 'waiting') {
    return <Waiting network={network} phone={phone} total={total} left={left} hint={hint} onCancel={cancel} />;
  }

  const busy = phase === 'starting';

  return (
    <Screen
      scroll
      keyboard
      footer={
        phase === 'otp' ? (
          <Button title="Confirm code" loading={busy} onPress={sendOtp} iconRight="arrow-right" />
        ) : (
          <View style={{ gap: 10 }}>
            <SwipeToPay label={`Swipe to pay ${formatGHS(total)}`} loading={busy} disabled={editing && !phone} onComplete={pay} />
            <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' }}>
              <Icon name="lock" size={13} color="muted" />
              <Text variant="caption" tone="muted">Secured by Paystack. UniVille never sees your PIN.</Text>
            </View>
          </View>
        )
      }
    >
      <Stack.Screen options={{ gestureEnabled: false }} />
      <ScreenHeader title="Pay" subtitle={pending.draft.address} />

      {/* Amount */}
      <View style={{ marginTop: 20, backgroundColor: colors.hero, borderRadius: 28, padding: 22, gap: 6 }}>
        <Text variant="caption" tone="onHeroMuted">Total to pay</Text>
        <Text variant="big" tone="onHero">{formatGHS(total)}</Text>
        <View style={{ height: 1, backgroundColor: colors.onHeroMuted, opacity: 0.25, marginVertical: 8 }} />
        <Row label="Items" value={formatGHS(pending.draft.subtotal)} />
        <Row label="Delivery" value={pending.draft.deliveryFee === 0 ? 'Free' : formatGHS(pending.draft.deliveryFee)} />
        <Row label="Service fee" value={formatGHS(pending.draft.serviceFee)} />
      </View>

      {phase === 'otp' ? (
        <Card style={{ marginTop: 20, gap: 12 }}>
          <Text variant="heading">Enter your code</Text>
          <Text variant="body" tone="muted">{hint ?? `We sent a code to ${maskGhanaPhone(phone)}.`}</Text>
          <Input label="Code" icon="hash" keyboardType="number-pad" maxLength={8} value={otp} onChangeText={setOtp} error={otpError} placeholder="123456" />
          <Button title="Use a different number" variant="ghost" size="sm" onPress={() => { setPhase('form'); setEditing(true); }} />
        </Card>
      ) : (
        <>
          <Text variant="label" tone="muted" style={{ marginTop: 24, marginBottom: 10 }}>Pay with</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {NETWORKS.map((n) => (
              <NetworkTile key={n.key} n={n} on={n.key === networkKey} onPress={() => { setNetworkKey(n.key); Haptics.selectionAsync().catch(() => {}); }} />
            ))}
          </View>

          <Text variant="label" tone="muted" style={{ marginTop: 24, marginBottom: 10 }}>Mobile money number</Text>
          {editing ? (
            <Card style={{ gap: 10 }}>
              <Input
                label="Phone number"
                icon="phone"
                prefix="+233"
                keyboardType="phone-pad"
                placeholder="24 412 3456"
                value={draftPhone}
                onChangeText={setDraftPhone}
                error={phoneError}
                autoFocus
              />
              <View style={{ flexDirection: 'row', gap: 10 }}>
                {phone ? <Button title="Cancel" variant="outline" size="md" style={{ flex: 1 }} onPress={() => { setEditing(false); setPhoneError(undefined); }} /> : null}
                <Button title="Save number" size="md" style={{ flex: 1 }} onPress={savePhone} />
              </View>
            </Card>
          ) : (
            <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
              <View style={{ width: 44, height: 44, borderRadius: 22, backgroundColor: network.bg, alignItems: 'center', justifyContent: 'center' }}>
                <Icon name="smartphone" size={22} color={network.fg} />
              </View>
              <View style={{ flex: 1 }}>
                <Text variant="bodyBold">{maskGhanaPhone(phone)}</Text>
                <Text variant="caption" tone="muted">{network.label} · prompt goes to this number</Text>
              </View>
              <Pressable accessibilityRole="button" accessibilityLabel="Change phone number" hitSlop={8} onPress={() => { setDraftPhone(''); setEditing(true); }}>
                <Text variant="captionBold" tone="primary">Change</Text>
              </Pressable>
            </Card>
          )}
          <Text variant="caption" tone="muted" style={{ marginTop: 10 }}>
            You will get a prompt on this number. Approve it with your wallet PIN within 3 minutes. You can pay from a different number than your account's.
          </Text>
        </>
      )}
    </Screen>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant="caption" tone="onHeroMuted">{label}</Text>
      <Text variant="captionBold" tone="onHero">{value}</Text>
    </View>
  );
}

function NetworkTile({ n, on, onPress }: { n: Network; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ selected: on }}
      accessibilityLabel={n.label}
      onPress={onPress}
      style={{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 14, borderRadius: 18, borderWidth: 2, borderColor: on ? colors.text : colors.border, backgroundColor: colors.surface }}
    >
      <View style={{ width: 46, height: 46, borderRadius: 23, backgroundColor: n.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="captionBold" style={{ color: n.fg }}>{n.short}</Text>
      </View>
      <Text variant="captionBold" style={{ textAlign: 'center' }}>{n.label}</Text>
      <View style={{ position: 'absolute', top: 8, right: 8 }}>
        {on ? <Icon name="check-circle" size={16} color="text" /> : null}
      </View>
    </Pressable>
  );
}

function Waiting({ network, phone, total, left, hint, onCancel }: { network: Network; phone: string; total: number; left: number; hint?: string; onCancel: () => void }) {
  const { colors } = useTheme();
  const pulse = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(pulse, { toValue: 1, duration: 1800, easing: Easing.out(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  const mm = String(Math.floor(left / 60));
  const ss = String(left % 60).padStart(2, '0');
  const ring = (delay: number) => ({
    position: 'absolute' as const,
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 2,
    borderColor: network.bg,
    opacity: pulse.interpolate({ inputRange: [0, 1], outputRange: [0.7, 0] }),
    transform: [{ scale: pulse.interpolate({ inputRange: [0, 1], outputRange: [1 + delay, 2.2 + delay] }) }],
  });
  return (
    <Screen footer={<Button title="Cancel payment" variant="outline" onPress={onCancel} />}>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <View style={{ width: 120, height: 120, alignItems: 'center', justifyContent: 'center', marginBottom: 28 }}>
          <Animated.View style={ring(0)} />
          <Animated.View style={ring(0.3)} />
          <View style={{ width: 96, height: 96, borderRadius: 48, backgroundColor: network.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="smartphone" size={40} color={network.fg} />
          </View>
        </View>
        <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">Check your phone</Text>
        <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 16 }}>
          {hint ?? `Approve the ${network.label} request for ${formatGHS(total)} on ${maskGhanaPhone(phone)}.`}
        </Text>
        <Text variant="caption" tone="muted">No prompt? Dial {network.ussd} and open "Approvals".</Text>
        <View style={{ marginTop: 12, paddingHorizontal: 18, paddingVertical: 8, borderRadius: 20, backgroundColor: colors.surfaceAlt }}>
          <Text variant="bodyBold" accessibilityLiveRegion="polite">Expires in {mm}:{ss}</Text>
        </View>
      </View>
    </Screen>
  );
}
