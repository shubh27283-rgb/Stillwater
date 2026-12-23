import AttachmentStrip from "./AttachmentStrip.jsx";

export default function AttachmentStripList({ atts, blobUrls }) {
  if (!atts || atts.length === 0) return null;
  return (
    <div className="att-strip">
      {atts.map((att) => (
        <AttachmentStrip key={att.id} att={att} blobUrls={blobUrls} />
      ))}
    </div>
  );
}
