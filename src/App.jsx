import { useState, useEffect, useCallback, useRef } from "react";
import Composer from "./components/Composer.jsx";
import AttachmentStripList from "./components/AttachmentStripList.jsx";
import { auth, db, fbStorage } from "./lib/firebase.js";
import {
  saveEntry,
  softDeleteEntry,
  healPendingUploads,
  reconcileQuota,
} from "./cloudSync.js";
import { idbDeletePending } from "./lib/idb.js";
import { QUOTA_CAP_BYTES } from "./lib/storage.js";

export default function App() {
  const [user, setUser] = useState(null);
  const [entries, setEntries] = useState([]);
  const [blobUrls, setBlobUrls] = useState({});
  const [quotaLedger, setQuotaLedger] = useState({ used: 0, cap: QUOTA_CAP_BYTES });

  const trackedUrls = useRef(new Map());
  const trackUrl = useCallback((id, blob) => {
    const url = URL.createObjectURL(blob);
    trackedUrls.current.set(id, url);
    return url;
  }, []);

  useEffect(() => {
    const map = trackedUrls.current;
    return () => {
      for (const url of map.values()) URL.revokeObjectURL(url);
      map.clear();
    };
  }, []);

  useEffect(() => auth.onAuthStateChanged(setUser), []);

  useEffect(() => {
    if (!user) {
      setEntries([]);
      return;
    }
    const unsub = db
      .collection(`users/${user.uid}/entries`)
      .orderBy("createdAt", "desc")
      .onSnapshot(async (snap) => {
        const rows = snap.docs
          .map((d) => ({ id: d.id, ...d.data() }))
          .filter((r) => !r.deletedAt);
        setEntries(rows);
        setQuotaLedger(await reconcileQuota(user.uid, rows));
      });
    return unsub;
  }, [user]);

  useEffect(() => {
    if (user) healPendingUploads(user.uid);
  }, [user]);

  async function handleCommit(draft, placeholders, composerUrls, attBlobs) {
    const entryId = await saveEntry(user.uid, { ...draft, attachments: placeholders });

    const newUrls = {};
    for (const att of placeholders) {
      const reused = composerUrls[att.id];
      if (reused) {
        newUrls[att.id] = reused;
        trackedUrls.current.set(att.id, reused);
      } else {
        const blob = attBlobs[att.id];
        if (!blob) continue;
        newUrls[att.id] = trackUrl(att.id, blob);
      }
    }

    setBlobUrls((prev) => ({ ...prev, ...newUrls }));
    return entryId;
  }

  async function handleDeleteEntry(entry) {
    for (const att of entry.attachments || []) {
      const url = trackedUrls.current.get(att.id);
      if (url) {
        URL.revokeObjectURL(url);
        trackedUrls.current.delete(att.id);
      }
      if (att.storagePath) {
        fbStorage.ref().child(att.storagePath).delete().catch(() => {});
      }
      await idbDeletePending(att.id);
    }
    setBlobUrls((prev) => {
      const next = { ...prev };
      for (const att of entry.attachments || []) delete next[att.id];
      return next;
    });
    await softDeleteEntry(user.uid, entry.id);
  }

  if (!user) {
    return (
      <div className="app">
        <div className="panel">
          <h2>Stillwater</h2>
          <p className="dim">Sign in to sync your entries.</p>
          <div className="row">
            <button onClick={() => auth.signInAnonymously().catch(console.error)}>
              Sign in anonymously
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="app">
      <Composer
        uid={user.uid}
        quotaLedger={quotaLedger}
        setQuotaLedger={setQuotaLedger}
        onCommit={handleCommit}
      />

      <div className="panel">
        {entries.length === 0 && <p className="dim">No entries yet.</p>}
        {entries.map((entry) => (
          <div key={entry.id} className="entry">
            <h3>{entry.title || "(untitled)"}</h3>
            {entry.body && <p>{entry.body}</p>}
            <AttachmentStripList atts={entry.attachments || []} blobUrls={blobUrls} />
            <div className="row">
              <button className="ghost" onClick={() => handleDeleteEntry(entry)}>
                Delete
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
