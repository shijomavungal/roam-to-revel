import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { usePortal } from '../store/portalStore';
import { isTaskOverdue, selectDashboard } from '../lib/selectors';
import { addDays, formatDate, formatMoney, todayISO } from '../lib/format';
import { AdminIcon } from '../components/AdminIcon';
import { enquiryNo } from '../lib/identifiers';
import { KpiCard, SectionCard, StatusPill } from '../components/ui';

// Enquiry statuses are grouped into the five buckets shown on the donut.
const STATUS_GROUPS = [
  { label: 'New', color: '#3b82f6', statuses: ['New'] },
  { label: 'In Discussion', color: '#22c55e', statuses: ['Under Review', 'Awaiting Customer Information'] },
  { label: 'Qualified', color: '#f5b021', statuses: ['Qualified'] },
  { label: 'Itinerary Started', color: '#7c5ce6', statuses: ['Converted to Itinerary'] },
  { label: 'Closed', color: '#c9d0dd', statuses: ['Rejected', 'Closed', 'Lost / Not Proceeding'] },
];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function lastMonths(today, count) {
  let year = Number(today.slice(0, 4));
  let month = Number(today.slice(5, 7));
  const out = [];
  for (let i = 0; i < count; i += 1) {
    out.unshift({ key: `${year}-${String(month).padStart(2, '0')}`, label: MONTHS[month - 1] });
    month -= 1;
    if (month === 0) {
      month = 12;
      year -= 1;
    }
  }
  return out;
}

function dueChip(due, today) {
  if (!due) return { text: 'No date', tone: 'neutral' };
  if (due < today) return { text: 'Overdue', tone: 'bad' };
  if (due === today) return { text: 'Today', tone: 'bad' };
  if (due === addDays(today, 1)) return { text: 'Tomorrow', tone: 'neutral' };
  return { text: new Date(`${due}T00:00:00`).toLocaleDateString('en-GB', { day: 'numeric', month: 'short' }), tone: 'neutral' };
}

