// Frontend-only helpers for choosing a food photo. The server accepts JPEG/PNG/WebP up to 8 MB;
// those limits are mirrored here so people get clear feedback before an upload starts.
export const SCAN_ACCEPTED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
export const SCAN_MAX_BYTES = 8 * 1024 * 1024;
const TARGET_BYTES = Math.floor(7.5 * 1024 * 1024); // headroom under the server limit

export function validateScanFile(file) {
  if (!file) return 'Choose a photo first.';
  if (!SCAN_ACCEPTED_TYPES.includes(file.type)) return 'This file type is not supported. Choose a JPG, PNG or WebP photo.';
  if (file.size <= 0) return 'This image appears to be empty. Choose another photo.';
  return '';
}

function canvasToBlob(canvas, type, quality) {
  return new Promise((resolve) => canvas.toBlob(resolve, type, quality));
}

/**
 * Returns { file, notice, error }.
 * Photos within the server limit are passed through untouched (no re-encoding, no cropping).
 * Larger photos are scaled down proportionally (never cropped or stretched) and re-encoded at high quality.
 */
export async function prepareScanFile(file) {
  const invalid = validateScanFile(file);
  if (invalid) return { error: invalid };
  if (file.size <= SCAN_MAX_BYTES) return { file };
  if (typeof createImageBitmap !== 'function' || typeof document === 'undefined') {
    return { error: 'This photo is larger than 8 MB and this browser cannot shrink it. Choose a smaller photo.' };
  }
  let bitmap;
  try { bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' }); }
  catch { return { error: 'This photo could not be read. Choose another JPG, PNG or WebP photo.' }; }
  try {
    const longest = Math.max(bitmap.width, bitmap.height);
    for (const maxEdge of [Math.min(longest, 4096), 3200, 2560, 2048]) {
      const scale = Math.min(1, maxEdge / longest);
      const width = Math.max(1, Math.round(bitmap.width * scale));
      const height = Math.max(1, Math.round(bitmap.height * scale));
      const canvas = document.createElement('canvas');
      canvas.width = width; canvas.height = height;
      const context = canvas.getContext('2d');
      if (!context) break;
      context.drawImage(bitmap, 0, 0, width, height);
      for (const quality of [0.92, 0.88, 0.84]) {
        const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
        if (blob && blob.size <= TARGET_BYTES) {
          const name = (file.name || 'meal').replace(/\.[^.]+$/, '') + '.jpg';
          return { file: new File([blob], name, { type: 'image/jpeg', lastModified: Date.now() }), notice: `Your ${(file.size / 1048576).toFixed(1)} MB photo was resized proportionally to ${width}×${height}px so it can be uploaded. Nothing was cropped.` };
        }
      }
    }
  } finally { bitmap.close?.(); }
  return { error: 'This photo is too large to upload even after resizing. Choose a smaller photo.' };
}
