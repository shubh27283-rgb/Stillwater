export default function AttachmentStrip({ att, blobUrls }) {
  const src = att.uploaded ? att.url : blobUrls[att.id];

  if (!src) {
    return <span className="att-missing">Attachment unavailable</span>;
  }

  const isImage = att.uploaded || Boolean(src);
  if (!isImage) {
    return <span className="att-id">{att.id}</span>;
  }

  return (
    <a href={src} target="_blank" rel="noopener noreferrer">
      <img src={src} alt="attachment" loading="lazy" />
    </a>
  );
}
