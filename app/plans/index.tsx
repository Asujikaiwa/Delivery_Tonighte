import React, { useEffect, useState } from 'react';
import { View, Text, Pressable, FlatList, Image, ActivityIndicator, Alert, RefreshControl } from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Plus, Users, MapPin, Clock, Check, X, Flame } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { fetchMyPlans, fetchPlansAtVenue, rsvpPlan, promotePlan } from '@/lib/db';
import { useAppStore } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import type { PlanRpcRow, MyPlanRpcRow, RsvpStatus } from '@/lib/database.types';
import { colors, gradients } from '@/constants/theme';

/**
 * Plans tonight — list of plans the user can join.
 * Top section: My plans (created or RSVP'd to)
 * Bottom: Plans at my current venue (if checked in)
 */
export default function PlansList() {
  const currentVenue = useAppStore((s) => s.currentVenue);

  const [my, setMy] = useState<MyPlanRpcRow[]>([]);
  const [venuePlans, setVenuePlans] = useState<PlanRpcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const load = async () => {
    try {
      const mine = await fetchMyPlans();
      setMy(mine);
      if (currentVenue) {
        const at = await fetchPlansAtVenue(currentVenue.id);
        setVenuePlans(at.filter((p) => !mine.some((m) => m.id === p.id)));
      } else {
        setVenuePlans([]);
      }
    } catch (e) {
      Alert.alert("Couldn't load plans", e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVenue?.id]);

  const promote = async (planId: string) => {
    try {
      feedback.bump();
      await promotePlan(planId);
      Alert.alert('Promoted ✨', 'Your plan is on top of the venue feed for 2 hours.');
      load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('no_boosts_left')) {
        Alert.alert('No boosts left', 'Buy a boost in the shop first?', [
          { text: 'Cancel', style: 'cancel' },
          { text: 'Open shop', onPress: () => router.push('/store' as never) },
        ]);
      } else {
        Alert.alert("Couldn't promote", msg);
      }
    }
  };

  const rsvp = async (planId: string, status: RsvpStatus) => {
    try {
      feedback.bump();
      await rsvpPlan(planId, status);
      load();
    } catch (e) {
      Alert.alert("Couldn't RSVP", e instanceof Error ? e.message : String(e));
    }
  };

  if (loading) {
    return (
      <ScreenContainer>
        <Header />
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.neon500} size="large" />
        </View>
      </ScreenContainer>
    );
  }

  return (
    <ScreenContainer>
      <Header />
      <FlatList
        data={[]}
        ListHeaderComponent={
          <View style={{ gap: 18, paddingBottom: 16 }}>
            <Section title="My plans" empty={my.length === 0 ? 'No plans yet — create one or join one below.' : null}>
              {my.map((p) => (
                <PlanCard key={p.id} plan={p} onRsvp={(s) => rsvp(p.id, s)} owner={p.am_i_owner}
                  onPromote={p.am_i_owner ? () => promote(p.id) : undefined} />
              ))}
            </Section>

            {currentVenue && (
              <Section
                title={`At ${currentVenue.name}`}
                empty={venuePlans.length === 0 ? 'No plans at this venue yet. Start one to fire up the night.' : null}
              >
                {venuePlans.map((p) => (
                  <PlanCard key={p.id} plan={p} onRsvp={(s) => rsvp(p.id, s)} owner={false} />
                ))}
              </Section>
            )}
          </View>
        }
        renderItem={null as never}
        contentContainerStyle={{ paddingHorizontal: 16, paddingTop: 16, paddingBottom: 80 }}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => {
              setRefreshing(true);
              load();
            }}
            tintColor={colors.neon500}
          />
        }
      />

      {/* FAB */}
      <Pressable
        onPress={() => router.push('/plans/new' as never)}
        style={{
          position: 'absolute', right: 20, bottom: 30,
          shadowColor: colors.neon500, shadowOpacity: 0.55,
          shadowRadius: 16, shadowOffset: { width: 0, height: 0 }, elevation: 10,
        }}
      >
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{ width: 56, height: 56, borderRadius: 28, alignItems: 'center', justifyContent: 'center' }}
        >
          <Plus color="#fff" size={26} />
        </LinearGradient>
      </Pressable>
    </ScreenContainer>
  );
}

