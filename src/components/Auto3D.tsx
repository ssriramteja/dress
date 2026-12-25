import { useEffect, useRef } from 'react';
import { Platform } from 'react-native';
import { generateGlb } from '../model3d/generate';
import { saveModel } from '../model3d/storage';
import { useStore } from '../storage/store';

/** Background worker: makes 3D models for queued pieces, one at a time, while the app is open. */
export function Auto3D() {
  const { state, dispatch, status } = useStore();
  const running = useRef(false);

  // A piece left "working" by a closed tab goes back in the queue.
  useEffect(() => {
    if (status !== 'ready') return;
    state.garments.filter((g) => g.gen3d === 'working').forEach((g) => dispatch({ type: 'gen3d', id: g.id, status: 'queued' }));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status]);

  useEffect(() => {
    if (Platform.OS !== 'web' || status !== 'ready' || running.current) return;
    const next = state.garments.find((g) => g.gen3d === 'queued' && g.image.type === 'photo');
    if (!next || next.image.type !== 'photo') return;
    running.current = true;
    dispatch({ type: 'gen3d', id: next.id, status: 'working' });
    generateGlb(next.image.uri, () => {})
      .then(async (blob) => {
        await saveModel(next.id, blob);
        dispatch({ type: 'set3d', id: next.id, has3d: true });
      })
      .catch(() => dispatch({ type: 'gen3d', id: next.id, status: 'failed' }))
      .finally(() => {
        running.current = false;
      });
  }, [state.garments, status, dispatch]);

  return null;
}
