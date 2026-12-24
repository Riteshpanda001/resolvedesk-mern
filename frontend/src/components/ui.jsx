import { AlertCircle, Inbox, LoaderCircle, X } from 'lucide-react';

export function Button({ children, variant = 'primary', icon: Icon, className = '', ...props }) {
  return (
    <button className={`btn btn-${variant} ${className}`.trim()} {...props}>
      {Icon && <Icon size={15} aria-hidden="true" />}
      {children}
    </button>
  );
}

export function PageHeader({ title, subtitle, action }) {
  return (
    <header className="page-heading">
      <div>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {action}
    </header>
  );
}

export function Card({ title, action, children, className = '', bodyClassName = '', style }) {
  return (
    <section className={`card ${className}`.trim()} style={style}>
      {title && (
        <div className="card-header">
          <h2 className="card-title">{title}</h2>
          {action}
        </div>
      )}
      <div className={`card-body ${bodyClassName}`.trim()}>{children}</div>
    </section>
  );
}

export function LoadingState({ label = 'Loading', rows = 3 }) {
  return (
    <div className="card card-body" role="status" aria-label={label}>
      <LoaderCircle size={18} className="animate-spin" aria-hidden="true" />
      <span className="sr-only">{label}…</span>
      <div style={{ display: 'grid', gap: 12, marginTop: 14 }}>
        {Array.from({ length: rows }, (_, index) => (
          <div key={index} className="skeleton" style={{ height: index === 0 ? 18 : 13, width: `${92 - index * 8}%` }} />
        ))}
      </div>
    </div>
  );
}

export function EmptyState({ title = 'Nothing here yet', description, action, icon: Icon = Inbox }) {
  return (
    <div className="empty-state">
      <Icon size={25} color="#94a3b8" aria-hidden="true" />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {action}
    </div>
  );
}

export function ErrorState({ title = 'We could not load this data', description, onRetry }) {
  return (
    <div className="error-state" role="alert">
      <AlertCircle size={24} color="#dc2626" aria-hidden="true" />
      <h3>{title}</h3>
      {description && <p>{description}</p>}
      {onRetry && <Button variant="secondary" onClick={onRetry}>Try again</Button>}
    </div>
  );
}

export function StatCard({ label, value, note, icon: Icon, tone = 'blue' }) {
  const tones = {
    blue: { background: '#eff6ff', color: '#2563eb' },
    purple: { background: '#f5f3ff', color: '#7c3aed' },
    orange: { background: '#fff7ed', color: '#d97706' },
    green: { background: '#f0fdf4', color: '#16a34a' },
    slate: { background: '#f1f5f9', color: '#475569' },
  };
  return (
    <div className="card stat-card">
      <div>
        <div className="stat-label">{label}</div>
        <div className="stat-value">{value ?? 0}</div>
        {note && <div className="stat-note">{note}</div>}
      </div>
      {Icon && <div className="stat-icon" style={tones[tone]}><Icon size={17} aria-hidden="true" /></div>}
    </div>
  );
}

export function Modal({ title, children, onClose, className = '' }) {
  function handleKeyDown(event) {
    if (event.key === 'Escape') onClose?.();
  }
  return (
    <div
      className="modal-backdrop"
      onKeyDown={handleKeyDown}
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose?.();
      }}
    >
      <section className={`modal ${className}`.trim()} role="dialog" aria-modal="true" aria-label={title}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button className="icon-btn" type="button" aria-label="Close dialog" onClick={onClose}>
            <X size={17} />
          </button>
        </div>
        <div className="modal-content">{children}</div>
      </section>
    </div>
  );
}

export function Pagination({ page, totalPages, onPageChange }) {
  const pages = Math.max(1, totalPages || 1);
  return (
    <div className="pagination">
      <span>Page {page} of {pages}</span>
      <div className="pagination-controls">
        <Button variant="secondary" disabled={page <= 1} onClick={() => onPageChange(page - 1)}>Previous</Button>
        <Button variant="secondary" disabled={page >= pages} onClick={() => onPageChange(page + 1)}>Next</Button>
      </div>
    </div>
  );
}
