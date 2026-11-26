import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { AdminIcon } from './AdminIcon';

export function IconButton({ icon, label, onClick, disabled = false, className = '' }) {
  return (
    <button
      type="button"
      className={`icon-btn ${className}`.trim()}
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
    >
      <AdminIcon name={icon} size={16} />
    </button>
  );
}

export function PageHeader({ crumbs = [], title, lede, actions }) {
  return (
    <header className="page-head">
      {crumbs.length ? (
        <nav className="crumbs" aria-label="Breadcrumb">
          {crumbs.map((crumb, index) => (
            <span key={crumb.label}>
              {index > 0 ? <span className="crumbs-sep">/</span> : null}
              {crumb.to ? <Link to={crumb.to}>{crumb.label}</Link> : <span>{crumb.label}</span>}
            </span>
          ))}
        </nav>
      ) : null}
      <div className="page-head-row">
        <div>
          <h1>{title}</h1>
          {lede ? <p className="lede">{lede}</p> : null}
        </div>
        {actions ? <div className="page-actions">{actions}</div> : null}
      </div>
    </header>
  );
}

const PILL_TONES = {
  Paid: 'good',
  Done: 'good',
  Confirmed: 'good',
  Active: 'good',
  Shared: 'good',
  Released: 'good',
  Verified: 'good',
  Available: 'good',
  Delivered: 'good',
  Completed: 'good',
  Granted: 'good',
  'Ready for Release': 'good',
  Overdue: 'bad',
  Blocked: 'bad',
  Rejected: 'bad',
  Declined: 'bad',
  Inactive: 'muted',
  Cancelled: 'muted',
  Replaced: 'muted',
  Draft: 'muted',
  'Not Shared': 'warn',
  'Not Requested': 'muted',
  'Sent to Customer': 'info',
  'Partially Paid': 'warn',
  'In Progress': 'info',
  Open: 'info',
  New: 'info',
  'Under Review': 'warn',
  Qualified: 'info',
  Uploaded: 'good',
  Pending: 'warn',
  'Awaiting Deposit': 'warn',
  'Lost / Not Proceeding': 'muted',
  'From Tasks': 'info',
};

export function StatusPill({ value }) {
  const tone = PILL_TONES[value] || (String(value).startsWith('On Hold') ? 'bad' : 'neutral');
  return <span className={`pill pill-${tone}`}>{value || '—'}</span>;
}

export function KpiCard({ label, value, hint, tone }) {
  return (
    <article className={`kpi ${tone || ''}`}>
      <p className="kpi-value">{value}</p>
      <h3>{label}</h3>
      {hint ? <p className="kpi-hint">{hint}</p> : null}
    </article>
  );
}

export function Banner({ tone = 'bad', children }) {
  if (!children) return null;
  return <p className={`banner banner-${tone}`}>{children}</p>;
}