function Header() {
  return (
    <View className="flex-row items-center px-4 py-3 border-b border-night-700">
      <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
        <ChevronLeft color="#fff" size={26} />
      </Pressable>
      <Text className="text-white text-base font-bold flex-1 text-center">Plans tonight</Text>
      <View className="w-10" />
    </View>
  );
}

function Section({ title, children, empty }: { title: string; children?: React.ReactNode; empty: string | null }) {
  return (
    <View>
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-3 px-1">
        {title}
      </Text>
      {empty ? (
        <Text className="text-textMuted text-sm px-1">{empty}</Text>
      ) : (
        <View style={{ gap: 10 }}>{children}</View>
      )}
    </View>
  );
}

function PlanCard({ plan, onRsvp, owner, onPromote }: { plan: PlanRpcRow; onRsvp: (s: RsvpStatus) => void; owner: boolean; onPromote?: () => void }) {
  const when = new Date(plan.when_at);
  const ts = when.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  return (
    <View
      className="rounded-2xl overflow-hidden"
      style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: owner ? colors.neon500 + '80' : colors.night600 }}
    >
      <View className="p-4">
        <View className="flex-row items-center" style={{ gap: 10 }}>
          {plan.owner_photo ? (
            <Image source={{ uri: plan.owner_photo }} style={{ width: 36, height: 36, borderRadius: 18 }} />
          ) : (
            <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.night700 }} />
          )}
          <View className="flex-1">
            <Text className="text-white font-bold" numberOfLines={1}>{plan.owner_name}</Text>
            <View className="flex-row items-center" style={{ gap: 8 }}>
              {plan.venue_name && (
                <View className="flex-row items-center" style={{ gap: 3 }}>
                  <MapPin color={colors.textDim} size={11} />
                  <Text className="text-textDim text-xs">{plan.venue_name}</Text>
                </View>
              )}
              <View className="flex-row items-center" style={{ gap: 3 }}>
                <Clock color={colors.textDim} size={11} />
                <Text className="text-textDim text-xs">{ts}</Text>
              </View>
            </View>
          </View>
        </View>

        <Text className="text-white text-base font-black mt-3" numberOfLines={2}>{plan.title}</Text>
        {plan.description ? (
          <Text className="text-textMuted text-sm mt-1" numberOfLines={3}>{plan.description}</Text>
        ) : null}

        <View className="flex-row items-center mt-3" style={{ gap: 14 }}>
          <View className="flex-row items-center" style={{ gap: 4 }}>
            <Users color={colors.neon300} size={13} />
            <Text className="text-neon-300 text-xs font-bold">
              {plan.going_count} going
            </Text>
          </View>
          {plan.maybe_count > 0 && (
            <Text className="text-textDim text-xs">{plan.maybe_count} maybe</Text>
          )}
          <Text className="text-textDim text-xs">· max {plan.max_attendees}</Text>
        </View>
      </View>

      {!owner && (
        <View className="flex-row border-t" style={{ borderColor: colors.night600 }}>
          <RsvpButton label="Going" Icon={Check} active={plan.my_status === 'going'} onPress={() => onRsvp('going')} primary />
          <View style={{ width: 1, backgroundColor: colors.night600 }} />
          <RsvpButton label="Maybe" Icon={Users} active={plan.my_status === 'maybe'} onPress={() => onRsvp('maybe')} />
          <View style={{ width: 1, backgroundColor: colors.night600 }} />
          <RsvpButton label="Pass" Icon={X} active={plan.my_status === 'declined'} onPress={() => onRsvp('declined')} />
        </View>
      )}
    </View>
  );
}

function RsvpButton({
  label, Icon, active, onPress, primary = false,
}: { label: string; Icon: typeof Check; active: boolean; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => ({
        flex: 1, paddingVertical: 12, alignItems: 'center', flexDirection: 'row', justifyContent: 'center',
        gap: 6,
        backgroundColor: pressed ? colors.night700 : active ? (primary ? colors.neon500 + '22' : colors.night700) : 'transparent',
      })}
    >
      <Icon color={active ? (primary ? colors.neon300 : '#fff') : colors.textMuted} size={14} />
      <Text style={{ color: active ? (primary ? colors.neon300 : '#fff') : colors.textMuted, fontWeight: '700', fontSize: 13 }}>
        {label}
      </Text>
    </Pressable>
  );
}
