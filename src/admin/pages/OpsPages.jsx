import { useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { TextArea } from '../../components/TextArea/TextArea';
import { TextInput } from '../../components/TextInput/TextInput';
import { AdminIcon } from '../components/AdminIcon';
import { BOOKING_PROGRESS, DOC_FILE_MAX_BYTES, TASK_CATEGORIES, TASK_STATUSES, TASK_TYPE_FIELDS } from '../lib/constants';
import { formatDate, formatDateTime, formatFileSize, formatMoney, readFileAsDataUrl } from '../lib/format';
import { allocationFor, isTaskOverdue, taskMonitoring } from '../lib/selectors';
import { usePortal } from '../store/portalStore';
import { tripTabPath } from '../lib/tripTabs';
import { Banner, DataTable, KpiCard, PageHeader, SectionCard, StatusPill, Timeline } from '../components/ui';

function family(state, customerId) {
  return state.customers.find((item) => item.id === customerId)?.familyName || '—';
}
function userName(state, id) {
  return state.users.find((item) => item.id === id)?.name || '—';
}

export function ItinerariesPage() {
  const { state } = usePortal();
  const rows = state.itineraries.map((itinerary) => {
    const enquiry = state.enquiries.find((item) => item.id === itinerary.enquiryId);
    const booking = state.bookings.find((item) => item.enquiryId === itinerary.enquiryId);
    const current = [...itinerary.revisions].reverse()[0];
    return {
      id: itinerary.id,
      search: `${family(state, enquiry?.customerId)} ${booking?.destination || ''} ${enquiry?.submitted?.destinations || ''}`,
      sort: { rev: current?.number || 0 },
      itinerary,
      enquiry,
      booking,
      current,
    };
  });
  return (
    <div className="stack">
      <PageHeader title="Itineraries" lede="One itinerary per enquiry. Revisions stay on the trip file." />
      <DataTable
        rows={rows}
        columns={[
          { key: 'family', label: 'Family', render: (row) => <Link to={tripTabPath(row.enquiry.id, 'Itinerary')}>{family(state, row.enquiry?.customerId)}</Link> },
          { key: 'dest', label: 'Destination', render: (row) => row.booking?.destination || row.enquiry?.submitted?.destinations },
          { key: 'rev', label: 'Revision', sort: true, render: (row) => row.current?.number },
          { key: 'share', label: 'Sharing', render: (row) => <StatusPill value={row.current?.sharingStatus} /> },
          { key: 'approval', label: 'Approval', render: (row) => <StatusPill value={row.current?.approvalStatus} /> },
        ]}
      />
    </div>
  );
}

export function BookingsPage() {
  const { state } = usePortal();
  const [status, setStatus] = useState('All');
  const rows = state.bookings.filter((booking) => status === 'All' || (status === 'Completed' ? booking.tripCompletedAt : booking.status === status && !booking.tripCompletedAt)).map((booking) => ({
    id: booking.id,
    search: `${booking.reference || ''} ${family(state, booking.customerId)} ${booking.destination}`,
    sort: { date: booking.startDate, amount: booking.packageAmount },
    booking,
  }));
  return (
    <div className="stack">
      <PageHeader title="Confirmed bookings" lede="A reference appears only after the 50% deposit is recorded." />
      <div className="filters">
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}>
          {['All', 'Awaiting Deposit', 'Confirmed', 'Completed'].map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <DataTable
        rows={rows}
        columns={[
          { key: 'ref', label: 'Reference', render: (row) => <Link to={`/admin/trips/${row.booking.enquiryId}`}>{row.booking.reference || 'Awaiting deposit'}</Link> },
          { key: 'family', label: 'Customer', render: (row) => family(state, row.booking.customerId) },
          { key: 'dest', label: 'Destination', render: (row) => row.booking.destination },
          { key: 'date', label: 'Travel', sort: true, render: (row) => `${formatDate(row.booking.startDate)} – ${formatDate(row.booking.endDate)}` },
          { key: 'amount', label: 'Package', sort: true, render: (row) => formatMoney(row.booking.packageAmount) },
          { key: 'who', label: 'Coordinator', render: (row) => userName(state, row.booking.coordinatorId) },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.booking.tripCompletedAt ? 'Completed' : row.booking.status} /> },
        ]}
      />
    </div>
  );
}

export function TasksPage() {
  return <TaskTable title="Booking tasks" lede="Every task has its own assignee. The booking still has one responsible coordinator." />;
}

