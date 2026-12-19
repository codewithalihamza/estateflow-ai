import type { Attachment } from '@estateflow/contracts';

export function AttachmentPreview({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) {
    return <p style={{ color: 'var(--muted)', margin: 0 }}>No attachments.</p>;
  }

  return (
    <div className="attachment-grid">
      {attachments.map((file) => (
        <div key={file.id}>
          {file.kind === 'image' ? (
            <img src={file.downloadUrl} alt="Inbound image attachment" />
          ) : file.kind === 'audio' ? (
            <audio controls src={file.downloadUrl} style={{ width: '100%' }}>
              <a href={file.downloadUrl}>Download audio</a>
            </audio>
          ) : (
            <a href={file.downloadUrl} download>
              Download document
            </a>
          )}
          <small style={{ color: 'var(--muted)' }}>
            {file.mimeType ?? 'unknown'} ·{' '}
            {file.sizeBytes != null ? `${Math.round(file.sizeBytes / 1024)} KB` : 'size n/a'}
          </small>
          {file.derivedText ? (
            <p style={{ fontSize: '0.9rem', marginTop: '0.35rem' }}>
              <strong>Transcript / OCR (untrusted):</strong> {file.derivedText}
            </p>
          ) : null}
          {file.ingestion?.unclearFields?.length ? (
            <p className="warning-box" style={{ marginTop: '0.35rem', fontSize: '0.85rem' }}>
              Unclear: {file.ingestion.unclearFields.join(', ')}
            </p>
          ) : null}
        </div>
      ))}
    </div>
  );
}