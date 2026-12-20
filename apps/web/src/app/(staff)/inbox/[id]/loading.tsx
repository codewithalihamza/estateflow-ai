export default function MessageDetailLoading() {
  return (
    <div className="detail-page">
      <div className="skeleton" style={{ height: '5rem', marginBottom: '1.25rem' }} />
      <div className="detail-grid">
        <div className="skeleton" style={{ height: '18rem' }} />
        <div className="skeleton" style={{ height: '22rem' }} />
      </div>
    </div>
  );
}