export function MyTasksPage() {
  const { state } = usePortal();
  const [userId, setUserId] = useState(state.session.userId || 'usr-henin');
  return (
    <div className="stack">
      <PageHeader title="My assigned tasks" lede="Switch the desk to see another coordinator’s work. This does not sign you in as them." />
      <FormField id="who" label="Viewing as">
        <select id="who" className="select-control" value={userId} onChange={(event) => setUserId(event.target.value)}>
          {state.users.filter((user) => user.status === 'Active').map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
        </select>
      </FormField>
      <TaskTable userId={userId} includeGifts />
    </div>
  );
}

function TaskTable({ title, lede, userId, includeGifts }) {
  const { state } = usePortal();
  const [status, setStatus] = useState('All');
  const [category, setCategory] = useState('All');
  const [bookingId, setBookingId] = useState('All');
  const [overdueOnly, setOverdueOnly] = useState(false);
  const bookingOptions = [...state.bookings]
    .map((booking) => ({
      id: booking.id,
      label: [family(state, booking.customerId), booking.reference || booking.destination].filter(Boolean).join(' · '),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const giftRows = includeGifts ? state.gifts.filter((gift) => {
    if (userId && gift.assignedUserId !== userId) return false;
    if (bookingId !== 'All' && gift.bookingId !== bookingId) return false;
    return true;
  }).map((gift) => {
    const booking = state.bookings.find((item) => item.id === gift.bookingId);
    return {
      id: gift.id,
      search: `gift ${family(state, booking?.customerId)} ${booking?.reference || ''}`,
      sort: { due: gift.dueDate, updated: gift.stageLog.at(-1)?.at || '' },
      kind: 'gift',
      gift,
      booking,
    };
  }) : [];
  const rows = state.tasks.filter((task) => {
    if (userId && task.assignedTo !== userId) return false;
    if (bookingId !== 'All' && task.bookingId !== bookingId) return false;
    if (status !== 'All' && task.taskStatus !== status) return false;
    if (category !== 'All' && task.category !== category) return false;
    if (overdueOnly && !isTaskOverdue(task)) return false;
    return true;
  }).map((task) => {
    const booking = state.bookings.find((item) => item.id === task.bookingId);
    return {
      id: task.id,
      search: `${task.name} ${family(state, booking?.customerId)} ${booking?.reference || ''} ${task.category}`,
      sort: { due: task.dueDate, updated: task.activities.at(-1)?.at || task.dueDate, cost: task.actualCost },
      kind: 'task',
      task,
      booking,
    };
  }).concat(giftRows);
  return (
    <div className="stack">
      {title ? <PageHeader title={title} lede={lede} /> : null}
      <div className="filters">
        <select className="select-control" value={bookingId} onChange={(event) => setBookingId(event.target.value)} aria-label="Family / Group">
          <option value="All">All families / groups</option>
          {bookingOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option>{TASK_STATUSES.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="select-control" value={category} onChange={(event) => setCategory(event.target.value)}><option>All</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        <label className="check-row"><input type="checkbox" checked={overdueOnly} onChange={(event) => setOverdueOnly(event.target.checked)} /> Overdue only</label>
      </div>
      <DataTable
        rows={rows}
        pageSize={10}
        columns={[
          { key: 'name', label: 'Task', render: (row) => row.kind === 'gift' ? <Link to={`/admin/trips/${row.booking.enquiryId}`}>Trip Gift Preparation</Link> : <Link to={`/admin/tasks/${row.task.id}`}>{row.task.name}</Link> },
          { key: 'customer', label: 'Customer', render: (row) => family(state, row.booking?.customerId) },
          { key: 'ref', label: 'Booking', render: (row) => row.booking?.reference || '—' },
          { key: 'cat', label: 'Category', render: (row) => row.kind === 'gift' ? 'Trip Gift' : row.task.category },
          { key: 'due', label: 'Due', sort: true, render: (row) => formatDate(row.kind === 'gift' ? row.gift.dueDate : row.task.dueDate) },
          { key: 'who', label: 'Assigned to', render: (row) => userName(state, row.kind === 'gift' ? row.gift.assignedUserId : row.task.assignedTo) },
          { key: 'cost', label: 'Actual cost', sort: true, render: (row) => row.kind === 'gift' ? '—' : formatMoney(row.task.actualCost) },
          { key: 'status', label: 'Task status', render: (row) => <StatusPill value={row.kind === 'gift' ? row.gift.stage : row.task.taskStatus} /> },
          { key: 'updated', label: 'Last updated', sort: true, render: (row) => formatDateTime(row.kind === 'gift' ? row.gift.stageLog.at(-1)?.at : row.task.activities.at(-1)?.at) },
          { key: 'next', label: 'Next follow-up', render: (row) => row.kind === 'gift' ? '—' : formatDate(row.task.nextFollowUp) },
        ]}
      />
    </div>
  );
}

export function TaskMonitoringPage() {
  const { state } = usePortal();
  const stats = taskMonitoring(state);
  const [userId, setUserId] = useState('All');
  const [bookingId, setBookingId] = useState('All');
  const [category, setCategory] = useState('All');
  const [status, setStatus] = useState('All');
  const [reference, setReference] = useState('');
  const bookingOptions = [...state.bookings]
    .map((booking) => ({
      id: booking.id,
      label: [family(state, booking.customerId), booking.reference || booking.destination].filter(Boolean).join(' · '),
    }))
    .sort((a, b) => a.label.localeCompare(b.label));
  const rows = state.tasks.filter((task) => {
    const booking = state.bookings.find((item) => item.id === task.bookingId);
    if (userId !== 'All' && task.assignedTo !== userId) return false;
    if (bookingId !== 'All' && task.bookingId !== bookingId) return false;
    if (category !== 'All' && task.category !== category) return false;
    if (status !== 'All' && task.taskStatus !== status) return false;
    if (reference && !(booking?.reference || '').toLowerCase().includes(reference.toLowerCase())) return false;
    return true;
  }).map((task) => ({ task, booking: state.bookings.find((item) => item.id === task.bookingId) }));
  return (
    <div className="stack">
      <PageHeader title="Task monitoring" lede="Overdue and blocked rows are highlighted. Gift tasks stay on My Tasks and the gift board so they are not counted here." />
      <div className="kpi-grid">
        <KpiCard label="Total tasks" value={stats.total} />
        <KpiCard label="Open" value={stats.open} />
        <KpiCard label="In progress" value={stats.inProgress} />
        <KpiCard label="Done" value={stats.done} />
        <KpiCard label="Blocked" value={stats.blocked} tone="bad" />
        <KpiCard label="Overdue" value={stats.overdue} tone="bad" />
      </div>
      <div className="filters">
        <select className="select-control" value={bookingId} onChange={(event) => setBookingId(event.target.value)} aria-label="Family / Group">
          <option value="All">All families / groups</option>
          {bookingOptions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
        </select>
        <select className="select-control" value={userId} onChange={(event) => setUserId(event.target.value)}><option>All</option>{state.users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}</select>
        <select className="select-control" value={category} onChange={(event) => setCategory(event.target.value)}><option>All</option>{TASK_CATEGORIES.map((item) => <option key={item}>{item}</option>)}</select>
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}><option>All</option>{TASK_STATUSES.map((item) => <option key={item}>{item}</option>)}</select>
        <input className="control" placeholder="Booking reference" value={reference} onChange={(event) => setReference(event.target.value)} />
      </div>
      <div className="table-card">
        <div className="table-scroll">
          <table className="grid">
            <thead>
              <tr><th>Task</th><th>Customer / booking</th><th>Category</th><th>Assigned</th><th>Due</th><th>Actual cost</th><th>Task status</th><th>Booking progress</th><th>Last update</th><th>Next action</th></tr>
            </thead>
            <tbody>
              {rows.map(({ task, booking }) => (
                <tr key={task.id} className={isTaskOverdue(task) || task.taskStatus === 'Blocked' ? 'is-hot' : ''}>
                  <td><Link to={`/admin/tasks/${task.id}`}>{task.name}</Link></td>
                  <td>{family(state, booking?.customerId)} · {booking?.reference || '—'}</td>
                  <td>{task.category}</td>
                  <td>{userName(state, task.assignedTo)}</td>
                  <td>{formatDate(task.dueDate)}</td>
                  <td>{formatMoney(task.actualCost)}</td>
                  <td><StatusPill value={task.taskStatus} /></td>
                  <td><StatusPill value={task.bookingProgress} /></td>
                  <td>{task.activities.at(-1)?.done || '—'}</td>
                  <td>{task.activities.at(-1)?.nextAction || task.blocker || '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

function detailValue(value) {
  const text = String(value ?? '').trim();
  return text || <span className="not-given">Not given</span>;
}

function formatTaskDetailField(field, details = {}) {
  if (field.key === 'timeRelation') {
    const relation = details.timeRelation;
    const time = details.time;
    if (!relation && !time) return '';
    return [relation, time].filter(Boolean).join(' ');
  }
  if (field.key === 'time') return null;
  if (field.type === 'date') return formatDate(details[field.key]);
  return details[field.key];
}

async function pickTaskDoneFile(file) {
  if (!file) return { error: 'Choose a file to upload.' };
  if (file.size > DOC_FILE_MAX_BYTES) return { error: 'File is too large. Keep uploads under 2 MB for this mock.' };
  try {
    const fileData = await readFileAsDataUrl(file);
    return {
      fileName: file.name,
      fileSize: file.size,
      fileType: file.type || '',
      fileData,
    };
  } catch {
    return { error: 'Could not read that file. Try another one.' };
  }
}

export function TaskDetailPage() {
  const { taskId } = useParams();
  const portal = usePortal();
  const task = portal.state.tasks.find((item) => item.id === taskId);
  const [notice, setNotice] = useState('');
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    setDraft(null);
    setNotice('');
  }, [taskId]);
  if (!task) return <PageHeader title="Task not found" />;
  const booking = portal.state.bookings.find((item) => item.id === task.bookingId);
  const locked = task.taskStatus === 'Done' || task.bookingProgress === 'Cancelled';
  const taskDocs = portal.state.documents.filter((doc) => doc.taskId === task.id && doc.source === 'task' && doc.status !== 'Replaced');
  const variance = (Number(task.actualCost) || 0) - (Number(task.estimatedCost) || 0);
  const form = draft || {
    taskStatus: task.taskStatus,
    bookingProgress: task.bookingProgress,
    notes: task.notes || '',
    blocker: task.blocker || '',
    actualCost: task.actualCost != null && Number(task.actualCost) > 0 ? String(task.actualCost) : '',
    addToFileRepo: false,
    fileName: '',
    fileSize: null,
    fileType: '',
    fileData: '',
  };
  const dirty = form.taskStatus !== task.taskStatus
    || form.bookingProgress !== task.bookingProgress
    || form.notes !== (task.notes || '')
    || form.blocker !== (task.blocker || '')
    || String(form.actualCost || '') !== (task.actualCost != null && Number(task.actualCost) > 0 ? String(task.actualCost) : '')
    || Boolean(form.addToFileRepo)
    || Boolean(form.fileName);
  const typeFields = TASK_TYPE_FIELDS[task.category] || [];
  const save = () => {
    if (form.taskStatus === 'Done') {
      const actual = Number(String(form.actualCost || '').replace(/,/g, ''));
      if (!Number.isFinite(actual) || actual <= 0) {
        setNotice('Enter the actual amount before marking the task Done.');
        return;
      }
      if (form.addToFileRepo && !form.fileData) {
        setNotice('Choose a file before adding it to the File Repo.');
        return;
      }
    }
    const result = portal.updateTask({
      id: task.id,
      taskStatus: form.taskStatus,
      bookingProgress: form.bookingProgress,
      notes: form.notes,
      blocker: form.blocker,
      actualCost: form.actualCost === '' ? 0 : Number(String(form.actualCost || '').replace(/,/g, '')),
      addToFileRepo: form.taskStatus === 'Done' ? Boolean(form.addToFileRepo) : false,
      fileName: form.fileName,
      fileSize: form.fileSize,
      fileType: form.fileType,
      fileData: form.fileData,
    });
    setNotice(result.error || (form.addToFileRepo ? 'Task updated and file added to the File Repo.' : 'Task updated.'));
    if (result.ok) setDraft(null);
  };
  return (
    <div className="stack">
      <PageHeader crumbs={[{ label: 'Tasks', to: '/admin/tasks' }, { label: task.name }]} title={task.name} lede={`${booking?.reference || 'No reference yet'} · ${family(portal.state, booking?.customerId)}`} />
      <Banner>{notice}</Banner>
      <SectionCard title="Task details">
        <div className="task-detail-sheet">
          <div className="task-detail-banner">
            <div className="task-detail-banner-main">
              <p className="task-detail-kicker">Booking</p>
              <p className="task-detail-booking">
                <Link to={`/admin/trips/${booking?.enquiryId}`}>{booking?.destination || 'Trip'}</Link>
                <span>· {formatDate(booking?.startDate)}</span>
                <span>· {userName(portal.state, booking?.coordinatorId)}</span>
              </p>
            </div>
            <div className="task-detail-pills">
              <StatusPill value={task.taskStatus} />
              <StatusPill value={task.bookingProgress} />
            </div>
          </div>
          {task.replacementOf ? <p className="muted task-detail-note">Replacement for a cancelled task. The cancelled task stays in history and does not count as done.</p> : null}
          <dl className="task-detail-facts">
            <div><dt>Title</dt><dd>{detailValue(task.name)}</dd></div>
            <div><dt>Task type</dt><dd>{detailValue(task.category)}</dd></div>
            <div><dt>Assigned to</dt><dd>{detailValue(userName(portal.state, task.assignedTo))}</dd></div>
            <div><dt>Complete by</dt><dd>{detailValue(formatDate(task.dueDate))}</dd></div>
            <div><dt>Budget amount</dt><dd>{formatMoney(task.estimatedCost)}</dd></div>
            <div><dt>Actual amount</dt><dd>{Number(task.actualCost) > 0 ? formatMoney(task.actualCost) : <span className="not-given">Not entered</span>}</dd></div>
            <div><dt>Supplier ref</dt><dd>{detailValue(task.supplierRef)}</dd></div>
            <div><dt>Next follow-up</dt><dd>{detailValue(formatDate(task.nextFollowUp))}</dd></div>
            {typeFields.map((field) => {
              const value = formatTaskDetailField(field, task.details || {});
              if (value === null) return null;
              return (
                <div key={field.key}>
                  <dt>{field.key === 'timeRelation' ? 'Time' : field.label}</dt>
                  <dd>{detailValue(value)}</dd>
                </div>
              );
            })}
            <div><dt>Variance</dt><dd>{formatMoney(variance)}{variance > 0 ? ' over' : variance < 0 ? ' under' : ''}</dd></div>
          </dl>
          {task.description ? (
            <div className="task-detail-desc">
              <p className="task-detail-kicker">Description</p>
              <p>{task.description}</p>
            </div>
          ) : null}
        </div>
      </SectionCard>
      <SectionCard title="Update">
        {locked ? (
          <p className="muted">This task is {task.taskStatus === 'Done' ? 'completed' : 'cancelled'} and can no longer be updated.</p>
        ) : (
          <>
            <div className="field-grid two">
              <FormField id="ts" label="Task status">
                <select
                  id="ts"
                  className="select-control"
                  value={form.taskStatus}
                  onChange={(event) => setDraft({ ...form, taskStatus: event.target.value })}
                >
                  {TASK_STATUSES.map((item) => <option key={item}>{item}</option>)}
                </select>
              </FormField>
              <FormField id="bp" label="Booking progress">
                <select
                  id="bp"
                  className="select-control"
                  value={form.bookingProgress}
                  onChange={(event) => setDraft({ ...form, bookingProgress: event.target.value })}
                >
                  {BOOKING_PROGRESS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </FormField>
            </div>
            {form.taskStatus === 'Blocked' ? (
              <FormField id="blocker" label="Blocker" required>
                <TextArea id="blocker" value={form.blocker} onChange={(event) => setDraft({ ...form, blocker: event.target.value })} />
              </FormField>
            ) : null}
            {form.taskStatus === 'Done' ? (
              <>
                <FormField id="actual" label="Actual amount" required>
                  <TextInput
                    id="actual"
                    value={form.actualCost}
                    onChange={(event) => setDraft({ ...form, actualCost: event.target.value })}
                    inputMode="numeric"
                    placeholder={`Budget ${formatMoney(task.estimatedCost)}`}
                  />
                </FormField>
                <FormField id="done-file" label="File">
                  <div className="file-drop-row">
                    <label className={`file-drop${form.fileName ? ' has-file' : ''}`} htmlFor="task-done-file">
                      <input
                        id="task-done-file"
                        type="file"
                        accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf"
                        disabled={busy}
                        onChange={async (event) => {
                          const file = event.target.files?.[0];
                          setBusy(true);
                          const picked = await pickTaskDoneFile(file);
                          setBusy(false);
                          event.target.value = '';
                          if (picked.error) {
                            setNotice(picked.error);
                            return;
                          }
                          setDraft({
                            ...form,
                            fileName: picked.fileName,
                            fileSize: picked.fileSize,
                            fileType: picked.fileType,
                            fileData: picked.fileData,
                          });
                        }}
                      />
                      <span className="file-drop-icon"><AdminIcon name="files" size={22} /></span>
                      <span className="file-drop-copy">
                        {form.fileName ? (
                          <>
                            <strong>{form.fileName}</strong>
                            <em>{[formatFileSize(form.fileSize), form.fileType].filter(Boolean).join(' · ') || 'Ready'}</em>
                          </>
                        ) : (
                          <>
                            <strong>Choose a supporting file</strong>
                            <em>PDF, image, or Office file · up to {formatFileSize(DOC_FILE_MAX_BYTES)}</em>
                          </>
                        )}
                      </span>
                      <span className="file-drop-btn">{form.fileName ? 'Change file' : 'Browse'}</span>
                    </label>
                    <label className={`check-row file-repo-check${form.addToFileRepo ? ' is-on' : ''}`}>
                      <input
                        type="checkbox"
                        checked={Boolean(form.addToFileRepo)}
                        onChange={(event) => setDraft({ ...form, addToFileRepo: event.target.checked })}
                      />
                      <span>Add to File Repo</span>
                    </label>
                  </div>
                </FormField>
                {form.addToFileRepo ? <p className="muted">The file will appear on the booking Files tab as a locked “From Tasks” document.</p> : null}
              </>
            ) : null}
            <FormField id="tnotes" label="Notes">
              <TextArea id="tnotes" value={form.notes} onChange={(event) => setDraft({ ...form, notes: event.target.value })} />
            </FormField>
            <div className="inline-actions">
              <button type="button" className="btn" disabled={!dirty || busy} onClick={save}>Save</button>
            </div>
          </>
        )}
        {locked && taskDocs.length ? (
          <div className="stack" style={{ marginTop: 12 }}>
            <p className="muted">Files added to the repo from this task:</p>
            {taskDocs.map((doc) => (
              <p key={doc.id}>
                <StatusPill value="From Tasks" /> {doc.name}
                {doc.fileName ? ` · ${doc.fileName}` : ''}
                {' · '}
                <Link to={tripTabPath(booking?.enquiryId, 'Trip files')}>Open Files</Link>
              </p>
            ))}
          </div>
        ) : null}
      </SectionCard>
      <SectionCard title="History">
        <Timeline
          empty="No activity recorded against this task yet. Status and notes updates will appear here."
          items={[...(task.activities || [])]
            .slice()
            .reverse()
            .map((entry) => ({
              id: entry.id,
              title: entry.done,
              meta: `${formatDateTime(entry.at)} · ${userName(portal.state, entry.updatedBy)}${entry.bookingReference ? ` · Ref ${entry.bookingReference}` : ''}`,
            }))}
        />
      </SectionCard>
    </div>
  );
}

export function PaymentsPage() {
  const { state } = usePortal();
  const rows = state.bookings.flatMap((booking) => {
    const allocation = allocationFor(state, booking);
    return allocation.instalments.map((inst) => ({
      id: `${booking.id}-${inst.key}`,
      search: `${booking.reference || ''} ${family(state, booking.customerId)} ${inst.label} ${inst.status}`,
      sort: { due: inst.request?.dueDate || '9999', amount: inst.outstanding },
      booking,
      inst,
    }));
  });
  return (
    <div className="stack">
      <PageHeader title="Payments" lede="Instalments are 50%, 25% and 25% of the group package. Excess is carried forward. A sent link is not a payment." />
      <DataTable
        rows={rows}
        columns={[
          { key: 'ref', label: 'Booking', render: (row) => <Link to={`/admin/trips/${row.booking.enquiryId}`}>{row.booking.reference || 'Awaiting deposit'}</Link> },
          { key: 'family', label: 'Customer', render: (row) => family(state, row.booking.customerId) },
          { key: 'inst', label: 'Instalment', render: (row) => row.inst.label },
          { key: 'expected', label: 'Expected', render: (row) => formatMoney(row.inst.expected) },
          { key: 'got', label: 'Allocated', render: (row) => formatMoney(row.inst.allocated) },
          { key: 'carry', label: 'Carried in', render: (row) => formatMoney(row.inst.carriedIn) },
          { key: 'out', label: 'Outstanding', sort: true, render: (row) => formatMoney(row.inst.outstanding) },
          { key: 'due', label: 'Due', sort: true, render: (row) => formatDate(row.inst.request?.dueDate) },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.inst.status} /> },
        ]}
      />
    </div>
  );
}
