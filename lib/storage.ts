/**
 * Photo upload pipeline — picker → Supabase Storage → photos table.
 *
 * The user picks an image with expo-image-picker, we read its bytes,
 * upload to the `profile-photos` bucket under `<userId>/<uuid>.jpg`, then
 * insert a row in `public.photos` with the public URL. The store is
 * refreshed at the end so the gallery re-renders.
 *
 * RLS constraints (from schema.sql):
 *   • Bucket policy enforces uploads land only in the user's own folder.
 *   • photos.insert policy enforces user_id = auth.uid().
 */

import * as ImagePicker from 'expo-image-picker';
import * as FileSystem from 'expo-file-system';
import * as Crypto from 'expo-crypto';
import { decode as decodeBase64 } from 'base64-arraybuffer';
import { supabase } from './supabase';
import { useAppStore } from '@/store/useAppStore';
import type { PhotoRow } from './database.types';

const BUCKET = 'profile-photos';

/**
 * Open the system image picker, upload the chosen image to Supabase
 * Storage, and insert the corresponding `photos` row. Returns the new
 * PhotoRow, or `null` if the user cancelled.
 */
export async function pickAndUploadPhoto(
  userId: string,
  currentCount: number,
): Promise<PhotoRow | null> {
  // 1. Ask permission (no-op if already granted)
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted) throw new Error('Photo library permission denied.');

  // 2. Show picker
  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ImagePicker.MediaTypeOptions.Images,
    allowsEditing: true,
    aspect: [3, 4],
    quality: 0.8,
  });
  if (result.canceled || !result.assets?.[0]) return null;

  const asset = result.assets[0];

  // 3. Read file as base64 → ArrayBuffer (RN doesn't support File directly)
  const base64 = await FileSystem.readAsStringAsync(asset.uri, {
    encoding: FileSystem.EncodingType.Base64,
  });
  const bytes = decodeBase64(base64);

  // 4. Upload
  const ext = (asset.uri.split('.').pop() ?? 'jpg').toLowerCase();
  const fileName = `${Crypto.randomUUID()}.${ext}`;
  const storagePath = `${userId}/${fileName}`;

  const { error: upErr } = await supabase.storage.from(BUCKET).upload(storagePath, bytes, {
    contentType: asset.mimeType ?? `image/${ext}`,
    upsert: false,
  });
  if (upErr) throw upErr;

  const { data: pub } = supabase.storage.from(BUCKET).getPublicUrl(storagePath);

  // 5. Insert DB row (ordering = end of list)
  const { data: row, error: dbErr } = await supabase
    .from('photos')
    .insert({
      user_id: userId,
      storage_path: storagePath,
      public_url: pub.publicUrl,
      ordering: currentCount,
    })
    .select()
    .single();
  if (dbErr) throw dbErr;

  // 6. Refresh store cache
  await refreshMyPhotos(userId);
  return row;
}

/** Delete a photo from both Storage and DB. */
export async function deletePhoto(photo: PhotoRow): Promise<void> {
  // DB delete will cascade nothing here — Storage object stays unless we
  // delete it explicitly. Order: Storage first (best-effort), then DB.
  await supabase.storage.from(BUCKET).remove([photo.storage_path]);
  const { error } = await supabase.from('photos').delete().eq('id', photo.id);
  if (error) throw error;
  await refreshMyPhotos(photo.user_id);
}

/**
 * Rewrite the ordering of all my photos. Pass the full ordered array;
 * we update each row's `ordering` to its index.
 */
export async function reorderPhotos(photos: PhotoRow[]): Promise<void> {
  if (photos.length === 0) return;
  const updates = photos.map((p, idx) =>
    supabase.from('photos').update({ ordering: idx }).eq('id', p.id),
  );
  const results = await Promise.all(updates);
  const firstErr = results.find((r) => r.error)?.error;
  if (firstErr) throw firstErr;
  await refreshMyPhotos(photos[0].user_id);
}

async function refreshMyPhotos(userId: string) {
  const { data } = await supabase
    .from('photos')
    .select('*')
    .eq('user_id', userId)
    .order('ordering', { ascending: true });
  useAppStore.setState({ myPhotos: data ?? [] });
}
