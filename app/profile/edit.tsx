import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  ScrollView,
  Pressable,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { router } from 'expo-router';
import { ChevronLeft, Check, Eye } from 'lucide-react-native';
import { ScreenContainer } from '@/components/ScreenContainer';
import { PhotoGallery } from '@/components/PhotoGallery';
import { InterestsPicker } from '@/components/InterestsPicker';
import { useAppStore } from '@/store/useAppStore';
import { pickAndUploadPhoto, deletePhoto, reorderPhotos as reorderPhotosCloud } from '@/lib/storage';
import { colors } from '@/constants/theme';

/**
 * Edit profile screen. Local draft state for text fields (so Cancel can
 * discard); photo operations hit Supabase Storage immediately because
 * those have their own progress UI in the gallery component.
 */
export default function EditProfile() {
  const me = useAppStore((s) => s.me);
  const myPhotos = useAppStore((s) => s.myPhotos);
  const updateProfile = useAppStore((s) => s.updateProfile);
  const toggleInterest = useAppStore((s) => s.toggleInterest);

  if (!me) {
    return (
      <ScreenContainer>
        <View className="flex-1 items-center justify-center">
          <Text className="text-textMuted">Loading…</Text>
        </View>
      </ScreenContainer>
    );
  }

  const [name, setName] = useState(me.name);
  const [age, setAge] = useState(String(me.age));
  const [city, setCity] = useState(me.city);
  const [bio, setBio] = useState(me.bio);
  const [busy, setBusy] = useState(false);

  const handleSave = async () => {
    setBusy(true);
    const ageNum = parseInt(age, 10);
    try {
      await updateProfile({
        name: name.trim() || me.name,
        city: city.trim() || me.city,
        bio: bio.trim(),
        age: Number.isFinite(ageNum) ? ageNum : me.age,
      });
      router.back();
    } catch (e) {
      Alert.alert("Couldn't save", e instanceof Error ? e.message : String(e));
    } finally {
      setBusy(false);
    }
  };

  const handleAddPhoto = async () => {
    try {
      await pickAndUploadPhoto(me.id, myPhotos.length);
    } catch (e) {
      if (!/cancel/i.test(String(e))) {
        Alert.alert("Couldn't add photo", e instanceof Error ? e.message : String(e));
      }
    }
  };

  const handleRemovePhoto = async (uri: string) => {
    const photo = myPhotos.find((p) => p.public_url === uri);
    if (!photo) return;
    try {
      await deletePhoto(photo);
    } catch (e) {
      Alert.alert("Couldn't remove photo", e instanceof Error ? e.message : String(e));
    }
  };

  const handleMakeCover = async (uri: string) => {
    const cover = myPhotos.find((p) => p.public_url === uri);
    if (!cover) return;
    const rest = myPhotos.filter((p) => p.id !== cover.id);
    try {
      await reorderPhotosCloud([cover, ...rest]);
    } catch (e) {
      Alert.alert("Couldn't reorder", e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <ScreenContainer>
      <Header onSave={handleSave} busy={busy} />

      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1 }}
      >
        <ScrollView
          contentContainerStyle={{ padding: 20, paddingBottom: 80 }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          <PhotoGallery
            photos={myPhotos.map((p) => p.public_url)}
            onAdd={handleAddPhoto}
            onRemove={handleRemovePhoto}
            onMakeCover={handleMakeCover}
          />

          <View className="h-6" />

          <Field label="Name">
            <TextInput
              value={name}
              onChangeText={setName}
              maxLength={30}
              placeholder="Your name"
              placeholderTextColor={colors.textDim}
              style={inputStyle}
            />
          </Field>

          <View className="flex-row gap-3">
            <View className="flex-1">
              <Field label="Age">
                <TextInput
                  value={age}
                  onChangeText={(t) => setAge(t.replace(/[^0-9]/g, '').slice(0, 2))}
                  keyboardType="number-pad"
                  placeholder="--"
                  placeholderTextColor={colors.textDim}
                  style={inputStyle}
                />
              </Field>
            </View>
            <View className="flex-[2]">
              <Field label="City">
                <TextInput
                  value={city}
                  onChangeText={setCity}
                  maxLength={40}
                  placeholder="City"
                  placeholderTextColor={colors.textDim}
                  style={inputStyle}
                />
              </Field>
            </View>
          </View>

          <Field label="Bio">
            <TextInput
              value={bio}
              onChangeText={(t) => setBio(t.slice(0, 200))}
              multiline
              numberOfLines={4}
              placeholder="A line or two that makes the right person swipe right…"
              placeholderTextColor={colors.textDim}
              style={[inputStyle, { minHeight: 96, textAlignVertical: 'top' }]}
            />
            <Text className="text-textDim text-xs mt-1 self-end">{bio.length} / 200</Text>
          </Field>

          <InterestsPicker
            selected={me.interests}
            onToggle={(id) => toggleInterest(id).catch(() => {})}
          />

          <Pressable
            onPress={() => router.push('/profile/preview')}
            className="mt-8 flex-row items-center justify-center py-3 rounded-full border border-neon-500/50 bg-neon-500/10"
            style={{
              shadowColor: colors.neon500,
              shadowOpacity: 0.3,
              shadowRadius: 12,
              shadowOffset: { width: 0, height: 0 },
              elevation: 4,
            }}
          >
            <Eye color={colors.neon300} size={16} />
            <Text className="text-neon-200 font-bold text-sm ml-2 tracking-wide">
              Preview as others see me
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenContainer>
  );
}

const inputStyle = {
  backgroundColor: colors.night800,
  borderWidth: 1,
  borderColor: colors.night600,
  borderRadius: 14,
  paddingHorizontal: 14,
  paddingVertical: 12,
  color: '#fff',
  fontSize: 15,
} as const;

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View className="mb-4">
      <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase mb-2">
        {label}
      </Text>
      {children}
    </View>
  );
}

function Header({ onSave, busy }: { onSave: () => void; busy: boolean }) {
  return (
    <View className="flex-row items-center justify-between px-4 py-3 border-b border-night-700">
      <Pressable onPress={() => router.back()} hitSlop={8} className="w-10 h-10 items-center justify-center">
        <ChevronLeft color="#fff" size={26} />
      </Pressable>
      <Text className="text-white font-bold text-base">Edit profile</Text>
      <Pressable onPress={onSave} disabled={busy} hitSlop={8} className="w-10 h-10 items-center justify-center" style={{ opacity: busy ? 0.4 : 1 }}>
        <Check color={colors.neon300} size={22} strokeWidth={3} />
      </Pressable>
    </View>
  );
}
