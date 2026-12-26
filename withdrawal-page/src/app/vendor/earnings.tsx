import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Button } from '@/components/Button';
import { Screen, ScreenHeader } from '@/components/Screen';
import { Text } from '@/components/Text';
import { BarChart, Card, SectionHeader, StatTile } from '@/components/ui';
import { vendorPayouts, vendorWeek } from '@/data/mock';
import { formatGHS } from '@/lib/format';

export default function VendorEarnings() {
  const router = useRouter();
  const total = vendorWeek.reduce((n, d) => n + d.value, 0);
  return (
    <Screen scroll>
      <ScreenHeader title="Earnings" subtitle="This week" />
      <Card style={{ marginTop: 20, alignItems: 'center', gap: 4 }}>
        <Text variant="caption" tone="muted">Sales this week</Text>
        <Text variant="big">{formatGHS(total)}</Text>
      </Card>
      <View style={{ flexDirection: 'row', gap: 10, marginTop: 10 }}>
        <StatTile label="Available" value={formatGHS(1240)} />
        <StatTile label="Pending" value={formatGHS(185)} />
      </View>
      <SectionHeader title="Daily sales (GH₵)" />
      <BarChart data={vendorWeek} />
      <View style={{ marginTop: 16 }}>
        <Button title="Cash out to MoMo" icon="arrow-up-right" onPress={() => router.push('/wallet/withdraw')} />
      </View>
      <SectionHeader title="Recent payouts" />
      <View style={{ gap: 10 }}>
        {vendorPayouts.map((p) => (
          <Card key={p.id} style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
            <View>
              <Text variant="bodyBold">{p.date}</Text>
              <Text variant="caption" tone="muted">{p.method}</Text>
            </View>
            <Text variant="heading">{formatGHS(p.amount)}</Text>
          </Card>
        ))}
      </View>
    </Screen>
  );
}
