import React, { useEffect, useState } from 'react';
import {
  View, Text, Pressable, FlatList, Image, ActivityIndicator, Alert, RefreshControl,
} from 'react-native';
import { router } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { ChevronLeft, Calendar, Ticket, MapPin, Clock, Users, Check } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { fetchUpcomingEvents, fetchMyTickets, buyEventTicket } from '@/lib/db';
import { useAppStore } from '@/store/useAppStore';
import { feedback } from '@/lib/feedback';
import type { UpcomingEventRpcRow, MyTicketRpcRow } from '@/lib/database.types';
import { colors, gradients } from '@/constants/theme';

type Tab = 'upcoming' | 'mine';

/**
 * Events tonight — paid parties hosted by ToNighte or partner venues.
 * Revenue split with host (creator economy). Tickets are purchased here
 * and surfaced as redemption codes for the host to scan at the door.
 */
export default function EventsList() {
  const currentVenue = useAppStore((s) => s.currentVenue);
  const [tab, setTab] = useState<Tab>('upcoming');
  const [events, setEvents] = useState<UpcomingEventRpcRow[]>([]);
  const [tickets, setTickets] = useState<MyTicketRpcRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = async () => {
    try {
      const [ev, tx] = await Promise.all([
        fetchUpcomingEvents(currentVenue?.id ?? null),
        fetchMyTickets(),
      ]);
      setEvents(ev);
      setTickets(tx);
    } catch (e) {
      Alert.alert("Couldn't load events", e instanceof Error ? e.message : String(e));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentVenue?.id]);

  const buy = async (event: UpcomingEventRpcRow) => {
    setBusyId(event.id);
    try {
      feedback.bump();
      const t = await buyEventTicket(event.id);
      Alert.alert('Ticket purchased 🎟', `Code: ${t?.code ?? '—'}. Show this at the door.`);
      load();
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('sold_out')) Alert.alert('Sold out', 'This event is fully booked.');
      else Alert.alert("Couldn't buy", msg);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScreenContainer>
      <View className="flex-row items-center px-4 py-3 border-b border-night-700">
        <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
          <ChevronLeft color="#fff" size={26} />
        </Pressable>
        <Text className="text-white text-base font-bold flex-1 text-center">Events</Text>
        <View className="w-10" />
      </View>

      <View className="flex-row mx-4 mt-3 p-1 rounded-full" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
        {(['upcoming','mine'] as Tab[]).map((t) => {
          const active = tab === t;
          return (
            <Pressable
              key={t}
              onPress={() => setTab(t)}
              style={{
                flex: 1, paddingVertical: 8, alignItems: 'center', borderRadius: 999,
                backgroundColor: active ? colors.neon500 : 'transparent',
              }}
            >
              <Text style={{ color: active ? '#fff' : colors.textMuted, fontWeight: '700' }}>
                {t === 'upcoming' ? 'Upcoming' : `My tickets · ${tickets.length}`}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {loading ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={colors.neon500} size="large" />
        </View>
      ) : tab === 'upcoming' ? (
        <FlatList
          data={events}
          keyExtractor={(e) => e.id}
          contentContainerStyle={{ padding: 16, gap: 12, paddingBottom: 80 }}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} tintColor={colors.neon500} />
          }
          renderItem={({ item }) => (
            <EventCard event={item} busy={busyId === item.id} onBuy={() => buy(item)} />
          )}
          ListEmptyComponent={
            <View className="items-center mt-16 px-8">
              <Calendar color={colors.textDim} size={48} />
              <Text className="text-white text-base font-bold mt-3 text-center">
                No events {currentVenue ? `at ${currentVenue.name}` : 'right now'}
              </Text>
              <Text className="text-textMuted text-center text-sm mt-1">
                Check back later — venue partners drop events all night long.
              </Text>
            </View>
          }
        />
      ) : (
        <FlatList
          data={tickets}
          keyExtractor={(t) => t.ticket_id}
          contentContainerStyle={{ padding: 16, gap: 12 }}
          renderItem={({ item }) => <TicketCard ticket={item} />}
          ListEmptyComponent={
            <View className="items-center mt-16 px-8">
              <Ticket color={colors.textDim} size={48} />
              <Text className="text-white text-base font-bold mt-3 text-center">
                No tickets yet
              </Text>
            </View>
          }
        />
      )}
    </ScreenContainer>
  );
}

function EventCard({ event, busy, onBuy }: { event: UpcomingEventRpcRow; busy: boolean; onBuy: () => void }) {
  const when = new Date(event.when_at);
  const sold = event.tickets_sold;
  const left = event.capacity - sold;
  const free = event.price_cents === 0;
  return (
    <View className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.night600 }}>
      {event.cover_photo_url && (
        <Image source={{ uri: event.cover_photo_url }} style={{ width: '100%', height: 140 }} />
      )}
      <View className="p-4">
        <Text className="text-white text-lg font-black">{event.title}</Text>
        <View className="flex-row items-center mt-1" style={{ gap: 12 }}>
          {event.venue_name && (
            <View className="flex-row items-center" style={{ gap: 3 }}>
              <MapPin color={colors.textDim} size={11} />
              <Text className="text-textDim text-xs">{event.venue_name}</Text>
            </View>
          )}
          <View className="flex-row items-center" style={{ gap: 3 }}>
            <Clock color={colors.textDim} size={11} />
            <Text className="text-textDim text-xs">{when.toLocaleString()}</Text>
          </View>
        </View>
        {event.description ? (
          <Text className="text-textMuted text-sm mt-2" numberOfLines={3}>{event.description}</Text>
        ) : null}

        <View className="flex-row items-center justify-between mt-3">
          <View className="flex-row items-center" style={{ gap: 4 }}>
            <Users color={colors.neon300} size={12} />
            <Text className="text-neon-300 text-xs font-bold">
              {sold}/{event.capacity} · {left > 0 ? `${left} left` : 'sold out'}
            </Text>
          </View>
          <Text className="text-white text-base font-black">
            {free ? 'Free' : `$${(event.price_cents / 100).toFixed(2)}`}
          </Text>
        </View>

        <Pressable onPress={onBuy} disabled={busy || event.i_have_ticket || left <= 0} className="mt-3">
          <LinearGradient
            colors={event.i_have_ticket ? ['#00FFB2','#00B884'] : gradients.brand}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              borderRadius: 999, paddingVertical: 12, alignItems: 'center',
              opacity: busy ? 0.5 : 1, flexDirection: 'row', justifyContent: 'center', gap: 8,
            }}
          >
            {event.i_have_ticket ? <Check color="#fff" size={16} /> : <Ticket color="#fff" size={16} />}
            <Text className="text-white text-sm font-black tracking-wide">
              {busy ? 'Buying…' : event.i_have_ticket ? 'You have a ticket' : left <= 0 ? 'Sold out' : free ? 'RSVP free' : `Buy ticket · $${(event.price_cents/100).toFixed(2)}`}
            </Text>
          </LinearGradient>
        </Pressable>
      </View>
    </View>
  );
}

