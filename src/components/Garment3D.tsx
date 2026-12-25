import React, { useEffect, useRef, useState } from 'react';
import { Platform, Text, View } from 'react-native';
import { loadModel } from '../model3d/storage';
import { color, type } from '../theme/tokens';

const VIEWER_SRC = 'https://ajax.googleapis.com/ajax/libs/model-viewer/4.0.0/model-viewer.min.js';

/** Interactive 3D view (drag to rotate, pinch to zoom). Web only; uses Google's open-source <model-viewer>. */
export function Garment3D({ garmentId, size }: { garmentId: string; size: number }) {
  const [url, setUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const made = useRef<string | null>(null);

  useEffect(() => {
    if (Platform.OS !== 'web') return;
    if (!document.querySelector('script[data-model-viewer]')) {
      const s = document.createElement('script');
      s.type = 'module';
      s.src = VIEWER_SRC;
      s.dataset.modelViewer = '1';
      document.head.appendChild(s);
    }
    let alive = true;
    loadModel(garmentId)
      .then((b) => {
        if (!alive) return;
        if (!b) return setFailed(true);
        made.current = URL.createObjectURL(b);
        setUrl(made.current);
      })
      .catch(() => alive && setFailed(true));
    return () => {
      alive = false;
      if (made.current) URL.revokeObjectURL(made.current);
    };
  }, [garmentId]);

  if (Platform.OS !== 'web' || failed || !url) {
    return (
      <View style={{ width: size, height: size, alignItems: 'center', justifyContent: 'center', padding: 24 }}>
        <Text style={[type.small, { color: color.muted, textAlign: 'center' }]}>
          {failed ? 'the 3D file isn’t on this device. make or upload it again.' : Platform.OS !== 'web' ? '3D view works in the web version.' : 'loading 3D…'}
        </Text>
      </View>
    );
  }
  return React.createElement('model-viewer', {
    src: url,
    'camera-controls': true,
    'auto-rotate': true,
    'shadow-intensity': '1',
    'interaction-prompt': 'none',
    alt: '3D view of the garment',
    style: { width: size, height: size, background: 'transparent' },
  });
}
