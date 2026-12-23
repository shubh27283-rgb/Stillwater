export const SCHEMA_VERSION = 2;
export const MAX_ATTACHMENTS = 3;
export const QUOTA_CAP_BYTES = 524288000; // 500 MB

// Must match firestore.rules and storage.rules cap EXACTLY (2,000,000 bytes).
export const MAX_IMAGE_BYTES = 2_000_000;
export const MIN_COMPRESS_QUALITY = 0.5;
export const QUOTA_HARD_BLOCK = 0.95;

export function normalizeAttachments(atts) {
  return (atts || []).map((a) => ({
    id: String(a.id || ""),
    url: a.url || "",
    storagePath: a.storagePath || "",
    bytes: Number(a.bytes) || 0,
    width: a.width ?? 0,
    height: a.height ?? 0,
    uploaded: Boolean(a.uploaded),
  }));
}

export async function compressImage(file, maxBytes = MAX_IMAGE_BYTES) {
  let quality = 0.9;
  const bitmap = await createImageBitmap(file);
  try {
    for (;;) {
      const ratio = Math.min(1, Math.sqrt(maxBytes / Math.max(file.size, 1)) * 1.5);
      const maxEdge = 1600;
      const edgeScale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
      const scale = Math.min(ratio, edgeScale);

      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      canvas.getContext("2d").drawImage(bitmap, 0, 0, canvas.width, canvas.height);

      const blob = await new Promise((resolve) =>
        canvas.toBlob(resolve, "image/jpeg", quality)
      );
      canvas.width = 0;

      if (!blob || blob.size <= maxBytes || quality <= MIN_COMPRESS_QUALITY) {
        return blob;
      }
      quality = Math.max(MIN_COMPRESS_QUALITY, quality - 0.2);
    }
  } finally {
    bitmap.close?.();
  }
}

export function makeAttachmentId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) {
    return crypto.randomUUID().replace(/[^A-Za-z0-9_-]/g, "").slice(0, 32);
  }
  return `att_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
