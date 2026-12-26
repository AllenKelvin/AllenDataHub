import { useRouter } from 'expo-router';
import React from 'react';
import { View } from 'react-native';
import { Screen } from '@/components/Screen';
import { Text } from '@/components/Text';
import { Row, RowGroup, SectionHeader } from '@/components/ui';
import { AppearanceCard, LogoutRow, ProfileHeader, StatsRow } from '@/components/profile';
import { useAuth } from '@/context/AuthContext';
import { useData } from '@/context/DataContext';

export default function RiderProfile() {
  const router = useRouter();
  const { user, campus } = useAuth();
  const { completedJobs } = useData();
  return (
    <Screen scroll edges={['top']}>
      <Text variant="title" style={{ marginBottom: 16 }}>Profile</Text>
      <ProfileHeader name={user?.name ?? 'Rider'} subtitle={campus} badge="Verified rider" tone="accent" />
      <View style={{ marginTop: 20 }}>
        <StatsRow stats={[{ value: String(completedJobs.filter((j) => j.status === 'Delivered').length), label: 'Trips' }, { value: '4.9', label: 'Rating' }, { value: '98%', label: 'On time' }]} />
      </View>
      <SectionHeader title="Rider" />
      <RowGroup>
        <Row icon="truck" title="Vehicle" subtitle={user?.vehicle ?? 'Motorbike'} />
        <Row icon="credit-card" title="Payout method" subtitle="MTN MoMo" />
        <Row icon="arrow-up-right" title="Withdraw earnings" onPress={() => router.push('/wallet/withdraw')} />
        <Row icon="file-text" title="Student ID" subtitle="Verified" />
        <Row icon="help-circle" title="Help and support" />
      </RowGroup>
      <SectionHeader title="Appearance" />
      <AppearanceCard />
      <View style={{ marginTop: 20, marginBottom: 12 }}><LogoutRow /></View>
    </Screen>
  );
}
