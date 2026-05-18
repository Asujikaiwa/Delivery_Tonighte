import React from 'react';
import { View, Text, Pressable, Image, Alert } from 'react-native';
import { Plus, X, Star } from 'lucide-react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { colors, gradients } from '@/constants/theme';

interface PhotoGalleryProps {
  photos: string[];
  onAdd: () => void;
  onRemove: (uri: string) => void;
  onMakeCover?: (uri: string) => void;
  max?: number;
}

/**
 * 2-column photo grid with add/remove + "make cover" actions. The first
 * photo gets a star badge — it's the one shown in the swipe deck. We don't
 * implement drag-reorder here yet (needs react-native-draggable-grid which
 * is heavier than the value it adds at this stage). "Make cover" gives the
 * same outcome via tap.
 */
export function PhotoGallery({
  photos,
  onAdd,
  onRemove,
  onMakeCover,
  max = 6,
}: PhotoGalleryProps) {
  const slots: (string | null)[] = Array.from({ length: max }, (_, i) => photos[i] ?? null);

  return (
    <View>
      <View className="flex-row items-center justify-between mb-3">
        <Text className="text-neon-300 text-xs font-bold tracking-widest uppercase">
          Photos
        </Text>
        <Text className="text-textDim text-xs">
          {photos.length} / {max}
        </Text>
      </View>

      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
        {slots.map((uri, idx) => (
          <View key={idx} style={{ width: '31%', aspectRatio: 0.75 }}>
            {uri ? (
              <FilledSlot
                uri={uri}
                isCover={idx === 0}
                onRemove={() => confirmRemove(uri, onRemove)}
                onMakeCover={onMakeCover ? () => onMakeCover(uri) : undefined}
              />
            ) : (
              <EmptySlot onAdd={onAdd} />
            )}
          </View>
        ))}
      </View>

      <Text className="text-textMuted text-xs mt-3 leading-4">
        Your first photo is your cover. Tap any other photo to make it the cover.
      </Text>
    </View>
  );
}

function confirmRemove(uri: string, onRemove: (uri: string) => void) {
  Alert.alert('Remove photo?', 'You can add it again later.', [
    { text: 'Cancel', style: 'cancel' },
    { text: 'Remove', style: 'destructive', onPress: () => onRemove(uri) },
  ]);
}

function FilledSlot({
  uri,
  isCover,
  onRemove,
  onMakeCover,
}: {
  uri: string;
  isCover: boolean;
  onRemove: () => void;
  onMakeCover?: () => void;
}) {
  return (
    <Pressable
      onPress={!isCover && onMakeCover ? onMakeCover : undefined}
      style={{ flex: 1, borderRadius: 14, overflow: 'hidden' }}
    >
      <Image source={{ uri }} style={{ flex: 1 }} />

      {isCover && (
        <LinearGradient
          colors={gradients.brand}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={{
            position: 'absolute',
            top: 6,
            left: 6,
            paddingHorizontal: 6,
            paddingVertical: 3,
            borderRadius: 999,
            flexDirection: 'row',
            alignItems: 'center',
          }}
        >
          <Star color="#fff" size={10} fill="#fff" />
          <Text className="text-white text-[10px] font-bold ml-1">COVER</Text>
        </LinearGradient>
      )}

      <Pressable
        onPress={onRemove}
        hitSlop={8}
        style={{
          position: 'absolute',
          top: 6,
          right: 6,
          width: 22,
          height: 22,
          borderRadius: 11,
          backgroundColor: 'rgba(7,7,11,0.75)',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <X color="#fff" size={12} strokeWidth={3} />
      </Pressable>
    </Pressable>
  );
}

function EmptySlot({ onAdd }: { onAdd: () => void }) {
  return (
    <Pressable
      onPress={onAdd}
      style={({ pressed }) => ({
        flex: 1,
        borderRadius: 14,
        borderWidth: 1.5,
        borderColor: colors.neon500 + '60',
        borderStyle: 'dashed',
        backgroundColor: colors.night800,
        alignItems: 'center',
        justifyContent: 'center',
        opacity: pressed ? 0.6 : 1,
      })}
    >
      <Plus color={colors.neon300} size={20} />
    </Pressable>
  );
}
