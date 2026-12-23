import { db, fbStorage, FieldValue } from "./lib/firebase.js";
import { idbGetAllPending, idbDeletePending } from "./lib/idb.js";
import { normalizeAttachments, QUOTA_CAP_BYTES, SCHEMA_VERSION } from "./lib/storage.js";

export async function uploadAttachment(uid, att, blob) {
  const storagePath = `users/${uid}/attachments/${att.id}.jpg`;
  const ref = fbStorage.ref().child(storagePath);
  await ref.put(blob, { contentType: "image/jpeg" });
  const url = await ref.getDownloadURL();
  return { ...att, storagePath, url, uploaded: true };
}

export async function commitUploadedAttachment(uid, entryId, placeholder, uploaded) {
  const entryRef = db.collection(`users/${uid}/entries`).doc(entryId);
  await db.runTransaction(async (tx) => {
    const snap = await tx.get(entryRef);
    if (!snap.exists) return;
    const current = snap.data().attachments || [];
    const attachments = normalizeAttachments(
      current.map((a) => (a.id === placeholder.id ? uploaded : a))
    );
    tx.update(entryRef, { attachments, updatedAt: Date.now() });
  });
}

export async function healPendingUploads(uid, onHealed) {
  const pending = await idbGetAllPending();
  for (const rec of pending) {
    try {
      const uploaded = await uploadAttachment(uid, rec.att, rec.blob);
      await commitUploadedAttachment(uid, rec.entryId, rec.att, uploaded);
      await idbDeletePending(rec.id);
      onHealed?.(uploaded);
    } catch (err) {
      console.warn("healPendingUploads retry", rec.id, err);
    }
  }
}

export async function reconcileQuota(uid, entries) {
  let ledger = null;
  try {
    const snap = await db.collection("users").doc(uid).get();
    if (snap.exists) ledger = snap.data();
  } catch {
    // read denied or offline — fall through to recomputation
  }

  if (ledger && typeof ledger.used === "number" && typeof ledger.cap === "number") {
    return { used: ledger.used, cap: ledger.cap, source: "server" };
  }

  const used = (entries || [])
    .filter((e) => !e.deletedAt)
    .reduce(
      (sum, e) =>
        sum + (e.attachments || []).reduce((s, a) => s + (a.bytes || 0), 0),
      0
    );
  return { used, cap: QUOTA_CAP_BYTES, source: "recomputed" };
}

export async function saveEntry(uid, entry) {
  const now = Date.now();
  const ref = db.collection(`users/${uid}/entries`).doc();
  await ref.set({
    title: entry.title || "",
    body: entry.body || "",
    attachments: normalizeAttachments(entry.attachments),
    createdAt: FieldValue.serverTimestamp(),
    updatedAt: now,
    deletedAt: null,
    syncState: "synced",
    syncedAt: now,
    schemaVersion: SCHEMA_VERSION,
  });
  return ref.id;
}

export async function softDeleteEntry(uid, entryId) {
  const now = Date.now();
  await db.collection(`users/${uid}/entries`).doc(entryId).update({
    deletedAt: now,
    updatedAt: now,
    syncState: "synced",
    syncedAt: now,
  });
}

export async function deleteEntry(uid, entryId) {
  await db.collection(`users/${uid}/entries`).doc(entryId).delete();
}
