export const MAX_IMAGE_BYTES = 8 * 1024 * 1024;
export function imageType(bytes: Uint8Array): string | null {
  if (bytes.length < 12) return null;
  if ([137,80,78,71,13,10,26,10].every((n,i)=>bytes[i]===n)) return 'image/png';
  if (bytes[0]===255 && bytes[1]===216 && bytes[2]===255) return 'image/jpeg';
  const text = new TextDecoder('ascii');
  if (['GIF87a','GIF89a'].includes(text.decode(bytes.slice(0,6)))) return 'image/gif';
  if (text.decode(bytes.slice(0,4))==='RIFF' && text.decode(bytes.slice(8,12))==='WEBP') return 'image/webp';
  return null;
}
