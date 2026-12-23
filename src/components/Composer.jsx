import { useRef, useState } from "react";
import AttachmentStripList from "./AttachmentStripList.jsx";
import {
  MAX_ATTACHMENTS,
  MAX_IMAGE_BYTES,
  QUOTA_HARD_BLOCK,
  compressImage,
  makeAttachmentId,
} from "../lib/storage.js";
import { idbPutPending } from "../lib/idb.js";

export default function Composer({
  uid,
  quotaLedger,
  setQuotaLedger,
  onCommit,
}) {
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [atts, setAtts] = useState([]);
  const [blobUrls, setBlobUrls] = useState({});
  const [attMessage, setAttMessage] = useState("");
  const fileInput = useRef(null);
  const attBlobsRef = useRef({});

  const trackedUrls = useRef(new Map());
  const trackUrl = (id, blob) => {
    const url = URL.createObjectURL(blob);
    trackedUrls.current.set(id, url);
    return url;
  };

  async function handlePickAttachment(file) {
    if (!file) return;
    setAttMessage("");

    if (atts.length >= MAX_ATTACHMENTS) {
      setAttMessage(`Cap reached — ${MAX_ATTACHMENTS} images per entry.`);
      return;
    }

    let blob = file;
    if (file.type.startsWith("image/") && file.size > MAX_IMAGE_BYTES) {
      const compressed = await compressImage(file, MAX_IMAGE_BYTES);
      if (!compressed) {
        setAttMessage("Could not process that image.");
        return;
      }
      blob = compressed;
      if (blob.size > MAX_IMAGE_BYTES) {
        setAttMessage("Image too large even after compression — try a smaller photo.");
        return;
      }
    } else if (file.size > MAX_IMAGE_BYTES) {
      setAttMessage("Image too large.");
      return;
    }

    if (quotaLedger.cap > 0 && quotaLedger.used + blob.size > quotaLedger.cap * QUOTA_HARD_BLOCK) {
      setAttMessage("Storage quota nearly full.");
      return;
    }

    const id = makeAttachmentId();
    const url = trackUrl(id, blob);

    attBlobsRef.current[id] = blob;
    setAtts((prev) => [...prev, { id, bytes: blob.size, uploaded: false }]);
    setBlobUrls((prev) => ({ ...prev, [id]: url }));
  }

  async function handleCommit() {
    if (!title.trim() && !body.trim() && atts.length === 0) return;

    const placeholders = atts.map((a) => ({
      id: a.id,
      url: "",
      storagePath: "",
      bytes: a.bytes,
      width: 0,
      height: 0,
      uploaded: false,
    }));

    const blobsSnapshot = { ...attBlobsRef.current };
    const urlsSnapshot = { ...blobUrls };

    const entryId = await onCommit(
      { title: title.trim(), body: body.trim() },
      placeholders,
      urlsSnapshot,
      blobsSnapshot
    );

    for (const att of placeholders) {
      const blob = blobsSnapshot[att.id];
      if (blob) await idbPutPending({ id: att.id, entryId, att, blob });
    }

    for (const att of placeholders) {
      const blob = blobsSnapshot[att.id];
      if (!blob) continue;
      uploadInBackground(uid, entryId, att, blob);
    }

    setBlobUrls({});
    setAtts([]);
    attBlobsRef.current = {};
    setTitle("");
    setBody("");
  }

  async function uploadInBackground(uid, entryId, att, blob) {
    try {
      const { uploadAttachment, commitUploadedAttachment } = await import("../cloudSync.js");
      const uploaded = await uploadAttachment(uid, att, blob);
      await commitUploadedAttachment(uid, entryId, att, uploaded);
    } catch (err) {
      console.warn("upload deferred (heal will retry)", att.id, err);
    }
  }

  return (
    <div className="panel">
      <input
        type="text"
        placeholder="Title"
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />
      <div style={{ height: 8 }} />
      <textarea
        rows={4}
        placeholder="Write something..."
        value={body}
        onChange={(e) => setBody(e.target.value)}
      />
      <AttachmentStripList atts={atts} blobUrls={blobUrls} />
      <div className="row">
        <button className="ghost" onClick={() => fileInput.current?.click()}>
          Attach JPEG
        </button>
        <input
          ref={fileInput}
          type="file"
          accept="image/jpeg"
          style={{ display: "none" }}
          onChange={(e) => {
            handlePickAttachment(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <button onClick={handleCommit}>Save entry</button>
      </div>
      {attMessage && <div className="att-message">{attMessage}</div>}
      <div className="dim" style={{ marginTop: 6 }}>
        Quota: {(quotaLedger.used / 1048576).toFixed(1)} /{" "}
        {(quotaLedger.cap / 1048576).toFixed(0)} MB
      </div>
    </div>
  );
}
