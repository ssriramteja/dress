import * as ImagePicker from 'expo-image-picker';
import React, { useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import { preparePhoto } from '../model3d/photo';
import { useStore } from '../storage/store';
import type { Category, Garment, Kind } from '../storage/types';
import { uid } from '../storage/util';
import { color, touch, type } from '../theme/tokens';

const CATS: Category[] = ['tops', 'bottoms', 'outerwear', 'shoes', 'caps', 'bags'];
const KIND: Record<Category, Kind> = { tops: 'tee', bottoms: 'trousers', outerwear: 'jacket', shoes: 'sneaker', caps: 'cap', bags: 'tote' };
const WORD: Record<Category, string> = { tops: 'top', bottoms: 'bottom', outerwear: 'jacket', shoes: 'shoes', caps: 'cap', bags: 'bag' };

/** One tap to add a piece: choose the photo(s), tap the type, done. The 3D model is made in the background. */
export function AddPiece() {
  const { dispatch } = useStore();
  const [uris, setUris] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<string | null>(null);

  const pick = async () => {
    setErr(null);
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, quality: 1 });
    if (!res.canceled) setUris(res.assets.map((a) => a.uri));
  };

  const add = async (category: Category) => {
    setBusy(true);
    try {
      const now = Date.now();
      const garments: Garment[] = [];
      for (const [i, u] of uris.entries()) {
        const p = Platform.OS === 'web' ? await preparePhoto(u) : { uri: u, hex: '#9A9B9C', colorName: 'unknown', family: 'neutral' as const };
        garments.push({
          id: uid('g'),
          name: `${p.colorName} ${WORD[category]}`,
          kind: KIND[category],
          category,
          colorName: p.colorName,
          hex: p.hex,
          family: p.family,
          pattern: 'solid',
          formality: 1,
          warmth: category === 'outerwear' ? 2 : 1,
          description: 'added from your photo. colour was read from the photo.',
          sourceOutfitIds: [],
          addedAt: now - i,
          image: { type: 'photo', uri: p.uri },
          gen3d: Platform.OS === 'web' ? 'queued' : undefined,
          demo: false,
        });
      }
      dispatch({ type: 'addGarments', garments });
      setUris([]);
    } catch {
      setErr('couldn’t read that photo. try another.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <View>
      <Pressable accessibilityRole="button" accessibilityLabel="add a piece" onPress={pick} style={styles.btn}>
        <Text style={[type.label, { color: color.ink }]}>+ add</Text>
      </Pressable>
      {uris.length ? (
        <View style={styles.panel}>
          <Text style={[type.label, { color: color.onBlack }]}>{uris.length} photo{uris.length > 1 ? 's' : ''} · what {uris.length > 1 ? 'are they' : 'is it'}?</Text>
          <View style={styles.row}>
            {CATS.map((c) => (
              <Pressable key={c} accessibilityRole="button" disabled={busy} onPress={() => add(c)} style={styles.chip}>
                <Text style={[type.small, { color: color.ink }]}>{c}</Text>
              </Pressable>
            ))}
          </View>
          <Pressable accessibilityRole="button" onPress={() => setUris([])}><Text style={[type.small, { color: color.onBlackMuted }]}>cancel</Text></Pressable>
        </View>
      ) : null}
      {err ? <Text style={[type.small, { color: color.red }]}>{err}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  btn: { minHeight: touch, justifyContent: 'center', paddingHorizontal: 8 },
  panel: { position: 'absolute', top: touch, right: 0, width: 280, zIndex: 20, backgroundColor: color.surfaceDark, borderRadius: 16, padding: 14, gap: 10 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { backgroundColor: color.paper, borderRadius: 14, paddingHorizontal: 12, paddingVertical: 8 },
});
