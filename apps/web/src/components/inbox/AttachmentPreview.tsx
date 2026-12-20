import type { Attachment } from '@estateflow/contracts';

export function AttachmentPreview({ attachments }: { attachments: Attachment[] }) {
  if (attachments.length === 0) {
    return (
      <p className="attachment-empty">
        No files — this message is text-only.
      </p>
    );
  }

  return (
    <div className="attachment-grid">
      {attachments.map((file) => (
        <article key={file.id} className="attachment-card">
          {file.kind === 'image' ? (
            <img src={file.downloadUrl} alt="Inbound image attachment" />
          ) : file.kind === 'audio' ? (
            <audio controls src={file.downloadUrl} style={{ width: '100%' }}>
              <a href={file.downloadUrl}>Download audio</a>
            </audio>
          ) : (
            <a href={file.downloadUrl} download className="btn btn-secondary" style={{ display: 'inline-flex' }}>
              Download document
            </a>
          )}
          <span className="attachment-meta">
            {file.mimeType ?? 'unknown'} ·{' '}
            {file.sizeBytes != null ? `${Math.round(file.sizeBytes / 1024)} KB` : 'size n/a'}
          </span>
          {file.derivedText ? (
            <p style={{ fontSize: '0.875rem', marginTop: '0.65rem', lineHeight: 1.45 }}>
              <strong style={{ color: 'var(--text-secondary)' }}>Transcript / OCR (untrusted):</strong>{' '}
              {file.derivedText}
            </p>
          ) : null}
          {file.ingestion?.unclearFields?.length ? (
            <p className="warning-box" style={{ marginTop: '0.5rem', fontSize: '0.85rem', marginBottom: 0 }}>
              Unclear: {file.ingestion.unclearFields.join(', ')}
            </p>
          ) : null}
        </article>
      ))}
    </div>
  );
}