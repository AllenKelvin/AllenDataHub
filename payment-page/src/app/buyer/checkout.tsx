import { useRouter } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, View } from 'react-native';
import { Button } from '@/components/Button';
import { Icon } from '@/components/Icon';
import { Input } from '@/components/Input';
import { Screen, ScreenHeader } from '@/components/Screen';
import { SelectField } from '@/components/SelectField';
import { Text } from '@/components/Text';
import { Card, Segmented, SectionHeader } from '@/components/ui';
import { useAuth } from '@/context/AuthContext';
import { lineUnitPrice, useCart } from '@/context/CartContext';
import { useData } from '@/context/DataContext';
import { paymentMethods, pickupSpots, vendors } from '@/data/mock';
import { VEHICLES, Vehicle } from '@/data/types';
import { allowedVehicles, deliveryFeeFor, loadOf, recommendedVehicle, VEHICLE_INFO } from '@/data/vehicles';
import { VehicleIcon } from '@/components/VehicleIcon';
import { formatGHS } from '@/lib/format';
import { networkByLabel, setPending } from '@/lib/payments';
import { useTheme } from '@/theme/ThemeProvider';

const SERVICE_FEE = 2;

export default function Checkout() {
  const router = useRouter();
  const { colors } = useTheme();
  const { user } = useAuth();
  const { lines, vendorId, subtotal, clear } = useCart();
  const { placeOrder } = useData();
  const vendor = vendors.find((v) => v.id === vendorId);

  const [mode, setMode] = useState<'delivery' | 'pickup'>('delivery');
  const [address, setAddress] = useState<string | undefined>();
  const [payment, setPayment] = useState(paymentMethods[0]);
  const [note, setNote] = useState('');
  const load = loadOf(lines);
  const allowed = allowedVehicles(load);
  const recommended = recommendedVehicle(load);
  const [pickedVehicle, setPickedVehicle] = useState<Vehicle | null>(null);
  // Use the buyer's choice while it still fits the order, otherwise the recommended vehicle.
  const vehicle: Vehicle = pickedVehicle && allowed.includes(pickedVehicle) ? pickedVehicle : recommended;

  if (!vendor || lines.length === 0) {
    return (
      <Screen>
        <ScreenHeader title="Checkout" />
        <Text variant="body" tone="muted" style={{ marginTop: 24 }}>Your cart is empty.</Text>
      </Screen>
    );
  }

  const deliveryFee = mode === 'delivery' ? deliveryFeeFor(vendor.deliveryFee, vehicle) : 0;
  const total = subtotal + deliveryFee + SERVICE_FEE;
  const canOrder = mode === 'pickup' || !!address;

  const buildDraft = () => ({
    vendorId: vendor.id,
    lines: lines.map((l) => ({ name: l.option ? `${l.item.name} (${l.option.name})` : l.item.name, qty: l.qty, price: lineUnitPrice(l) })),
    subtotal,
    deliveryFee,
    serviceFee: SERVICE_FEE,
    mode,
    address: mode === 'delivery' ? address! : `Pickup at ${vendor.location}`,
    payment,
    note: note.trim() || undefined,
    customerName: user?.name ?? 'Customer',
    vehicle,
    load,
  });

  const submit = () => {
    // Mobile money goes through the UniVille pay page; the order is created only after payment is confirmed.
    if (networkByLabel(payment)) {
      setPending({ draft: buildDraft(), total });
      router.push('/pay');
      return;
    }
    const order = placeOrder(buildDraft());
    clear();
    router.replace(`/buyer/tracking/${order.id}`);
  };

  return (
    <Screen
      scroll
      keyboard
      footer={<Button title={`${networkByLabel(payment) ? 'Continue to pay' : 'Place order'} · ${formatGHS(total)}`} disabled={!canOrder} iconRight="arrow-right" onPress={submit} />}
    >
      <ScreenHeader title="Checkout" subtitle={vendor.name} />
      <View style={{ marginTop: 20 }}>
        <Segmented value={mode} onChange={setMode} options={[{ key: 'delivery', label: 'Delivery' }, { key: 'pickup', label: 'Pickup' }]} />
      </View>

      {mode === 'delivery' ? (
        <View style={{ marginTop: 16 }}>
          <SelectField label="Deliver to" icon="map-pin" placeholder="Choose a drop-off spot" value={address} options={pickupSpots} onChange={setAddress} />
        </View>
      ) : (
        <Card style={{ marginTop: 16, flexDirection: 'row', gap: 10, alignItems: 'center' }}>
          <Icon name="map-pin" size={20} />
          <Text variant="body" style={{ flex: 1 }}>Collect from {vendor.location}</Text>
        </Card>
      )}

      {mode === 'delivery' ? (
        <>
          <SectionHeader title="Delivery vehicle" right={`Order size: ${load <= 4 ? 'small' : load <= 12 ? 'medium' : load <= 30 ? 'large' : 'bulky'}`} />
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 10 }}>
            {VEHICLES.map((v) => {
              const ok = allowed.includes(v);
              const on = v === vehicle;
              const info = VEHICLE_INFO[v];
              return (
                <Pressable
                  key={v}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: on, disabled: !ok }}
                  accessibilityLabel={`${info.label}${ok ? '' : ', too small for this order'}`}
                  disabled={!ok}
                  onPress={() => setPickedVehicle(v)}
                  style={{
                    width: '31%',
                    minHeight: 104,
                    borderRadius: 16,
                    borderWidth: 1.5,
                    borderColor: on ? colors.text : colors.border,
                    backgroundColor: on ? colors.accent : colors.surface,
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: 4,
                    padding: 8,
                    opacity: ok ? 1 : 0.4,
                  }}
                >
                  <VehicleIcon vehicle={v} size={28} color={on ? colors.onAccent : colors.text} />
                  <Text variant="captionBold" style={{ color: on ? colors.onAccent : colors.text, textAlign: 'center' }}>{info.label}</Text>
                  <Text variant="caption" style={{ color: on ? colors.onAccent : colors.muted, fontSize: 12 }}>
                    {ok ? (info.surcharge > 0 ? `+ ${formatGHS(info.surcharge)}` : 'No extra') : 'Too small'}
                  </Text>
                  {v === recommended ? <Text variant="captionBold" style={{ color: on ? colors.onAccent : colors.coral, fontSize: 11 }}>Recommended</Text> : null}
                </Pressable>
              );
            })}
          </View>
          <Text variant="caption" tone="muted" style={{ marginTop: 8 }}>
            After you order, we search for available {VEHICLE_INFO[vehicle].label.toLowerCase()} riders nearby and the store picks one.
          </Text>
        </>
      ) : null}

      <SectionHeader title="Pay with" />
      <View style={{ gap: 10 }}>
        {paymentMethods.map((p) => {
          const on = p === payment;
          return (
            <Pressable
              key={p}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              onPress={() => setPayment(p)}
              style={{ minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 14, borderRadius: 16, borderWidth: 1.5, borderColor: on ? colors.text : colors.border, backgroundColor: colors.surface }}
            >
              <Icon name={on ? 'check-circle' : 'circle'} size={22} color={on ? 'text' : 'muted'} />
              <Text variant="bodyBold">{p}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={{ marginTop: 20 }}>
        <Input label="Note for the vendor (optional)" placeholder="e.g. less pepper" multiline value={note} onChangeText={setNote} />
      </View>

      <SectionHeader title="Summary" />
      <Card style={{ gap: 8 }}>
        <Line label="Items" value={formatGHS(subtotal)} />
        <Line label="Delivery fee" value={deliveryFee === 0 ? 'Free' : formatGHS(deliveryFee)} />
        <Line label="Service fee" value={formatGHS(SERVICE_FEE)} />
        <View style={{ height: 1, backgroundColor: colors.divider, marginVertical: 4 }} />
        <Line label="Total" value={formatGHS(total)} bold />
      </Card>
    </Screen>
  );
}

function Line({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text variant={bold ? 'heading' : 'body'} tone={bold ? 'text' : 'muted'}>{label}</Text>
      <Text variant={bold ? 'heading' : 'bodyBold'}>{value}</Text>
    </View>
  );
}
