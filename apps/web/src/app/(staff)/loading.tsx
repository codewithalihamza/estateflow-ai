export default function StaffLoading() {
  return (
    <div className="panel" aria-busy="true" aria-label="Loading page">
      <div className="skeleton" style={{ height: '6rem', marginBottom: '1rem' }} />
      <div className="skeleton" style={{ height: '12rem' }} />
    </div>
  );
}