function TicketCard({ ticket }: { ticket: MyTicketRpcRow }) {
  const when = new Date(ticket.when_at);
  return (
    <View className="rounded-2xl overflow-hidden" style={{ backgroundColor: colors.night800, borderWidth: 1, borderColor: colors.neon500 + '80' }}>
      <View className="p-4">
        <View className="flex-row items-start">
          <View className="flex-1">
            <Text className="text-white text-lg font-black">{ticket.title}</Text>
            <Text className="text-textMuted text-xs mt-1">
              {ticket.venue_name ? `${ticket.venue_name} · ` : ''}{when.toLocaleString()}
            </Text>
          </View>
          {ticket.cover_photo_url && (
            <Image source={{ uri: ticket.cover_photo_url }} style={{ width: 56, height: 56, borderRadius: 12 }} />
          )}
        </View>

        <View className="mt-4 p-3 rounded-xl" style={{ backgroundColor: colors.night700, borderWidth: 1, borderColor: colors.night600 }}>
          <Text className="text-textMuted text-[10px] tracking-widest font-black uppercase">Code</Text>
          <Text className="text-neon-300 text-2xl font-black tracking-widest mt-1">
            {ticket.code.toUpperCase()}
          </Text>
        </View>

        <View className="flex-row items-center justify-between mt-3">
          <Text className="text-textDim text-xs">
            {ticket.ticket_status === 'redeemed' ? '✓ Redeemed' : ticket.ticket_status === 'refunded' ? '↩ Refunded' : 'Active'}
          </Text>
          <Text className="text-white text-sm font-bold">${(ticket.amount_cents/100).toFixed(2)}</Text>
        </View>
      </View>
    </View>
  );
}