export function DataTable({ columns, rows, searchPlaceholder = 'Search', initialSort, pageSize }) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState(initialSort || { key: '', dir: 1 });
  const [page, setPage] = useState(1);
  const paging = Number(pageSize) > 0;
  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    let next = rows.filter((row) => !q || String(row.search || '').toLowerCase().includes(q));
    if (sort.key) {
      next = [...next].sort((a, b) => {
        const av = a.sort?.[sort.key] ?? '';
        const bv = b.sort?.[sort.key] ?? '';
        if (av < bv) return -1 * sort.dir;
        if (av > bv) return 1 * sort.dir;
        return 0;
      });
    }
    return next;
  }, [rows, query, sort]);

  const totalPages = paging ? Math.max(1, Math.ceil(visible.length / pageSize)) : 1;
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const pageRows = paging
    ? visible.slice((currentPage - 1) * pageSize, currentPage * pageSize)
    : visible;
  const from = visible.length === 0 ? 0 : (currentPage - 1) * pageSize + 1;
  const to = Math.min(currentPage * pageSize, visible.length);

  const goToPage = (nextPage) => setPage(Math.min(Math.max(1, nextPage), totalPages));
  const changeQuery = (value) => {
    setQuery(value);
    setPage(1);
  };
  const changeSort = (key) => {
    setSort((current) => ({ key, dir: current.key === key ? current.dir * -1 : 1 }));
    setPage(1);
  };

  return (
    <div className="table-card">
      <div className="table-toolbar">
        <input className="control search-control" value={query} placeholder={searchPlaceholder} onChange={(event) => changeQuery(event.target.value)} />
        <span className="muted">
          {paging
            ? (visible.length === 0 ? '0 shown' : `${from}–${to} of ${visible.length}`)
            : `${visible.length} shown`}
        </span>
      </div>
      <div className="table-scroll">
        <table className="grid">
          <thead>
            <tr>
              {columns.map((column) => (
                <th key={column.key}>
                  {column.sort ? (
                    <button type="button" className="sort-btn" onClick={() => changeSort(column.key)}>
                      {column.label}
                    </button>
                  ) : column.label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {pageRows.length === 0 ? (
              <tr>
                <td colSpan={columns.length} className="empty-cell">Nothing matches these filters.</td>
              </tr>
            ) : pageRows.map((row) => (
              <tr key={row.id} className={row.onOpen ? 'is-clickable' : ''} onClick={row.onOpen}>
                {columns.map((column) => (
                  <td key={column.key}>{column.render(row)}</td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {paging ? (
        <div className="table-pager">
          <button type="button" className="btn btn-ghost" disabled={currentPage <= 1} onClick={() => goToPage(currentPage - 1)}>
            Previous
          </button>
          <span className="muted">Page {currentPage} of {totalPages}</span>
          <button type="button" className="btn btn-ghost" disabled={currentPage >= totalPages} onClick={() => goToPage(currentPage + 1)}>
            Next
          </button>
        </div>
      ) : null}
    </div>
  );
}

export function Modal({ open, title, onClose, children, wide }) {
  if (!open) return null;
  return (
    <div className="modal-back" role="presentation" onMouseDown={onClose}>
      <div className={`modal ${wide ? 'modal-wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} onMouseDown={(event) => event.stopPropagation()}>
        <header className="modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">×</button>
        </header>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function ConfirmDialog({ open, title, message, confirmLabel = 'Confirm', danger, onConfirm, onClose }) {
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <p>{message}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className={`btn ${danger ? 'btn-danger' : 'btn-primary'}`} onClick={onConfirm}>{confirmLabel}</button>
      </div>
    </Modal>
  );
}

export function ShareDialog({
  open,
  title,
  contacts = [],
  onClose,
  onSubmit,
  channels = ['Email', 'WhatsApp'],
  attachmentName = '',
  submitLabel = 'Record share',
  hint = 'This only records the share. Nothing is actually sent.',
}) {
  const [channel, setChannel] = useState(channels[0] || 'Email');
  const [ids, setIds] = useState(() => contacts.filter((contact) => contact.includeInCommunication).map((contact) => contact.id));
  const [error, setError] = useState('');
  if (!open) return null;
  return (
    <Modal open title={title} onClose={onClose}>
      {channels.length > 1 ? (
        <FormField id="share-channel" label="Channel">
          <select id="share-channel" className="select-control" value={channel} onChange={(event) => setChannel(event.target.value)}>
            {channels.map((item) => <option key={item}>{item}</option>)}
          </select>
        </FormField>
      ) : (
        <p><strong>Channel:</strong> {channel}</p>
      )}
      {attachmentName ? (
        <p className="file-chip">Attachment: <strong>{attachmentName}</strong></p>
      ) : null}
      <fieldset className="check-list">
        <legend>Recipients</legend>
        {contacts.map((contact) => (
          <label key={contact.id}>
            <input
              type="checkbox"
              checked={ids.includes(contact.id)}
              onChange={(event) => setIds((current) => event.target.checked ? [...current, contact.id] : current.filter((id) => id !== contact.id))}
            />
            <span>{contact.name}{contact.primary ? ' · primary' : ''} · {contact.email || contact.mobile}</span>
          </label>
        ))}
      </fieldset>
      <Banner>{error}</Banner>
      <p className="muted">{hint}</p>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => {
            if (!ids.length) {
              setError('Choose at least one contact.');
              return;
            }
            if (channel === 'Email' && contacts.filter((contact) => ids.includes(contact.id)).some((contact) => !contact.email)) {
              setError('Every selected email recipient needs an email address.');
              return;
            }
            onSubmit({ channel, contactIds: ids });
          }}
        >
          {submitLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Timeline({ items, empty = 'Nothing recorded yet.' }) {
  if (!items?.length) return <p className="muted">{empty}</p>;
  return (
    <ol className="timeline">
      {items.map((item) => (
        <li key={item.id}>
          <p className="timeline-title">{item.title}</p>
          <p className="muted">{item.meta}</p>
          {item.detail ? <p>{item.detail}</p> : null}
        </li>
      ))}
    </ol>
  );
}

export function SectionCard({ title, action, children }) {
  return (
    <section className="card">
      <header className="card-head">
        <h2>{title}</h2>
        {action}
      </header>
      {children}
    </section>
  );
}
