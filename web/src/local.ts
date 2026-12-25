// Simple image conversions happen in the browser: instant, and the picture never leaves the device.
const MIME: Record<string, string> = { jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp' };
export const canConvertHere = (from: string, to: string) => ['jpg', 'png', 'bmp'].includes(from) && to in MIME;

export async function convertHere(file: File, to: string): Promise<Blob> {
  const img = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = img.width; canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('no canvas');
  if (to === 'jpg') { ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, img.width, img.height); }
  ctx.drawImage(img, 0, 0); img.close();
  const blob = await new Promise<Blob | null>(r => canvas.toBlob(r, MIME[to], 0.92));
  // Very large pictures or an old browser: let the server do it instead
  if (!blob || blob.type !== MIME[to]) throw new Error('unsupported');
  return blob;
}
