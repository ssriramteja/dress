/**
 * Photo -> 3D model, using the open-source TRELLIS.2 model (Microsoft, MIT licence)
 * through its public Hugging Face Space. The photo is sent to that Space.
 * The Space is shared and free: expect a queue, and a daily GPU quota per visitor.
 * To use your own copy, duplicate the Space and change SPACE.
 */
import { Client, handle_file } from '@gradio/client';

export const SPACE = 'microsoft/TRELLIS.2';

/** Shrinks big phone photos before upload: faster, and the model doesn't need more than 1024px. */
async function shrink(uri: string, max = 1024): Promise<Blob> {
  const original = await (await fetch(uri)).blob();
  try {
    const bmp = await createImageBitmap(original);
    const k = Math.min(1, max / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.round(bmp.width * k);
    c.height = Math.round(bmp.height * k);
    c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
    return await new Promise<Blob>((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('resize failed'))), 'image/png'));
  } catch {
    return original;
  }
}

export async function generateGlb(photoUri: string, onStatus: (s: string) => void): Promise<Blob> {
  onStatus('preparing the photo…');
  const photo = await shrink(photoUri);
  onStatus('connecting to the 3D model…');
  const client = await Client.connect(SPACE);

  onStatus('cutting the garment out…');
  const pre = await client.predict('/preprocess_image', { input: handle_file(photo) });

  onStatus('building 3D, this takes a minute or two…');
  const job = client.submit('/generate_glb', {
    image: (pre.data as unknown[])[0],
    seed: 0,
    resolution: '1024',
    decimation_target: 100000,
    texture_size: 2048,
  });
  let last: unknown;
  for await (const msg of job as AsyncIterable<{ type: string; data?: unknown; position?: number; stage?: string }>) {
    if (msg.type === 'status' && typeof msg.position === 'number') onStatus(`in the queue, place ${msg.position + 1}…`);
    if (msg.type === 'data') last = msg.data;
  }
  const file = (last as Array<{ url?: string; path?: string }> | undefined)?.[0];
  if (!file?.url) throw new Error('the model returned no 3D file.');
  const res = await fetch(file.url);
  if (!res.ok) throw new Error('couldn’t download the 3D file.');
  return res.blob();
}