export function DashboardPage() {
  const { state } = usePortal();
  const today = todayISO();
  const dash = selectDashboard(state, today);
  const user = state.users.find((item) => item.id === state.session.userId);
  const [series, setSeries] = useState('bookings');
  const nameOf = (booking) => state.customers.find((item) => item.id === booking.customerId)?.familyName || 'Customer';

  const revenue = state.transactions.reduce((sum, item) => sum + (Number(item.amount) || 0), 0);

  const statusRows = STATUS_GROUPS.map((group) => ({
    ...group,
    count: state.enquiries.filter((item) => group.statuses.includes(item.status)).length,
  }));

  const months = useMemo(() => lastMonths(today, 6), [today]);
  const trend = useMemo(() => {
    const source = series === 'bookings'
      ? state.bookings.map((item) => item.lockPackSharedAt)
      : state.enquiries.map((item) => item.submitted?.submittedAt);
    return months.map((month) => source.filter((value) => value && String(value).slice(0, 7) === month.key).length);
  }, [months, series, state.bookings, state.enquiries]);

  const recent = [...state.enquiries]
    .sort((a, b) => String(b.submitted?.submittedAt || '').localeCompare(String(a.submitted?.submittedAt || '')))
    .slice(0, 5);

  const upcoming = state.tasks
    .filter((task) => task.taskStatus !== 'Done' && task.bookingProgress !== 'Cancelled')
    .sort((a, b) => String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999')))
    .slice(0, 5);

  return (
    <div className="stack dashboard">
      <div className="dash-welcome">
        <div>
          <h1>Welcome Back, {user?.name} <span aria-hidden="true">👋</span></h1>
          <p className="lede">Here’s what’s happening with your travel business today.</p>
        </div>
        <div className="date-chip"><AdminIcon name="calendar" size={18} />{formatDate(today)}</div>
      </div>

      <div className="tile-grid">
        <Tile tone="blue" icon="users" label="New Enquiries" value={dash.newEnquiries} />
        <Tile tone="violet" icon="calendar" label="Active Trips" value={dash.upcomingTrips} />
        <Tile tone="green" icon="briefcase" label="Confirmed Bookings" value={dash.confirmedBookings} />
        <Tile tone="amber" icon="coins" label="Payments Received" value={formatMoney(revenue)} />
      </div>

      <div className="dash-row">
        <section className="card">
          <header className="card-head">
            <h2>Enquiry Status</h2>
            <Link to="/admin/enquiries" className="link-more">View Details <AdminIcon name="arrow" size={14} /></Link>
          </header>
          <div className="donut-wrap">
            <Donut rows={statusRows} total={state.enquiries.length} />
            <ul className="legend">
              {statusRows.map((row) => (
                <li key={row.label}>
                  <span className="dot" style={{ background: row.color }} />
                  <span className="legend-name">{row.label}</span>
                  <span className="legend-val">{row.count} ({state.enquiries.length ? Math.round((row.count / state.enquiries.length) * 100) : 0}%)</span>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="card">
          <header className="card-head">
            <h2>{series === 'bookings' ? 'Bookings Trend' : 'Enquiries Trend'}</h2>
            <div className="seg" role="group" aria-label="Chart data">
              <button type="button" className={series === 'bookings' ? 'on' : ''} onClick={() => setSeries('bookings')}>Bookings</button>
              <button type="button" className={series === 'enquiries' ? 'on' : ''} onClick={() => setSeries('enquiries')}>Enquiries</button>
            </div>
          </header>
          <LineChart labels={months.map((month) => month.label)} values={trend} />
        </section>
      </div>

      <div className="dash-row dash-row-wide">
        <section className="card">
          <header className="card-head">
            <h2>Recent Enquiries</h2>
            <Link to="/admin/enquiries" className="link-more">View All <AdminIcon name="arrow" size={14} /></Link>
          </header>
          <div className="table-scroll">
            <table className="grid compact">
              <thead>
                <tr><th>Enquiry No.</th><th>Customer</th><th>Travel Plan</th><th>Status</th><th>Date</th></tr>
              </thead>
              <tbody>
                {recent.map((item) => {
                  const customer = state.customers.find((c) => c.id === item.customerId);
                  return (
                    <tr key={item.id}>
                      <td><Link to={`/admin/enquiries/${item.id}`} className="strong-link">{enquiryNo(item)}</Link></td>
                      <td>{customer?.familyName || item.submitted?.fullName}</td>
                      <td>{item.submitted?.destinations || '—'}</td>
                      <td><StatusPill value={item.status} /></td>
                      <td>{formatDate(item.submitted?.submittedAt)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="card">
          <header className="card-head">
            <h2>Upcoming Tasks</h2>
            <Link to="/admin/tasks" className="link-more">View All <AdminIcon name="arrow" size={14} /></Link>
          </header>
          {upcoming.length === 0 ? <p className="muted">No open tasks.</p> : (
            <ul className="task-list">
              {upcoming.map((task) => {
                const chip = dueChip(task.dueDate, today);
                return (
                  <li key={task.id}>
                    <span className={`task-mark ${isTaskOverdue(task, today) ? 'late' : ''}`} aria-hidden="true" />
                    <Link to={`/admin/tasks/${task.id}`}>{task.name}</Link>
                    <span className={`chip chip-${chip.tone}`}>{chip.text}</span>
                  </li>
                );
              })}
            </ul>
          )}
        </section>
      </div>

      <h2 className="section-title">Operations overview</h2>
      <div className="kpi-grid">
        <KpiCard label="Total enquiries" value={dash.totalEnquiries} />
        <KpiCard label="Under review" value={dash.underReview} />
        <KpiCard label="Active booking tasks" value={dash.activeTasks} />
        <KpiCard label="Overdue tasks" value={dash.overdueTasks} tone={dash.overdueTasks ? 'bad' : ''} />
        <KpiCard label="Blocked tasks" value={dash.blockedTasks} tone={dash.blockedTasks ? 'bad' : ''} />
        <KpiCard label="Pending payments" value={dash.pendingPayments} tone="warn" />
        <KpiCard label="Overdue payments" value={dash.overduePayments} tone={dash.overduePayments ? 'bad' : ''} />
        <KpiCard label="Wallets ready" value={dash.walletsReady} tone="warn" />
        <KpiCard label="Wallets on hold" value={dash.walletsOnHold} />
        <KpiCard label="Wallets released" value={dash.walletsReleased} />
        <KpiCard label="Plans with document gaps" value={dash.missingDocs} />
        <KpiCard label="Payments recorded" value={dash.payments.received.length} />
        <KpiCard label="Visualizations not shared" value={dash.visualization.notShared.length} />
        <KpiCard label="Visualizations shared" value={dash.visualization.shared.length} />
        <KpiCard label="Second payments pending" value={dash.payments.secondPending.length} />
        <KpiCard label="Second payments overdue" value={dash.payments.secondOverdue.length} tone="bad" />
        <KpiCard label="Final payments pending" value={dash.payments.finalPending.length} />
      </div>
      <SectionCard title="Gift monitoring">
        <div className="stat-grid">
          <KpiCard label="Not started" value={dash.gifts.notStarted} />
          <KpiCard label="Photograph collection" value={dash.gifts.inProgress} />
          <KpiCard label="Designs ready" value={dash.gifts.designReady} />
          <KpiCard label="Sent for printing" value={dash.gifts.printing} />
          <KpiCard label="Dispatched" value={dash.gifts.dispatched} />
          <KpiCard label="Delivered" value={dash.gifts.delivered} />
          <KpiCard label="Overdue gift tasks" value={dash.gifts.overdue} tone={dash.gifts.overdue ? 'bad' : ''} />
        </div>
      </SectionCard>

      <section className="card dash-report">
        <header className="card-head">
          <h2>Tasks that need a look</h2>
          <Link to="/admin/tasks" className="link-more">Open tasks <AdminIcon name="arrow" size={14} /></Link>
        </header>
        <AttentionTasksReport lists={dash.taskLists} state={state} today={today} />
      </section>

      <div className="dash-row">
        <section className="card dash-report">
          <header className="card-head">
            <h2>Payment follow-up</h2>
            <Link to="/admin/payments" className="link-more">Payments <AdminIcon name="arrow" size={14} /></Link>
          </header>
          <PaymentFollowUpReport
            rows={[...dash.payments.initialPending, ...dash.payments.secondOverdue, ...dash.payments.finalPending].slice(0, 8)}
            nameOf={nameOf}
          />
        </section>

        <section className="card dash-report">
          <header className="card-head">
            <h2>Wallet queue</h2>
            <Link to="/admin/wallets" className="link-more">Wallets <AdminIcon name="arrow" size={14} /></Link>
          </header>
          <WalletQueueReport
            rows={dash.releases.filter((row) => row.release.status !== 'Released')}
            nameOf={nameOf}
          />
        </section>
      </div>
    </div>
  );
}

function Tile({ tone, icon, label, value }) {
  return (
    <article className={`tile tile-${tone}`}>
      <span className="tile-icon"><AdminIcon name={icon} size={26} /></span>
      <div>
        <p className="tile-label">{label}</p>
        <p className="tile-value">{value}</p>
      </div>
    </article>
  );
}

function Donut({ rows, total }) {
  const radius = 62;
  const circumference = 2 * Math.PI * radius;
  let offset = 0;
  return (
    <svg className="donut" viewBox="0 0 180 180" role="img" aria-label={`${total} enquiries by status`}>
      <circle cx="90" cy="90" r={radius} fill="none" stroke="#eef1f6" strokeWidth="26" />
      {total > 0 ? rows.filter((row) => row.count > 0).map((row) => {
        const length = (row.count / total) * circumference;
        const segment = (
          <circle
            key={row.label}
            cx="90"
            cy="90"
            r={radius}
            fill="none"
            stroke={row.color}
            strokeWidth="26"
            strokeDasharray={`${Math.max(length - 2, 0)} ${circumference}`}
            strokeDashoffset={-offset}
            transform="rotate(-90 90 90)"
          />
        );
        offset += length;
        return segment;
      }) : null}
      <text x="90" y="88" textAnchor="middle" className="donut-total">{total}</text>
      <text x="90" y="106" textAnchor="middle" className="donut-caption">Total Enquiries</text>
    </svg>
  );
}

function LineChart({ labels, values }) {
  const width = 560;
  const height = 230;
  const pad = { top: 16, right: 16, bottom: 30, left: 34 };
  const peak = Math.max(4, ...values);
  const step = peak <= 8 ? 2 : Math.ceil(peak / 4);
  const top = Math.ceil(peak / step) * step;
  const innerW = width - pad.left - pad.right;
  const innerH = height - pad.top - pad.bottom;
  const x = (index) => pad.left + (labels.length === 1 ? innerW / 2 : (index / (labels.length - 1)) * innerW);
  const y = (value) => pad.top + innerH - (value / top) * innerH;
  const points = values.map((value, index) => `${x(index)},${y(value)}`);
  const ticks = [];
  for (let value = 0; value <= top; value += step) ticks.push(value);
  return (
    <svg className="line-chart" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Monthly trend">
      <defs>
        <linearGradient id="trend-fill" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor="#2757d6" stopOpacity="0.22" />
          <stop offset="100%" stopColor="#2757d6" stopOpacity="0.02" />
        </linearGradient>
      </defs>
      {ticks.map((tick) => (
        <g key={tick}>
          <line x1={pad.left} x2={width - pad.right} y1={y(tick)} y2={y(tick)} stroke="#e8ecf3" />
          <text x={pad.left - 8} y={y(tick) + 4} textAnchor="end" className="axis">{tick}</text>
        </g>
      ))}
      <polygon points={`${x(0)},${y(0)} ${points.join(' ')} ${x(values.length - 1)},${y(0)}`} fill="url(#trend-fill)" />
      <polyline points={points.join(' ')} fill="none" stroke="#2757d6" strokeWidth="2.4" strokeLinejoin="round" strokeLinecap="round" />
      {values.map((value, index) => (
        <g key={labels[index]}>
          <circle cx={x(index)} cy={y(value)} r="4.2" fill="#fff" stroke="#2757d6" strokeWidth="2.2" />
          <title>{`${labels[index]}: ${value}`}</title>
          <text x={x(index)} y={height - 8} textAnchor="middle" className="axis">{labels[index]}</text>
        </g>
      ))}
    </svg>
  );
}

const ATTENTION_GROUPS = [
  { key: 'overdue', label: 'Overdue', tone: 'bad' },
  { key: 'approaching', label: 'Due soon', tone: 'warn' },
  { key: 'blocked', label: 'Blocked', tone: 'bad' },
  { key: 'awaitingCustomer', label: 'Awaiting customer', tone: 'info' },
  { key: 'missingRef', label: 'Missing supplier ref', tone: 'warn' },
  { key: 'followUp', label: 'Follow-up overdue', tone: 'warn' },
];

function AttentionTasksReport({ lists, state, today }) {
  const rows = ATTENTION_GROUPS.flatMap((group) => (lists[group.key] || []).map((task) => {
    const booking = state.bookings.find((item) => item.id === task.bookingId);
    const customer = state.customers.find((item) => item.id === booking?.customerId);
    return {
      id: `${group.key}-${task.id}`,
      group,
      task,
      booking,
      customer,
      chip: dueChip(task.dueDate, today),
    };
  }));

  if (!rows.length) {
    return <p className="muted dash-report-empty">No attention items right now.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="grid compact dash-report-table">
        <thead>
          <tr>
            <th>Focus</th>
            <th>Task</th>
            <th>Customer</th>
            <th>Booking</th>
            <th>Due</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.id} className={row.group.tone === 'bad' ? 'is-hot' : ''}>
              <td><span className={`report-tag report-tag-${row.group.tone}`}>{row.group.label}</span></td>
              <td><Link to={`/admin/tasks/${row.task.id}`} className="strong-link">{row.task.name}</Link></td>
              <td>{row.customer?.familyName || '—'}</td>
              <td>{row.booking?.reference || 'No reference'}</td>
              <td><span className={`chip chip-${row.chip.tone}`}>{row.chip.text}</span></td>
              <td><StatusPill value={row.task.taskStatus} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function PaymentFollowUpReport({ rows, nameOf }) {
  if (!rows.length) {
    return <p className="muted dash-report-empty">No payment follow-ups waiting.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="grid compact dash-report-table">
        <thead>
          <tr>
            <th>Customer</th>
            <th>Instalment</th>
            <th>Outstanding</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={`${row.booking.id}-${row.inst.key}`} className={row.inst.status === 'Overdue' ? 'is-hot' : ''}>
              <td><Link to={`/admin/trips/${row.booking.enquiryId}`} className="strong-link">{nameOf(row.booking)}</Link></td>
              <td>{row.inst.label}</td>
              <td className="num">{formatMoney(row.inst.outstanding)}</td>
              <td><StatusPill value={row.inst.status} /></td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WalletQueueReport({ rows, nameOf }) {
  if (!rows.length) {
    return <p className="muted dash-report-empty">No wallets waiting in the queue.</p>;
  }

  return (
    <div className="table-scroll">
      <table className="grid compact dash-report-table">
        <thead>
          <tr>
            <th>Booking</th>
            <th>Customer</th>
            <th>Release status</th>
            <th>Docs</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.booking.id}>
              <td>
                <Link to={`/admin/trips/${row.booking.enquiryId}`} className="strong-link">
                  {row.booking.reference || 'Awaiting reference'}
                </Link>
              </td>
              <td>{nameOf(row.booking)}</td>
              <td><StatusPill value={row.release.status} /></td>
              <td>
                {row.release.missing.length
                  ? <span className="report-tag report-tag-warn">{row.release.missing.length} missing</span>
                  : <span className="report-tag report-tag-good">Complete</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
