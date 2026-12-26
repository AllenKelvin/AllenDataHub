import * as Haptics from 'expo-haptics';
import { Stack, useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Animated, Easing, Pressable, TextInput, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { OtpInput, OtpStatus } from '@/components/OtpInput';
import { Screen, ScreenHeader } from '@/components/Screen';
import { SwipeToPay } from '@/components/SwipeToPay';
import { Text } from '@/components/Text';
import { Card, SectionHeader } from '@/components/ui';
import { formatGHS } from '@/lib/format';
import { guessNetwork, loadPrefs, Network, NETWORKS, NetworkKey, networkByKey, savePrefs } from '@/lib/payments';
import { holdFunds, settleWithdrawal, setWithdrawResult, useWallet, Withdrawal } from '@/lib/wallet';
import { checkWithdrawal, confirmWithdrawal, feeFor, MAX_WITHDRAW, MIN_WITHDRAW, receiveFor, startWithdrawal, WithdrawFail } from '@/lib/withdraw';
import { maskGhanaPhone, normalizeGhanaPhone } from '@/lib/validation';
import { useTheme } from '@/theme/ThemeProvider';

type Phase = 'form' | 'starting' | 'otp' | 'processing';
const GIVE_UP_AFTER_MS = 90_000; // after this we show "in progress" and keep checking on the server

export default function Withdraw() {
  const router = useRouter();
  const { colors } = useTheme();
  const { balance, history } = useWallet();

  const [amountText, setAmountText] = useState('');
  const [networkKey, setNetworkKey] = useState<NetworkKey>('mtn');
  const [phone, setPhone] = useState('');
  const [editing, setEditing] = useState(false);
  const [draftPhone, setDraftPhone] = useState('');
  const [phoneError, setPhoneError] = useState<string | undefined>();
  const [phase, setPhase] = useState<Phase>('form');
  const [otp, setOtp] = useState('');
  const [otpError, setOtpError] = useState<string | undefined>();
  const [otpStatus, setOtpStatus] = useState<OtpStatus>('idle');
  const [verifying, setVerifying] = useState(false);
  const [resendIn, setResendIn] = useState(30);
  const reference = useRef('');
  const wd = useRef<Withdrawal | null>(null);
  const alive = useRef(true);
  const network = networkByKey(networkKey);

  const amount = Math.round((parseFloat(amountText.replace(',', '.')) || 0) * 100) / 100;
  const amountError =
    amountText === '' ? undefined
    : amount < MIN_WITHDRAW ? `Minimum is ${formatGHS(MIN_WITHDRAW)}`
    : amount > MAX_WITHDRAW ? `Maximum per withdrawal is ${formatGHS(MAX_WITHDRAW)}`
    : amount > balance ? 'More than your balance'
    : undefined;
  const valid = amount >= MIN_WITHDRAW && !amountError && !!phone;

  useEffect(() => {
    alive.current = true;
    loadPrefs().then((p) => {
      if (p.phone) { setPhone(p.phone); setNetworkKey(p.network ?? guessNetwork(p.phone) ?? 'mtn'); } else setEditing(true);
    });
    return () => { alive.current = false; };
  }, []);

  const finish = useCallback((ok: boolean, extra?: { pending?: boolean; reason?: WithdrawFail }) => {
    if (!wd.current) return;
    if (!extra?.pending) settleWithdrawal(wd.current.id, ok ? 'success' : 'failed');
    Haptics.notificationAsync(ok ? Haptics.NotificationFeedbackType.Success : Haptics.NotificationFeedbackType.Error).catch(() => {});
    setWithdrawResult({ ok, pending: extra?.pending, reason: extra?.reason, w: { ...wd.current, status: ok ? 'success' : 'failed' } });
    router.replace(ok ? '/wallet/withdraw-success' : '/wallet/withdraw-failed');
  }, [router]);

  // Poll the server while processing
  useEffect(() => {
    if (phase !== 'processing') return;
    const started = Date.now();
    const poll = setInterval(async () => {
      const s = await checkWithdrawal(reference.current);
      if (!alive.current) return;
      if (s.status === 'success') finish(true);
      else if (s.status === 'failed') finish(false, { reason: s.reason });
      else if (Date.now() - started > GIVE_UP_AFTER_MS) finish(true, { pending: true });
    }, 3000);
    return () => clearInterval(poll);
  }, [phase, finish]);

  const begin = (r: Awaited<ReturnType<typeof startWithdrawal>>) => {
    if (r.status === 'failed') {
      wd.current = wd.current ?? mkWithdrawal('');
      setWithdrawResult({ ok: false, reason: r.reason, w: wd.current });
      router.replace('/wallet/withdraw-failed');
      return;
    }
    reference.current = r.reference;
    wd.current = mkWithdrawal(r.reference);
    if (r.status === 'otp_required') setPhase('otp');
    else goProcessing();
  };

  const mkWithdrawal = (ref: string): Withdrawal => ({
    id: ref || `tmp-${Date.now()}`, reference: ref, amount, fee: feeFor(amount), network: networkKey, phone, status: 'processing', at: Date.now(),
  });

  const goProcessing = () => {
    if (wd.current) holdFunds(wd.current);
    savePrefs({ network: networkKey, phone });
    setPhase('processing');
  };

  const submit = async () => {
    if (!valid) return;
    wd.current = mkWithdrawal('');
    setPhase('starting');
    begin(await startWithdrawal({ amount, phone, network }));
  };

  const sendCode = async (code: string) => {
    if (verifying || code.length < 6) return;
    setVerifying(true);
    setOtpError(undefined);
    const r = await confirmWithdrawal(reference.current, code);
    if (!alive.current) return;
    if (r.status === 'wrong_code') {
      setOtpStatus('error');
      setOtpError('That code is not right. Check the SMS and try again.');
      setTimeout(() => { if (!alive.current) return; setOtp(''); setOtpStatus('idle'); setVerifying(false); }, 900);
      return;
    }
    if (r.status === 'failed') { setVerifying(false); begin(r); return; }
    setOtpStatus('success');
    setTimeout(() => { if (!alive.current) return; setVerifying(false); goProcessing(); }, 800);
  };

  // Resend countdown on the code step
  useEffect(() => {
    if (phase !== 'otp') return;
    setResendIn(30);
    const t = setInterval(() => setResendIn((n) => (n > 0 ? n - 1 : 0)), 1000);
    return () => clearInterval(t);
  }, [phase]);

  const savePhone = () => {
    const e = normalizeGhanaPhone(draftPhone);
    if (!e) { setPhoneError('Enter a Ghana mobile number, like 024 412 3456'); return; }
    setPhoneError(undefined); setPhone(e); setEditing(false);
    const g = guessNetwork(e); if (g) setNetworkKey(g);
  };

  if (phase === 'processing') return <Processing network={network} phone={phone} amount={amount} />;

  const busy = phase === 'starting';
  const quick = [25, 50, 100].filter((q) => q <= balance);

  return (
    <Screen
      scroll
      keyboard
      footer={
        phase === 'otp' ? (
          <Button title="Confirm and withdraw" disabled={otp.length < 6 || verifying} loading={verifying && otpStatus === 'idle'} onPress={() => sendCode(otp)} iconRight="arrow-right" />
        ) : (
          <View style={{ gap: 10 }}>
            <SwipeToPay label={valid ? `Swipe to withdraw ${formatGHS(amount)}` : 'Enter an amount to withdraw'} loading={busy} disabled={!valid} onComplete={submit} />
            <View style={{ flexDirection: 'row', gap: 6, justifyContent: 'center', alignItems: 'center' }}>
              <Icon name="shield" size={13} color="muted" />
              <Text variant="caption" tone="muted">Sent through Paystack. Usually arrives within minutes.</Text>
            </View>
          </View>
        )
      }
    >
      <Stack.Screen options={{ gestureEnabled: phase === 'form' }} />
      <ScreenHeader title="Withdraw" subtitle="Move money from your wallet to mobile money" />

      <View style={{ marginTop: 18, backgroundColor: colors.hero, borderRadius: 28, padding: 22, overflow: 'hidden' }}>
        <View style={{ position: 'absolute', right: -36, top: -36, width: 130, height: 130, borderRadius: 65, backgroundColor: colors.accent, opacity: 0.16 }} />
        <Text variant="caption" tone="onHeroMuted">Available balance</Text>
        <Text variant="big" tone="onHero" style={{ marginTop: 4 }}>{formatGHS(balance)}</Text>
      </View>

      {phase === 'otp' ? (
        <View style={{ marginTop: 28, alignItems: 'center', gap: 14 }}>
          <View style={{ width: 64, height: 64, borderRadius: 32, backgroundColor: otpStatus === 'success' ? 'rgba(31,157,85,0.14)' : otpStatus === 'error' ? 'rgba(201,58,34,0.12)' : colors.surfaceAlt, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name={otpStatus === 'success' ? 'check' : otpStatus === 'error' ? 'x' : 'shield'} size={30} color={otpStatus === 'success' ? '#1F9D55' : otpStatus === 'error' ? colors.danger : colors.text} />
          </View>
          <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">Confirm it is you</Text>
          <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 12 }}>
            We sent a 6-digit code to your registered number. Enter it to release {formatGHS(receiveFor(amount))} to {maskGhanaPhone(phone)}.
          </Text>
          <View style={{ marginTop: 8 }}>
            <OtpInput value={otp} onChange={(v) => { setOtp(v); if (otpStatus !== 'idle') setOtpStatus('idle'); }} onComplete={sendCode} status={otpStatus} disabled={verifying} />
          </View>
          <Text variant="caption" tone={otpStatus === 'error' ? 'danger' : otpStatus === 'success' ? 'success' : 'muted'} style={{ minHeight: 18, textAlign: 'center' }} accessibilityLiveRegion="polite">
            {otpStatus === 'error' ? otpError : otpStatus === 'success' ? 'Code confirmed' : ' '}
          </Text>
          <Pressable accessibilityRole="button" disabled={resendIn > 0} hitSlop={8} onPress={() => setResendIn(30)}>
            <Text variant="captionBold" tone={resendIn > 0 ? 'muted' : 'primary'}>{resendIn > 0 ? `Resend code in 0:${String(resendIn).padStart(2, '0')}` : 'Resend code'}</Text>
          </Pressable>
        </View>
      ) : (
        <>
          <Text variant="label" tone="muted" style={{ marginTop: 24 }}>Amount</Text>
          <View style={{ flexDirection: 'row', alignItems: 'baseline', justifyContent: 'center', marginTop: 6 }}>
            <Text variant="title" tone="muted" style={{ marginRight: 6 }}>GH₵</Text>
            <TextInput
              accessibilityLabel="Amount to withdraw in Ghana cedis"
              value={amountText}
              onChangeText={(t) => setAmountText(t.replace(/[^0-9.,]/g, ''))}
              keyboardType="decimal-pad"
              placeholder="0.00"
              placeholderTextColor={colors.placeholder}
              style={{ minWidth: 120, fontSize: 48, lineHeight: 56, fontFamily: 'BricolageGrotesque_800ExtraBold', color: amountError ? colors.danger : colors.text, textAlign: 'center' }}
            />
          </View>
          <Text variant="caption" tone={amountError ? 'danger' : 'muted'} style={{ textAlign: 'center', minHeight: 18 }} accessibilityLiveRegion="polite">
            {amountError ?? `Min ${formatGHS(MIN_WITHDRAW)} · Max ${formatGHS(MAX_WITHDRAW)}`}
          </Text>
          <View style={{ flexDirection: 'row', gap: 8, justifyContent: 'center', marginTop: 10, flexWrap: 'wrap' }}>
            {quick.map((q) => <Chip key={q} label={String(q)} onPress={() => setAmountText(String(q))} />)}
            <Chip label="Max" onPress={() => setAmountText(String(Math.min(balance, MAX_WITHDRAW)))} />
          </View>

          <Text variant="label" tone="muted" style={{ marginTop: 24, marginBottom: 10 }}>Send to</Text>
          <View style={{ flexDirection: 'row', gap: 10 }}>
            {NETWORKS.map((n) => <NetTile key={n.key} n={n} on={n.key === networkKey} onPress={() => { setNetworkKey(n.key); Haptics.selectionAsync().catch(() => {}); }} />)}
          </View>
          <View style={{ marginTop: 12 }}>
            {editing ? (
              <Card style={{ gap: 10 }}>
                <Input label="Mobile money number" icon="phone" prefix="+233" keyboardType="phone-pad" placeholder="24 412 3456" value={draftPhone} onChangeText={setDraftPhone} error={phoneError} autoFocus />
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
                  <Text variant="caption" tone="muted">{network.label}</Text>
                </View>
                <Pressable accessibilityRole="button" accessibilityLabel="Change phone number" hitSlop={8} onPress={() => { setDraftPhone(''); setEditing(true); }}>
                  <Text variant="captionBold" tone="primary">Change</Text>
                </Pressable>
              </Card>
            )}
          </View>
          <Text variant="caption" tone="muted" style={{ marginTop: 8 }}>Make sure the number is registered on the network you chose. A wrong network can make the transfer fail.</Text>

          {amount >= MIN_WITHDRAW ? (
            <Card style={{ marginTop: 18, gap: 8 }}>
              <Row label="Withdraw from wallet" value={formatGHS(amount)} />
              <Row label="Transfer fee" value={formatGHS(feeFor(amount))} />
              <View style={{ height: 1, backgroundColor: colors.divider }} />
              <Row label="You receive" value={formatGHS(receiveFor(amount))} bold />
            </Card>
          ) : null}

          {history.length > 0 ? (
            <>
              <SectionHeader title="Recent withdrawals" />
              <View style={{ gap: 8 }}>
                {history.slice(0, 4).map((h) => (
                  <Card key={h.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
                    <Icon name={h.status === 'success' ? 'check-circle' : h.status === 'failed' ? 'x-circle' : 'clock'} size={20} color={h.status === 'failed' ? 'danger' : h.status === 'success' ? 'success' : 'muted'} />
                    <View style={{ flex: 1 }}>
                      <Text variant="bodyBold">{formatGHS(h.amount)}</Text>
                      <Text variant="caption" tone="muted">{networkByKey(h.network).label} · {new Date(h.at).toLocaleDateString('en-GH', { day: 'numeric', month: 'short' })}</Text>
                    </View>
                    <Text variant="captionBold" tone="muted">{h.status === 'success' ? 'Sent' : h.status === 'failed' ? 'Returned' : 'Processing'}</Text>
                  </Card>
                ))}
              </View>
            </>
          ) : null}
        </>
      )}
    </Screen>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant={bold ? 'bodyBold' : 'body'} tone={bold ? 'text' : 'muted'}>{label}</Text>
      <Text variant="bodyBold">{value}</Text>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={{ paddingHorizontal: 18, height: 38, borderRadius: 19, borderWidth: 1.5, borderColor: colors.border, backgroundColor: colors.surface, alignItems: 'center', justifyContent: 'center' }}>
      <Text variant="captionBold">{label === 'Max' ? 'Max' : `GH₵ ${label}`}</Text>
    </Pressable>
  );
}

function NetTile({ n, on, onPress }: { n: Network; on: boolean; onPress: () => void }) {
  const { colors } = useTheme();
  return (
    <Pressable accessibilityRole="radio" accessibilityState={{ selected: on }} accessibilityLabel={n.label} onPress={onPress}
      style={{ flex: 1, alignItems: 'center', gap: 8, paddingVertical: 12, borderRadius: 18, borderWidth: 2, borderColor: on ? colors.text : colors.border, backgroundColor: colors.surface }}>
      <View style={{ width: 42, height: 42, borderRadius: 21, backgroundColor: n.bg, alignItems: 'center', justifyContent: 'center' }}>
        <Text variant="captionBold" style={{ color: n.fg }}>{n.short}</Text>
      </View>
      <Text variant="captionBold" style={{ textAlign: 'center' }}>{n.label}</Text>
    </Pressable>
  );
}

/** Money-moving animation: coins slide from the wallet toward the phone. */
function Processing({ network, phone, amount }: { network: Network; phone: string; amount: number }) {
  const { colors } = useTheme();
  const t = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.timing(t, { toValue: 1, duration: 1600, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [t]);
  const coin = (delay: number) => ({
    position: 'absolute' as const, left: 0, top: 18, width: 16, height: 16, borderRadius: 8, backgroundColor: colors.accent,
    opacity: t.interpolate({ inputRange: [0, delay, delay + 0.15, delay + 0.7, 1].map((v) => Math.min(1, v)), outputRange: [0, 0, 1, 1, 0] }),
    transform: [{ translateX: t.interpolate({ inputRange: [0, 1], outputRange: [0, 120] }) }],
  });
  return (
    <Screen>
      <Stack.Screen options={{ gestureEnabled: false }} />
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', gap: 14 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 24, marginBottom: 24 }}>
          <View style={{ width: 72, height: 72, borderRadius: 24, backgroundColor: colors.hero, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="credit-card" size={32} color={colors.accent} />
          </View>
          <View style={{ width: 120, height: 52 }}>
            <Animated.View style={coin(0.0)} />
            <Animated.View style={coin(0.2)} />
          </View>
          <View style={{ width: 72, height: 72, borderRadius: 36, backgroundColor: network.bg, alignItems: 'center', justifyContent: 'center' }}>
            <Icon name="smartphone" size={32} color={network.fg} />
          </View>
        </View>
        <Text variant="title" style={{ textAlign: 'center' }} accessibilityRole="header">Sending {formatGHS(receiveFor(amount))}</Text>
        <Text variant="body" tone="muted" style={{ textAlign: 'center', paddingHorizontal: 20 }}>
          To {network.label} · {maskGhanaPhone(phone)}. Keep the app open, this usually takes under a minute.
        </Text>
      </View>
    </Screen>
  );
}
