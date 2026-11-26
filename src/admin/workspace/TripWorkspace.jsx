import { useEffect, useState } from 'react';
import { Link, useParams, useSearchParams } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { TextArea } from '../../components/TextArea/TextArea';
import { TextInput } from '../../components/TextInput/TextInput';
import { materialiseTips, tipsForCountry } from '../data/content';
import { ItineraryPreview, LockPackPreview, TicketCard, TipsPreview } from '../documents/previews';
import { defaultTipIcon, TIP_SECTION_ICONS } from '../lib/tipIcons';
import { BLOCK_KINDS, DOC_FILE_MAX_BYTES, DOC_TYPES, GIFT_STAGES, INCLUSION_LABELS, PAYMENT_METHODS, PERIODS, TASK_CATEGORIES, TASK_TIME_RELATIONS, TASK_TYPE_FIELDS } from '../lib/constants';
import { customerRepoPath, customerRepoUrl, formatDate, formatDateTime, formatFileSize, formatMoney, readFileAsDataUrl } from '../lib/format';
import { activityFor, allocationFor, bookingForEnquiry, commsFor, customerById, giftForBooking, itineraryForEnquiry, releaseFor, userById } from '../lib/selectors';
import { draftRevision, lockedRevision } from '../lib/taskSuggestions';
import { enquiryNo } from '../lib/identifiers';
import { resolveTripTab, tripTabPath, TRIP_TABS } from '../lib/tripTabs';
import { usePortal } from '../store/portalStore';
import { AdminIcon } from '../components/AdminIcon';
import { Banner, DataTable, IconButton, Modal, PageHeader, SectionCard, ShareDialog, StatusPill, Timeline } from '../components/ui';

export function TripWorkspace() {
  const { enquiryId } = useParams();
  return <Workspace key={enquiryId} />;
}

function Workspace() {
  const { enquiryId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const portal = usePortal();
  const { state } = portal;
  const enquiry = state.enquiries.find((item) => item.id === enquiryId);
  const requestedTab = resolveTripTab(searchParams.get('tab'));
  const [tab, setTab] = useState(requestedTab);

  useEffect(() => {
    setTab(resolveTripTab(searchParams.get('tab')));
  }, [searchParams]);

  const selectTab = (nextTab) => {
    const resolved = resolveTripTab(nextTab);
    setTab(resolved);
    setSearchParams(resolved === 'Overview' ? {} : { tab: resolved }, { replace: true });
  };

  if (!enquiry) return <PageHeader title="Trip not found" />;
  const customer = customerById(state, enquiry.customerId);
  const booking = bookingForEnquiry(state, enquiry.id);
  const itinerary = itineraryForEnquiry(state, enquiry.id);
  return (
    <div className="stack">
      <PageHeader
        crumbs={[{ label: 'Bookings', to: '/admin/bookings' }, { label: booking?.reference || enquiryNo(enquiry) }]}
        title={customer?.familyName || enquiry.submitted?.fullName || 'Trip'}
        lede={`${booking?.destination || enquiry.submitted?.destinations || 'Destination'} · ${formatDate(booking?.startDate || enquiry.submitted?.departureDate)} – ${formatDate(booking?.endDate || enquiry.submitted?.returnDate)}`}
      />
      <nav className="trip-ribbon" aria-label="Trip sections">
        {TRIP_TABS.map((item, index) => (
          <button
            key={item.id}
            type="button"
            className={`trip-stage tone-${index % 5}${tab === item.id ? ' active' : ''}`}
            title={item.id}
            aria-current={tab === item.id ? 'page' : undefined}
            onClick={() => selectTab(item.id)}
          >
            <span className="trip-stage-dot"><AdminIcon name={item.icon} size={18} /></span>
            <span className="trip-stage-label">{item.label}</span>
          </button>
        ))}
      </nav>
      {tab === 'Overview' ? <Overview portal={portal} enquiry={enquiry} customer={customer} booking={booking} /> : null}
      {tab === 'Itinerary' ? <ItineraryPanel portal={portal} enquiry={enquiry} customer={customer} booking={booking} itinerary={itinerary} /> : null}
      {tab === 'Lock pack & payments' ? <PaymentsPanel portal={portal} enquiry={enquiry} customer={customer} booking={booking} itinerary={itinerary} /> : null}
      {tab === 'Tasks' ? <TasksPanel portal={portal} booking={booking} /> : null}
      {tab === 'Visualization' ? <VisualizationPanel portal={portal} booking={booking} customer={customer} /> : null}
      {tab === 'Tips & checklist' ? <TipsPanel portal={portal} booking={booking} customer={customer} /> : null}
      {tab === 'Trip files' ? <FilesPanel portal={portal} booking={booking} /> : null}
      {tab === 'Wallet' ? <WalletPanel portal={portal} booking={booking} /> : null}
      {tab === 'Communications' ? <CommsPanel state={state} enquiry={enquiry} booking={booking} /> : null}
      {tab === 'Activity' ? <ActivityPanel state={state} enquiry={enquiry} booking={booking} /> : null}
      {tab === 'Gift' ? <GiftPanel portal={portal} booking={booking} customer={customer} /> : null}
    </div>
  );
}

function Overview({ portal, enquiry, customer, booking, }) {
  const release = booking ? releaseFor(portal.state, booking) : null;
  const allocation = booking ? allocationFor(portal.state, booking) : null;
  const coordinator = booking ? userById(portal.state, booking.coordinatorId) : null;
  const destination = booking?.destination || enquiry.submitted?.destinations || '—';
  const dates = `${formatDate(booking?.startDate || enquiry.submitted?.departureDate)} – ${formatDate(booking?.endDate || enquiry.submitted?.returnDate)}`;
  const travellers = Number(enquiry.submitted?.adults || 0) + Number(enquiry.submitted?.children || 0);

  return (
    <div className="stack overview-panel">
      <div className="tile-grid overview-tiles">
        <article className="tile tile-blue">
          <span className="tile-icon"><AdminIcon name="coins" size={24} /></span>
          <div>
            <p className="tile-label">Package</p>
            <p className="tile-value">{booking ? formatMoney(booking.packageAmount) : '—'}</p>
          </div>
        </article>
        <article className={`tile ${allocation?.totalOutstanding > 0 ? 'tile-amber' : 'tile-green'}`}>
          <span className="tile-icon"><AdminIcon name="pay" size={24} /></span>
          <div>
            <p className="tile-label">Outstanding</p>
            <p className="tile-value">{booking ? formatMoney(allocation.totalOutstanding) : '—'}</p>
          </div>
        </article>
        <article className="tile tile-blue">
          <span className="tile-icon"><AdminIcon name="booking" size={24} /></span>
          <div>
            <p className="tile-label">Booking</p>
            <p className="tile-value tile-value-sm">{booking ? (booking.tripCompletedAt ? 'Completed' : booking.status) : 'Not locked'}</p>
          </div>
        </article>
        <article className="tile tile-green">
          <span className="tile-icon"><AdminIcon name="wallet" size={24} /></span>
          <div>
            <p className="tile-label">Wallet</p>
            <p className="tile-value tile-value-sm">{release?.status || 'Not ready'}</p>
          </div>
        </article>
      </div>

      <div className="overview-layout">
        <section className="card overview-card">
          <header className="overview-card-head">
            <span className="overview-card-icon tone-blue"><AdminIcon name="plan" size={18} /></span>
            <h2>Trip</h2>
          </header>
          <dl className="overview-facts">
            <div>
              <dt>Destination</dt>
              <dd>{destination}</dd>
            </div>
            <div>
              <dt>Travel dates</dt>
              <dd>{dates}</dd>
            </div>
            <div>
              <dt>Travellers</dt>
              <dd>{travellers || '—'}{enquiry.submitted ? ` · ${enquiry.submitted.adults || 0} adults, ${enquiry.submitted.children || 0} children` : ''}</dd>
            </div>
            <div>
              <dt>Enquiry</dt>
              <dd className="overview-inline">
                <Link to={`/admin/enquiries/${enquiry.id}`}>{enquiryNo(enquiry)}</Link>
                <StatusPill value={enquiry.status} />
              </dd>
            </div>
          </dl>
        </section>

        <section className="card overview-card">
          <header className="overview-card-head">
            <span className="overview-card-icon tone-violet"><AdminIcon name="users" size={18} /></span>
            <h2>Customer</h2>
          </header>
          {customer ? (
            <dl className="overview-facts">
              <div>
                <dt>Family</dt>
                <dd><Link to={`/admin/customers/${customer.id}`}>{customer.familyName}</Link></dd>
              </div>
              <div>
                <dt>Primary contact</dt>
                <dd>{customer.primaryContact}</dd>
              </div>
              <div>
                <dt>Mobile</dt>
                <dd>{customer.mobile}</dd>
              </div>
              <div>
                <dt>Photo consent</dt>
                <dd><StatusPill value={customer.photoConsent} /></dd>
              </div>
            </dl>
          ) : (
            <p className="muted">Link a customer on the enquiry before going further.</p>
          )}
        </section>

        <section className="card overview-card">
          <header className="overview-card-head">
            <span className="overview-card-icon tone-green"><AdminIcon name="briefcase" size={18} /></span>
            <h2>Booking</h2>
          </header>
          {booking ? (
            <dl className="overview-facts">
              <div>
                <dt>Reference</dt>
                <dd>{booking.reference || 'Issued with the deposit'}</dd>
              </div>
              <div>
                <dt>Status</dt>
                <dd><StatusPill value={booking.tripCompletedAt ? 'Completed' : booking.status} /></dd>
              </div>
              <div>
                <dt>Coordinator</dt>
                <dd>{coordinator?.name || 'Not assigned'}</dd>
              </div>
              <div>
                <dt>Wallet</dt>
                <dd><StatusPill value={release.status} /></dd>
              </div>
            </dl>
          ) : (
            <p className="muted">The booking record appears when the itinerary is locked.</p>
          )}
        </section>

        <section className="card overview-card">
          <header className="overview-card-head">
            <span className="overview-card-icon tone-amber"><AdminIcon name="pay" size={18} /></span>
            <h2>Payments</h2>
          </header>
          {booking ? (
            <>
              <dl className="overview-facts">
                <div>
                  <dt>Package amount</dt>
                  <dd>{formatMoney(booking.packageAmount)}</dd>
                </div>
                <div>
                  <dt>Outstanding</dt>
                  <dd>{formatMoney(allocation.totalOutstanding)}</dd>
                </div>
                <div>
                  <dt>Received</dt>
                  <dd>{formatMoney((booking.packageAmount || 0) - (allocation.totalOutstanding || 0))}</dd>
                </div>
              </dl>
              {booking.reference ? (
                <FormField id="coord" label="Responsible coordinator">
                  <select id="coord" className="select-control" value={booking.coordinatorId || ''} onChange={(event) => portal.assignCoordinator({ bookingId: booking.id, coordinatorId: event.target.value })}>
                    <option value="">Choose</option>
                    {portal.state.users.filter((user) => user.status === 'Active').map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                  </select>
                </FormField>
              ) : null}
            </>
          ) : (
            <p className="muted">Payment details appear after the itinerary is locked.</p>
          )}
        </section>
      </div>
    </div>
  );
}

function blankItineraryItem(enquiry, booking, days) {
  const fallbackDate = booking?.startDate || enquiry.submitted?.departureDate || '';
  const firstDay = days[0];
  return {
    dayId: firstDay?.id || null,
    blockId: null,
    date: firstDay?.date || fallbackDate,
    dayTitle: firstDay?.title || '',
    period: 'Morning',
    time: '09:00',
    kind: 'activity',
    inclusion: 'included',
    title: '',
    detail: '',
  };
}

function flattenItineraryRows(days) {
  return days.flatMap((day, dayIndex) => (day.blocks || []).map((block, blockIndex) => ({
    id: `${day.id}-${block.id}`,
    search: `${day.title} ${day.date} ${block.title} ${block.detail} ${block.period} ${block.kind}`,
    sort: {
      day: `${String(dayIndex).padStart(3, '0')}-${block.period}-${block.time || '99:99'}-${String(blockIndex).padStart(3, '0')}`,
      date: day.date || '9999',
      title: block.title || '',
    },
    day,
    dayIndex,
    block,
  })));
}

function upsertItineraryItem(days, form) {
  const block = {
    id: form.blockId || `new-${Date.now()}`,
    period: form.period,
    time: form.time || '',
    title: String(form.title || '').trim(),
    detail: String(form.detail || '').trim(),
    kind: form.kind,
    inclusion: form.inclusion,
  };
  let next = days.map((day) => ({ ...day, blocks: [...(day.blocks || [])] }));
  if (form.blockId) {
    next = next.map((day) => ({
      ...day,
      blocks: day.blocks.filter((item) => item.id !== form.blockId),
    })).filter((day) => day.blocks.length > 0 || day.id === form.dayId);
  }
  const matchIndex = next.findIndex((day) => day.id === form.dayId || (form.date && day.date === form.date));
  if (matchIndex >= 0) {
    const day = next[matchIndex];
    next[matchIndex] = {
      ...day,
      date: form.date || day.date,
      title: form.dayTitle?.trim() || day.title,
      blocks: [...day.blocks.filter((item) => item.id !== block.id), block],
    };
  } else {
    next.push({
      id: `day-${Date.now()}`,
      dayNumber: next.length + 1,
      date: form.date || '',
      title: form.dayTitle?.trim() || 'Day plan',
      blocks: [block],
    });
  }
  return next
    .map((day, index) => ({ ...day, dayNumber: index + 1 }))
    .sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')))
    .map((day, index) => ({ ...day, dayNumber: index + 1 }));
}

function ItineraryPanel({ portal, enquiry, customer, booking, itinerary }) {
  const draft = draftRevision(itinerary);
  const locked = lockedRevision(itinerary);
  const shown = draft || locked;
  const editable = Boolean(draft && draft.sharingStatus !== 'Shared');
  const [days, setDays] = useState(shown?.days || []);
  const [notes, setNotes] = useState(shown?.notes || '');
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(null);
  const [share, setShare] = useState(false);
  const [lockOpen, setLockOpen] = useState(false);
  const [price, setPrice] = useState(String(shown?.packageAmount || booking?.packageAmount || ''));
  const [preview, setPreview] = useState(false);
  const [amendNote, setAmendNote] = useState('');
  useEffect(() => {
    setDays(shown?.days || []);
    setNotes(shown?.notes || '');
  }, [itinerary?.id, shown?.number, shown?.sharingStatus, shown?.locked]);
  if (!itinerary) {
    return <SectionCard title="Itinerary"><p>No itinerary yet.</p><button type="button" className="btn" onClick={() => setNotice(portal.startItinerary({ enquiryId: enquiry.id }).error || '')}>Start itinerary preparation</button><Banner>{notice}</Banner></SectionCard>;
  }

  const rows = flattenItineraryRows(days);
  const persistDays = (nextDays, successMessage) => {
    setDays(nextDays);
    if (!editable) {
      setNotice('This revision is locked for editing.');
      return false;
    }
    const result = portal.saveItineraryDraft({
      enquiryId: enquiry.id,
      days: nextDays.map((day, index) => ({ ...day, dayNumber: index + 1 })),
      notes,
    });
    setNotice(result.error || successMessage);
    return !result.error;
  };
  const openCreate = () => {
    setFormError('');
    setForm(blankItineraryItem(enquiry, booking, days));
  };
  const openEdit = (row) => {
    setFormError('');
    setForm({
      dayId: row.day.id,
      blockId: row.block.id,
      date: row.day.date || '',
      dayTitle: row.day.title || '',
      period: row.block.period || 'Morning',
      time: row.block.time || '',
      kind: row.block.kind || 'activity',
      inclusion: row.block.inclusion || 'included',
      title: row.block.title || '',
      detail: row.block.detail || '',
    });
  };
  const saveForm = () => {
    if (!String(form.title || '').trim()) {
      setFormError('Title is required.');
      return;
    }
    if (!form.date) {
      setFormError('Day date is required.');
      return;
    }
    if (!form.period) {
      setFormError('Period is required.');
      return;
    }
    const nextDays = upsertItineraryItem(days, form);
    if (persistDays(nextDays, form.blockId ? 'Itinerary item updated.' : 'Itinerary item added.')) {
      setForm(null);
      setFormError('');
    }
  };

  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard
        title={`Revision ${shown?.number || ''} · ${shown?.approvalStatus || ''}`}
        action={(
          <span className="inline-actions">
            <StatusPill value={shown?.sharingStatus} />
            {shown?.locked ? <StatusPill value="Locked" /> : <StatusPill value="Draft" />}
            {editable ? <button type="button" className="btn" onClick={openCreate}>Add item</button> : null}
          </span>
        )}
      >
        <FormField id="rev-notes" label="Revision notes">
          <TextInput id="rev-notes" value={notes} disabled={!editable} onChange={(event) => setNotes(event.target.value)} />
        </FormField>
        {rows.length === 0 ? (
          <p className="muted">No itinerary items yet.{editable ? ' Click Add item to create the first one.' : ''}</p>
        ) : (
          <DataTable
            searchPlaceholder="Search itinerary items"
            initialSort={{ key: 'day', dir: 1 }}
            rows={rows}
            columns={[
              { key: 'day', label: 'Day', sort: true, render: (row) => `Day ${row.dayIndex + 1}` },
              { key: 'date', label: 'Date', sort: true, render: (row) => formatDate(row.day.date) },
              { key: 'period', label: 'Period', render: (row) => row.block.period },
              { key: 'time', label: 'Time', render: (row) => row.block.time || '—' },
              { key: 'type', label: 'Type', render: (row) => BLOCK_KINDS.find((item) => item.value === row.block.kind)?.label || row.block.kind },
              { key: 'title', label: 'Title', sort: true, render: (row) => (
                <div>
                  <strong>{row.block.title}</strong>
                  {row.day.title ? <div className="muted">{row.day.title}</div> : null}
                </div>
              ) },
              { key: 'inclusion', label: 'Inclusion', render: (row) => INCLUSION_LABELS[row.block.inclusion] || row.block.inclusion },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => (
                  <span className="inline-actions">
                    {editable ? <IconButton icon="edit" label="Edit" onClick={() => openEdit(row)} /> : null}
                    {editable ? (
                      <IconButton
                        icon="trash"
                        label="Delete"
                        onClick={() => {
                          if (!window.confirm(`Delete “${row.block.title}”?`)) return;
                          const nextDays = days
                            .map((day) => (day.id === row.day.id ? { ...day, blocks: day.blocks.filter((block) => block.id !== row.block.id) } : day))
                            .filter((day) => day.blocks.length > 0)
                            .map((day, index) => ({ ...day, dayNumber: index + 1 }));
                          persistDays(nextDays, 'Itinerary item deleted.');
                        }}
                      />
                    ) : null}
                  </span>
                ),
              },
            ]}
          />
        )}
        <div className="inline-actions" style={{ marginTop: 14 }}>
          <button type="button" className="btn btn-ghost" disabled={!draft || draft.sharingStatus === 'Shared'} onClick={() => setShare(true)}>Share</button>
          <button type="button" className="btn btn-ghost" disabled={!draft || draft.sharingStatus !== 'Shared'} onClick={() => setNotice(portal.reviseItinerary({ enquiryId: enquiry.id, notes: amendNote || 'Customer feedback recorded.' }).error || '')}>New revision</button>
          <button type="button" className="btn" disabled={!draft || draft.sharingStatus !== 'Shared'} onClick={() => setLockOpen(true)}>Approve and lock</button>
          <button type="button" className="btn btn-ghost" disabled={Boolean(draft) || !locked} onClick={() => setNotice(portal.startAmendment({ enquiryId: enquiry.id, notes: amendNote || 'Amendment requested.' }).error || '')}>Initiate amendment</button>
          <button type="button" className="btn btn-ghost" onClick={() => setPreview(true)}>Preview PDF</button>
        </div>
        <FormField id="amend-note" label="Revision or amendment note"><TextInput id="amend-note" value={amendNote} onChange={(event) => setAmendNote(event.target.value)} /></FormField>
      </SectionCard>
      <SectionCard title="Revision history">
        {itinerary.revisions.map((rev) => <p key={rev.number}>Rev {rev.number} · {formatDateTime(rev.createdAt)} · {userById(portal.state, rev.modifiedBy)?.name || 'Team'} · {rev.notes} · <StatusPill value={rev.sharingStatus} /> <StatusPill value={rev.approvalStatus} /></p>)}
      </SectionCard>
      <ShareDialog open={share} title="Share itinerary" contacts={customer?.contacts || []} onClose={() => setShare(false)} onSubmit={(payload) => { const result = portal.shareItinerary({ enquiryId: enquiry.id, ...payload }); setNotice(result.error || 'Share recorded.'); if (result.ok) setShare(false); }} />
      <Modal open={lockOpen} title="Lock the agreed itinerary" onClose={() => setLockOpen(false)}>
        <FormField id="price" label="Agreed package price (whole group)" required><TextInput id="price" value={price} onChange={(event) => setPrice(event.target.value)} inputMode="numeric" /></FormField>
        <div className="modal-actions">
          <button type="button" className="btn" onClick={() => { const result = portal.approveAndLock({ enquiryId: enquiry.id, packageAmount: price, notes }); setNotice(result.error || 'Itinerary locked.'); if (result.ok) setLockOpen(false); }}>Lock itinerary</button>
        </div>
      </Modal>
      <Modal open={preview} wide title="Itinerary preview" onClose={() => setPreview(false)}>
        <ItineraryPreview customer={customer} booking={booking || { destination: enquiry.submitted?.destinations, startDate: enquiry.submitted?.departureDate, endDate: enquiry.submitted?.returnDate }} revision={{ ...shown, days }} />
        <div className="modal-actions no-print"><button type="button" className="btn" onClick={() => window.print()}>Print / save PDF</button></div>
      </Modal>
      <Modal open={Boolean(form)} title={form?.blockId ? 'Edit itinerary item' : 'Add itinerary item'} onClose={() => { setForm(null); setFormError(''); }}>
        {form ? (
          <>
            <Banner>{formError}</Banner>
            <div className="field-grid two">
              <FormField id="it-date" label="Day date" required>
                <input
                  id="it-date"
                  className="control"
                  type="date"
                  value={form.date}
                  onChange={(event) => {
                    const date = event.target.value;
                    const existing = days.find((day) => day.date === date);
                    setForm((current) => ({
                      ...current,
                      date,
                      dayId: existing?.id || null,
                      dayTitle: existing?.title || current.dayTitle,
                    }));
                  }}
                />
              </FormField>
              <FormField id="it-day-title" label="Day title">
                <TextInput id="it-day-title" value={form.dayTitle} onChange={(event) => setForm((current) => ({ ...current, dayTitle: event.target.value }))} placeholder="e.g. Arrival in Rome" />
              </FormField>
              <FormField id="it-period" label="Period" required>
                <select id="it-period" className="select-control" value={form.period} onChange={(event) => setForm((current) => ({ ...current, period: event.target.value }))}>
                  {PERIODS.map((item) => <option key={item}>{item}</option>)}
                </select>
              </FormField>
              <FormField id="it-time" label="Time">
                <input id="it-time" className="control" type="time" value={form.time} onChange={(event) => setForm((current) => ({ ...current, time: event.target.value }))} />
              </FormField>
              <FormField id="it-kind" label="Item type" required>
                <select id="it-kind" className="select-control" value={form.kind} onChange={(event) => setForm((current) => ({ ...current, kind: event.target.value }))}>
                  {BLOCK_KINDS.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                </select>
              </FormField>
              <FormField id="it-incl" label="Inclusion" required>
                <select id="it-incl" className="select-control" value={form.inclusion} onChange={(event) => setForm((current) => ({ ...current, inclusion: event.target.value }))}>
                  <option value="included">Included</option>
                  <option value="optional">Optional</option>
                  <option value="not_included">Not included</option>
                </select>
              </FormField>
              <FormField id="it-title" label="Title" required>
                <TextInput id="it-title" value={form.title} onChange={(event) => setForm((current) => ({ ...current, title: event.target.value }))} placeholder="e.g. Private transfer to hotel" />
              </FormField>
            </div>
            <FormField id="it-detail" label="Details">
              <TextArea id="it-detail" rows={3} value={form.detail} onChange={(event) => setForm((current) => ({ ...current, detail: event.target.value }))} placeholder="Optional notes for this item" />
            </FormField>
            <div className="modal-actions">
              <button type="button" className="btn btn-ghost" onClick={() => { setForm(null); setFormError(''); }}>Cancel</button>
              <button type="button" className="btn" onClick={saveForm}>{form.blockId ? 'Update item' : 'Save item'}</button>
            </div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function PaymentsPanel({ portal, enquiry, customer, booking, itinerary }) {
  const [notice, setNotice] = useState('');
  const [share, setShare] = useState(null);
  const [pay, setPay] = useState(null);
  const [preview, setPreview] = useState(false);
  const [doc, setDoc] = useState(null);
  if (!booking) return <SectionCard title="Payments"><p>Lock the itinerary to create the booking and the lock pack.</p></SectionCard>;
  const allocation = allocationFor(portal.state, booking);
  const revision = lockedRevision(itinerary);
  const invoices = portal.state.invoices.filter((item) => item.bookingId === booking.id);
  const receipts = portal.state.receipts.filter((item) => item.bookingId === booking.id);
  const transactions = portal.state.transactions.filter((item) => item.bookingId === booking.id);
  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard title="Booking lock pack" action={<span className="inline-actions"><button type="button" className="btn btn-ghost" onClick={() => setPreview(true)}>Preview</button><button type="button" className="btn" onClick={() => setShare({ kind: 'lock' })}>Share lock pack</button></span>}>
        <p>{booking.lockPackSharedAt ? `Shared ${formatDateTime(booking.lockPackSharedAt)}` : 'Not shared yet. The deposit cannot be requested until this pack and the terms are shared.'}</p>
        <p>Package {formatMoney(booking.packageAmount)} · <StatusPill value={booking.status} /></p>
      </SectionCard>
      <SectionCard title="Instalments">
        {allocation.instalments.map((inst) => (
          <p key={inst.key}>
            {inst.label} {inst.percent}% · expected {formatMoney(inst.expected)} · allocated {formatMoney(inst.allocated)} · carried in {formatMoney(inst.carriedIn)} · outstanding {formatMoney(inst.outstanding)} · <StatusPill value={inst.status} />
            {inst.request?.link ? <span className="muted"> · link {inst.request.link}</span> : null}
            <button type="button" className="btn btn-ghost" disabled={inst.status === 'Paid' || (inst.key === 'initial' && !booking.lockPackSharedAt) || (inst.key === 'second' && booking.visualization?.status !== 'Shared') || (inst.key === 'final' && booking.status !== 'Confirmed')} onClick={() => setShare({ kind: 'pay', key: inst.key })}>Request</button>
          </p>
        ))}
        <p>Received {formatMoney(allocation.totalReceived)} · Outstanding {formatMoney(allocation.totalOutstanding)}</p>
        <button type="button" className="btn" onClick={() => setPay({ amount: '', date: new Date().toISOString().slice(0, 10), method: 'UPI', reference: '', notes: '', coordinatorId: booking.coordinatorId || 'usr-henin' })}>Record payment</button>
      </SectionCard>
      <SectionCard title="Transactions">
        {transactions.map((tx) => <p key={tx.id}>{formatDate(tx.date)} · {formatMoney(tx.amount)} · {tx.method} · {tx.reference || 'No reference'} · {userById(portal.state, tx.recordedBy)?.name} · {tx.notes}</p>)}
        {transactions.length === 0 ? <p className="muted">No money recorded yet.</p> : null}
      </SectionCard>
      <SectionCard title="Invoices and receipts">
        {invoices.map((item) => <p key={item.id}><button type="button" className="btn btn-ghost" onClick={() => setDoc(item)}>{item.number}</button> · {formatDate(item.date)} · {formatMoney(item.amount)} · {booking.reference || booking.id}</p>)}
        {receipts.map((item) => <p key={item.id}><button type="button" className="btn btn-ghost" onClick={() => setDoc(item)}>{item.number}</button> · {formatDate(item.date)} · {formatMoney(item.amount)}</p>)}
      </SectionCard>
      <ShareDialog
        open={Boolean(share)}
        title={share?.kind === 'lock' ? 'Share lock pack' : 'Share payment request'}
        contacts={customer?.contacts || []}
        onClose={() => setShare(null)}
        onSubmit={(payload) => {
          const result = share.kind === 'lock'
            ? portal.shareLockPack({ bookingId: booking.id, ...payload })
            : portal.requestInstalment({ bookingId: booking.id, key: share.key, dueDate: new Date(Date.now() + 86400000 * 10).toISOString().slice(0, 10), ...payload });
          setNotice(result.error || 'Recorded. Sending the link does not mark the instalment paid.');
          if (result.ok) setShare(null);
        }}
      />
      <Modal open={Boolean(pay)} title="Record payment" onClose={() => setPay(null)}>
        {pay ? (
          <>
            <FormField id="amt" label="Amount received" required><TextInput id="amt" value={pay.amount} onChange={(event) => setPay({ ...pay, amount: event.target.value })} /></FormField>
            <FormField id="pdt" label="Payment date" required><input id="pdt" className="control" type="date" value={pay.date} onChange={(event) => setPay({ ...pay, date: event.target.value })} /></FormField>
            <FormField id="pm" label="Method"><select id="pm" className="select-control" value={pay.method} onChange={(event) => setPay({ ...pay, method: event.target.value })}>{PAYMENT_METHODS.map((item) => <option key={item}>{item}</option>)}</select></FormField>
            <FormField id="pref" label="Transaction reference"><TextInput id="pref" value={pay.reference} onChange={(event) => setPay({ ...pay, reference: event.target.value })} /></FormField>
            <FormField id="pnotes" label="Notes"><TextArea id="pnotes" value={pay.notes} onChange={(event) => setPay({ ...pay, notes: event.target.value })} /></FormField>
            {booking.status !== 'Confirmed' ? (
              <FormField id="pcoord" label="Coordinator (required if this payment settles the 50% deposit)">
                <select id="pcoord" className="select-control" value={pay.coordinatorId} onChange={(event) => setPay({ ...pay, coordinatorId: event.target.value })}>
                  {portal.state.users.filter((user) => user.status === 'Active').map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
                </select>
              </FormField>
            ) : null}
            <div className="modal-actions"><button type="button" className="btn" onClick={() => { const result = portal.recordPayment({ bookingId: booking.id, ...pay }); setNotice(result.error || 'Payment recorded and allocated.'); if (result.ok) setPay(null); }}>Save payment</button></div>
          </>
        ) : null}
      </Modal>
      <Modal open={preview} wide title="Lock pack" onClose={() => setPreview(false)}>
        {revision ? <LockPackPreview customer={customer} booking={booking} revision={revision} allocation={allocation} terms={portal.state.config.terms} photoClause={portal.state.config.photoConsentClause} /> : <p>Lock an approved revision first.</p>}
        <div className="modal-actions no-print"><button type="button" className="btn" onClick={() => window.print()}>Print / save PDF</button></div>
      </Modal>
      <Modal open={Boolean(doc)} title={doc?.number || ''} onClose={() => setDoc(null)}>
        {doc ? <article className="ticket"><p className="doc-kicker">{doc.kind}</p><h2>{doc.number}</h2><p>{customer?.familyName}</p><p>{booking.reference || booking.id}</p><p>{formatDate(doc.date)} · {formatMoney(doc.amount)}</p></article> : null}
      </Modal>
      {enquiry ? null : null}
    </div>
  );
}

function blankTaskForm(booking, assignee) {
  return {
    id: null,
    name: '',
    description: '',
    dueDate: '',
    category: 'Flight Booking',
    assignedTo: assignee || booking?.coordinatorId || '',
    estimatedCost: '',
    details: {},
  };
}

function formatTaskTimeWindow(details = {}) {
  if (!details.time) return '';
  const relation = details.timeRelation || 'Before';
  return `${relation} ${details.time}`;
}

function taskTypeSummary(task) {
  const details = task.details || {};
  const timeWindow = formatTaskTimeWindow(details);
  let base = '—';
  if (task.category === 'Flight Booking' || task.category === 'Transportation Booking') {
    base = [details.from, details.to].filter(Boolean).join(' → ') || '—';
  } else if (task.category === 'Hotel Booking') {
    base = details.hotelName || details.location || '—';
  } else if (task.category === 'Event Ticket') {
    base = details.eventName || details.location || '—';
  } else if (task.category === 'Food') {
    base = details.venue || details.location || '—';
  }
  if (base === '—' || !timeWindow) return base;
  return `${base} · ${timeWindow}`;
}

function TaskFormModal({ open, title, form, users, error, onChange, onDetailChange, onClose, onSave }) {
  const fields = TASK_TYPE_FIELDS[form.category] || [];
  return (
    <Modal open={open} title={title} onClose={onClose}>
      <Banner>{error}</Banner>
      <div className="field-grid two">
        <FormField id="task-title" label="Title" required>
          <TextInput id="task-title" value={form.name} onChange={(event) => onChange({ name: event.target.value })} placeholder="e.g. Book outbound flight" />
        </FormField>
        <FormField id="task-due" label="Complete by" required>
          <input id="task-due" className="control" type="date" value={form.dueDate} onChange={(event) => onChange({ dueDate: event.target.value })} />
        </FormField>
        <FormField id="task-type" label="Task type" required>
          <select
            id="task-type"
            className="select-control"
            value={form.category}
            onChange={(event) => onChange({ category: event.target.value, details: {} })}
          >
            {!TASK_CATEGORIES.includes(form.category) && form.category ? <option value={form.category}>{form.category}</option> : null}
            {TASK_CATEGORIES.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
        </FormField>
        <FormField id="task-assignee" label="Assigned user" required>
          <select id="task-assignee" className="select-control" value={form.assignedTo} onChange={(event) => onChange({ assignedTo: event.target.value })}>
            <option value="">Choose</option>
            {users.map((user) => <option key={user.id} value={user.id}>{user.name}</option>)}
          </select>
        </FormField>
        <FormField id="task-budget" label="Budget amount" required>
          <TextInput
            id="task-budget"
            value={form.estimatedCost}
            onChange={(event) => onChange({ estimatedCost: event.target.value })}
            inputMode="numeric"
            placeholder="e.g. 25000"
          />
        </FormField>
      </div>
      <FormField id="task-desc" label="Task description">
        <TextArea id="task-desc" rows={3} value={form.description} onChange={(event) => onChange({ description: event.target.value })} placeholder="Optional notes for the assignee" />
      </FormField>
      {fields.length ? (
        <div className="field-grid two task-type-fields">
          {fields.map((field) => (
            <FormField key={field.key} id={`task-${field.key}`} label={field.label} required={field.required}>
              {field.type === 'date' ? (
                <input id={`task-${field.key}`} className="control" type="date" value={form.details?.[field.key] || ''} onChange={(event) => onDetailChange(field.key, event.target.value)} />
              ) : field.type === 'timeRelation' ? (
                <select
                  id={`task-${field.key}`}
                  className="select-control"
                  value={form.details?.[field.key] || ''}
                  onChange={(event) => onDetailChange(field.key, event.target.value)}
                >
                  <option value="">Choose</option>
                  {TASK_TIME_RELATIONS.map((item) => <option key={item} value={item}>{item}</option>)}
                </select>
              ) : field.type === 'time' ? (
                <input id={`task-${field.key}`} className="control" type="time" value={form.details?.[field.key] || ''} onChange={(event) => onDetailChange(field.key, event.target.value)} />
              ) : (
                <TextInput id={`task-${field.key}`} value={form.details?.[field.key] || ''} onChange={(event) => onDetailChange(field.key, event.target.value)} />
              )}
            </FormField>
          ))}
        </div>
      ) : null}
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={onSave}>{form.id ? 'Update task' : 'Save task'}</button>
      </div>
    </Modal>
  );
}

function TasksPanel({ portal, booking }) {
  const [notice, setNotice] = useState('');
  const [formError, setFormError] = useState('');
  const [form, setForm] = useState(null);
  const defaultAssignee = booking?.coordinatorId || portal.state.session.userId || '';
  if (!booking?.reference) return <SectionCard title="Tasks"><p>Tasks can be created after the booking is confirmed.</p></SectionCard>;

  const tasks = portal.state.tasks.filter((task) => task.bookingId === booking.id && task.bookingProgress !== 'Cancelled');
  const users = portal.state.users.filter((user) => user.status === 'Active' || tasks.some((task) => task.assignedTo === user.id) || user.id === form?.assignedTo);
  const rows = tasks.map((task) => ({
    id: task.id,
    search: `${task.name} ${task.category} ${userById(portal.state, task.assignedTo)?.name || ''} ${task.taskStatus}`,
    sort: { due: task.dueDate || '9999', title: task.name, type: task.category },
    task,
  }));

  const openCreate = () => {
    setFormError('');
    setForm(blankTaskForm(booking, defaultAssignee));
  };
  const openEdit = (task) => {
    if (task.taskStatus === 'Done') {
      setNotice('Completed tasks cannot be modified.');
      return;
    }
    setFormError('');
    setForm({
      id: task.id,
      name: task.name || '',
      description: task.description || '',
      dueDate: task.dueDate || '',
      category: task.category || 'Flight Booking',
      assignedTo: task.assignedTo || defaultAssignee,
      estimatedCost: task.estimatedCost != null && task.estimatedCost !== '' ? String(task.estimatedCost) : '',
      details: { ...(task.details || {}) },
    });
  };
  const validateForm = (item) => {
    if (!String(item.name || '').trim()) return 'Title is required.';
    if (!item.dueDate) return 'Complete by date is required.';
    if (!item.category) return 'Task type is required.';
    if (!item.assignedTo) return 'Assigned user is required.';
    const budget = Number(String(item.estimatedCost || '').replace(/,/g, ''));
    if (!Number.isFinite(budget) || budget <= 0) return 'Enter a budget amount greater than zero.';
    const fields = TASK_TYPE_FIELDS[item.category] || [];
    const missing = fields.find((field) => field.required && !String(item.details?.[field.key] || '').trim());
    if (missing) return `${missing.label} is required for ${item.category}.`;
    const hasTime = String(item.details?.time || '').trim();
    const hasRelation = String(item.details?.timeRelation || '').trim();
    if (hasTime && !hasRelation) return 'Choose Before or After for the time window.';
    if (hasRelation && !hasTime) return 'Enter the time for the Before / After window.';
    return '';
  };
  const saveForm = () => {
    const message = validateForm(form);
    if (message) {
      setFormError(message);
      return;
    }
    const result = portal.saveBookingTasks({
      bookingId: booking.id,
      tasks: [{
        id: form.id || undefined,
        name: form.name.trim(),
        description: form.description,
        dueDate: form.dueDate,
        category: form.category,
        assignedTo: form.assignedTo,
        estimatedCost: Number(String(form.estimatedCost || '').replace(/,/g, '')),
        details: form.details || {},
      }],
    });
    if (result.error) {
      setFormError(result.error);
      return;
    }
    setForm(null);
    setFormError('');
    setNotice(form.id ? 'Task updated.' : 'Task added.');
  };

  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard
        title="Booking tasks"
        action={<button type="button" className="btn" onClick={openCreate}>Add task</button>}
      >
        {tasks.length === 0 ? (
          <p className="muted">No tasks yet. Click Add task to create the first one.</p>
        ) : (
          <DataTable
            searchPlaceholder="Search tasks"
            initialSort={{ key: 'due', dir: 1 }}
            rows={rows}
            columns={[
              { key: 'title', label: 'Title', sort: true, render: (row) => <Link to={`/admin/tasks/${row.task.id}`}>{row.task.name}</Link> },
              { key: 'type', label: 'Task type', sort: true, render: (row) => row.task.category },
              { key: 'detail', label: 'Details', render: (row) => taskTypeSummary(row.task) },
              { key: 'due', label: 'Complete by', sort: true, render: (row) => formatDate(row.task.dueDate) },
              { key: 'assignee', label: 'Assigned to', render: (row) => userById(portal.state, row.task.assignedTo)?.name || '—' },
              { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.task.taskStatus} /> },
              {
                key: 'actions',
                label: 'Actions',
                render: (row) => {
                  const locked = row.task.taskStatus === 'Done';
                  if (locked) return <span className="muted">Completed</span>;
                  return (
                    <span className="inline-actions">
                      <IconButton icon="edit" label="Edit" onClick={() => openEdit(row.task)} />
                      <IconButton
                        icon="trash"
                        label="Delete"
                        onClick={() => {
                          if (!window.confirm(`Delete task “${row.task.name}”?`)) return;
                          const result = portal.deleteBookingTask({ taskId: row.task.id });
                          setNotice(result.error || 'Task deleted.');
                        }}
                      />
                    </span>
                  );
                },
              },
            ]}
          />
        )}
      </SectionCard>
      {form ? (
        <TaskFormModal
          open
          title={form.id ? 'Edit task' : 'Add task'}
          form={form}
          users={users}
          error={formError}
          onChange={(patch) => setForm((current) => ({ ...current, ...patch }))}
          onDetailChange={(key, value) => setForm((current) => ({ ...current, details: { ...current.details, [key]: value } }))}
          onClose={() => { setForm(null); setFormError(''); }}
          onSave={saveForm}
        />
      ) : null}
    </div>
  );
}

function VisualizationPanel({ portal, booking, customer }) {
  const [notice, setNotice] = useState('');
  const [share, setShare] = useState(false);
  const [fileMeta, setFileMeta] = useState({
    fileName: booking?.visualization?.fileName || '',
    fileSize: booking?.visualization?.fileSize ?? null,
    fileType: booking?.visualization?.fileType || '',
  });
  useEffect(() => {
    setFileMeta({
      fileName: booking?.visualization?.fileName || '',
      fileSize: booking?.visualization?.fileSize ?? null,
      fileType: booking?.visualization?.fileType || '',
    });
  }, [booking?.id, booking?.visualization?.fileName, booking?.visualization?.fileSize, booking?.visualization?.fileType]);
  if (!booking?.reference) return <SectionCard title="Visualization"><p>Available once the booking is confirmed. It is a pre-travel video, not a film of the trip.</p></SectionCard>;
  const allocation = allocationFor(portal.state, booking);
  const second = allocation.instalments.find((item) => item.key === 'second');
  const hasFile = Boolean(fileMeta.fileName);
  return (
    <SectionCard title="Itinerary visualization">
      <Banner>{notice}</Banner>
      <p>Status <StatusPill value={booking.visualization.status} /> {booking.visualization.sharedAt ? `· shared ${formatDateTime(booking.visualization.sharedAt)}` : ''}</p>
      <FormField id="viz-file" label="Visualization file" required>
        <div className="file-drop-row">
          <label className={`file-drop${hasFile ? ' has-file' : ''}`} htmlFor="viz-file">
            <input
              id="viz-file"
              type="file"
              accept="video/*,.mp4,.mov,.m4v,.webm"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (!file) return;
                const next = { fileName: file.name, fileSize: file.size, fileType: file.type || '' };
                setFileMeta(next);
                const result = portal.saveVisualizationFile({ bookingId: booking.id, ...next });
                setNotice(result.error || `Selected ${file.name}. Ready to send by email.`);
                event.target.value = '';
              }}
            />
            <span className="file-drop-icon"><AdminIcon name="video" size={22} /></span>
            <span className="file-drop-copy">
              {hasFile ? (
                <>
                  <strong>{fileMeta.fileName}</strong>
                  <em>{[formatFileSize(fileMeta.fileSize), fileMeta.fileType].filter(Boolean).join(' · ') || 'Ready to send'}</em>
                </>
              ) : (
                <>
                  <strong>Choose a visualization file</strong>
                  <em>MP4, MOV, or WebM · click to browse</em>
                </>
              )}
            </span>
            <span className="file-drop-btn">{hasFile ? 'Change file' : 'Browse'}</span>
          </label>
          <button type="button" className="btn file-drop-send" disabled={!hasFile} onClick={() => setShare(true)}>Send by email</button>
        </div>
      </FormField>
      <p>Second instalment {formatMoney(second.expected)} · carried in {formatMoney(second.carriedIn)} · outstanding {formatMoney(second.outstanding)} · <StatusPill value={second.status} /></p>
      <p className="muted">Sending the email marks visualization as Shared and unlocks the second payment request. It does not mark the instalment paid.</p>
      <ShareDialog
        open={share}
        title="Send visualization by email"
        contacts={customer?.contacts || []}
        channels={['Email']}
        attachmentName={fileMeta.fileName}
        submitLabel="Send email"
        hint="This simulates sending the selected file as an email attachment, then marks the visualization as Shared."
        onClose={() => setShare(false)}
        onSubmit={(payload) => {
          const result = portal.shareVisualization({
            bookingId: booking.id,
            fileName: fileMeta.fileName,
            fileSize: fileMeta.fileSize,
            fileType: fileMeta.fileType,
            ...payload,
            channel: 'Email',
          });
          setNotice(result.error || `Email sent with attachment “${fileMeta.fileName}”. Marked as Shared.`);
          if (result.ok) setShare(false);
        }}
      />
    </SectionCard>
  );
}

function blankTipSectionForm() {
  return { heading: '', icon: '✦', items: '' };
}

function TipsPanel({ portal, booking, customer }) {
  const [notice, setNotice] = useState('');
  const [share, setShare] = useState(null);
  const [preview, setPreview] = useState(false);
  const [addAfterIndex, setAddAfterIndex] = useState(null);
  const [sectionForm, setSectionForm] = useState(blankTipSectionForm());
  const [sectionError, setSectionError] = useState('');
  if (!booking?.reference) return <SectionCard title="Travel tips"><p>Available on a confirmed booking.</p></SectionCard>;
  const templates = portal.state.travelTipsTemplates.filter((item) => item.status === 'Active');
  const content = booking.tips.content;
  const generate = (templateId) => {
    const template = portal.state.travelTipsTemplates.find((item) => item.id === templateId) || tipsForCountry(booking.destination);
    if (!template) return setNotice('No active template for this destination.');
    const next = materialiseTips(template, booking, customer);
    setNotice(portal.saveTips({ bookingId: booking.id, templateId: template.id, content: next, status: 'Generated' }).error || 'Pack generated. You can edit the lines before sharing.');
  };
  const openAddSection = (afterIndex) => {
    setAddAfterIndex(afterIndex);
    setSectionForm(blankTipSectionForm());
    setSectionError('');
  };
  const saveNewSection = () => {
    const heading = String(sectionForm.heading || '').trim();
    if (!heading) {
      setSectionError('Enter a section title.');
      return;
    }
    if (!content) return;
    const items = String(sectionForm.items || '').split('\n').map((line) => line.trim()).filter(Boolean);
    const icon = sectionForm.icon || defaultTipIcon(heading);
    const nextSection = { heading, icon, items };
    const sections = [...content.sections];
    sections.splice(addAfterIndex + 1, 0, nextSection);
    const result = portal.saveTips({ bookingId: booking.id, templateId: booking.tips.templateId, content: { ...content, sections }, status: 'Generated' });
    if (result.error) {
      setSectionError(result.error);
      return;
    }
    setNotice(`"${heading}" added to the tips pack.`);
    setAddAfterIndex(null);
    setSectionForm(blankTipSectionForm());
    setSectionError('');
  };
  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard title="Travel tips pack">
        <p>Status <StatusPill value={booking.tips.status || 'Draft'} /></p>
        <FormField id="tpl" label="Template">
          <select id="tpl" className="select-control" value={booking.tips.templateId || ''} onChange={(event) => generate(event.target.value)}>
            <option value="">Choose a destination template</option>
            {templates.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>
        </FormField>
        {content ? content.sections.map((section, index) => (
          <div key={`${section.heading}-${index}`}>
            <div className="day-card tip-section-card">
              <div className="card-head">
                <strong>{section.heading || `Section ${index + 1}`}</strong>
                <IconButton
                  icon="trash"
                  label="Remove section"
                  onClick={() => {
                    const sections = content.sections.filter((_, itemIndex) => itemIndex !== index);
                    const result = portal.saveTips({ bookingId: booking.id, templateId: booking.tips.templateId, content: { ...content, sections }, status: 'Generated' });
                    setNotice(result.error || `"${section.heading || 'Section'}" removed from the tips pack.`);
                  }}
                />
              </div>
              <div className="stack">
                <FormField id={`sec-icon-${index}`} label="Icon">
                  <select
                    id={`sec-icon-${index}`}
                    className="select-control"
                    value={section.icon || defaultTipIcon(section.heading)}
                    onChange={(event) => {
                      const sections = content.sections.map((item, itemIndex) => itemIndex === index ? { ...item, icon: event.target.value } : item);
                      portal.saveTips({ bookingId: booking.id, templateId: booking.tips.templateId, content: { ...content, sections }, status: 'Generated' });
                    }}
                  >
                    {TIP_SECTION_ICONS.map((option) => (
                      <option key={option.emoji} value={option.emoji}>{option.emoji} {option.label}</option>
                    ))}
                  </select>
                </FormField>
                <FormField id={`sec-${index}`} label="Tip lines">
                  <TextArea id={`sec-${index}`} rows={3} value={section.items.join('\n')} onChange={(event) => {
                    const sections = content.sections.map((item, itemIndex) => itemIndex === index ? { ...item, items: event.target.value.split('\n') } : item);
                    portal.saveTips({ bookingId: booking.id, templateId: booking.tips.templateId, content: { ...content, sections }, status: 'Generated' });
                  }} />
                </FormField>
              </div>
            </div>
            <div className="inline-actions tip-section-add">
              <IconButton icon="plus" label="Add section below" onClick={() => openAddSection(index)} />
            </div>
          </div>
        )) : <p className="muted">Choose a template to fill the family name, dates and booking reference.</p>}
        <div className="inline-actions">
          <button type="button" className="btn btn-ghost" disabled={!content} onClick={() => setPreview(true)}>Preview PDF</button>
          <button type="button" className="btn" disabled={!content} onClick={() => setShare('tips')}>Share tips</button>
        </div>
      </SectionCard>
      <SectionCard title="Pre-departure checklist" action={<button type="button" className="btn" onClick={() => setShare('check')}>Share checklist</button>}>
        {booking.checklist.map((item) => (
          <label key={item.id} className="check-row">
            <input type="checkbox" checked={item.done} onChange={(event) => portal.toggleChecklist({ bookingId: booking.id, itemId: item.id, done: event.target.checked })} />
            <span>{item.category}: {item.label}</span>
          </label>
        ))}
      </SectionCard>
      <ShareDialog open={Boolean(share)} title={share === 'tips' ? 'Share travel tips' : 'Share checklist'} contacts={customer?.contacts || []} onClose={() => setShare(null)} onSubmit={(payload) => {
        const result = share === 'tips' ? portal.shareTips({ bookingId: booking.id, ...payload }) : portal.shareChecklist({ bookingId: booking.id, ...payload });
        setNotice(result.error || 'Share recorded.');
        if (result.ok) setShare(null);
      }} />
      <Modal open={preview} wide title="Travel tips preview" onClose={() => setPreview(false)}>
        <TipsPreview content={content} />
        <div className="modal-actions no-print"><button type="button" className="btn" onClick={() => window.print()}>Print / save PDF</button></div>
      </Modal>
      <Modal
        open={addAfterIndex !== null}
        title="Add tips section"
        onClose={() => {
          setAddAfterIndex(null);
          setSectionError('');
        }}
      >
        <div className="stack">
          <Banner>{sectionError}</Banner>
          <FormField id="new-sec-heading" label="Section title">
            <TextInput
              id="new-sec-heading"
              value={sectionForm.heading}
              onChange={(event) => setSectionForm((prev) => ({ ...prev, heading: event.target.value }))}
              placeholder="e.g. Local transport"
            />
          </FormField>
          <FormField id="new-sec-icon" label="Icon">
            <select
              id="new-sec-icon"
              className="select-control"
              value={sectionForm.icon}
              onChange={(event) => setSectionForm((prev) => ({ ...prev, icon: event.target.value }))}
            >
              {TIP_SECTION_ICONS.map((option) => (
                <option key={option.emoji} value={option.emoji}>{option.emoji} {option.label}</option>
              ))}
            </select>
          </FormField>
          <FormField id="new-sec-items" label="Tip lines">
            <TextArea
              id="new-sec-items"
              rows={4}
              value={sectionForm.items}
              onChange={(event) => setSectionForm((prev) => ({ ...prev, items: event.target.value }))}
              placeholder="One tip per line"
            />
          </FormField>
          <div className="modal-actions">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setAddAfterIndex(null);
                setSectionError('');
              }}
            >
              Cancel
            </button>
            <button type="button" className="btn" onClick={saveNewSection}>Add section</button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

function blankDocForm(booking) {
  return {
    name: '',
    description: '',
    type: 'Flight',
    taskId: '',
    travelDate: booking.startDate,
    travellerIds: ['all'],
    supplierRef: '',
    fileName: '',
    fileSize: null,
    fileType: '',
    fileData: '',
  };
}

async function pickDocumentFile(file) {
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

function FilesPanel({ portal, booking }) {
  const [notice, setNotice] = useState('');
  const [filter, setFilter] = useState('All');
  const [form, setForm] = useState(null);
  const [replaceForm, setReplaceForm] = useState(null);
  const [preview, setPreview] = useState(null);
  const [busy, setBusy] = useState(false);
  if (!booking) return <SectionCard title="Document repo"><p>Supporting files are stored against a booking so you can share one customer repo link later.</p></SectionCard>;
  const docs = portal.state.documents.filter((doc) => doc.bookingId === booking.id && doc.status !== 'Replaced' && (filter === 'All' || doc.type === filter));
  const tasks = portal.state.tasks.filter((task) => task.bookingId === booking.id);
  const repoPath = customerRepoPath(booking.id);
  const repoUrl = customerRepoUrl(booking.id);

  const copyRepoLink = async () => {
    try {
      await navigator.clipboard.writeText(repoUrl);
      setNotice('Customer repo link copied. Files in this repo are available on that link.');
    } catch {
      setNotice(`Customer repo link: ${repoUrl}`);
    }
  };

  const saveUpload = () => {
    const result = portal.addDocument({ bookingId: booking.id, ...form });
    setNotice(result.error || 'Saved to the document repo. It is available on the customer repo link.');
    if (result.ok) setForm(null);
  };

  const saveReplace = () => {
    const result = portal.replaceDocument({ id: replaceForm.id, ...replaceForm });
    setNotice(result.error || 'Replacement saved to the document repo.');
    if (result.ok) setReplaceForm(null);
  };

  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard
        title="Trip document repo"
        action={(
          <div className="inline-actions">
            <button type="button" className="btn btn-ghost" onClick={copyRepoLink}>Copy repo link</button>
            <Link className="btn btn-ghost" to={repoPath} target="_blank" rel="noreferrer">Open customer repo</Link>
            <button type="button" className="btn" onClick={() => setForm(blankDocForm(booking))}>Upload file</button>
          </div>
        )}
      >
        <p>Central store for supporting documents on this booking. Upload the real file with a clear title and description, then share the customer repo link.</p>
        <p className="muted">{docs.length} file{docs.length === 1 ? '' : 's'} in repo · max {formatFileSize(DOC_FILE_MAX_BYTES)} per upload</p>
      </SectionCard>
      <div className="filters">
        {['All', ...DOC_TYPES].map((item) => <button key={item} type="button" className={`tab ${filter === item ? 'active' : ''}`} onClick={() => setFilter(item)}>{item === 'All' ? 'All documents' : item}</button>)}
      </div>
      {docs.map((doc) => {
        const fromTask = doc.source === 'task';
        const linkedTask = fromTask && doc.taskId ? portal.state.tasks.find((item) => item.id === doc.taskId) : null;
        return (
          <article key={doc.id} className={`card${fromTask ? ' doc-from-task' : ''}`}>
            <header className="card-head">
              <h2>{doc.name}</h2>
              <div className="inline-actions">
                {fromTask ? <StatusPill value="From Tasks" /> : null}
                <StatusPill value={doc.status} />
              </div>
            </header>
            {doc.description ? <p>{doc.description}</p> : <p className="muted">No description yet.</p>}
            {fromTask ? (
              <p className="muted">
                Locked · added from Booking tasks
                {linkedTask ? <> · <Link to={`/admin/tasks/${linkedTask.id}`}>{linkedTask.name}</Link></> : null}
              </p>
            ) : null}
            <p>{doc.type} · {formatDate(doc.travelDate)} · {doc.travellerIds.includes('all') ? 'All travellers' : 'Selected travellers'} · uploaded {formatDateTime(doc.uploadedAt)} by {userById(portal.state, doc.uploadedBy)?.name}</p>
            <p className="muted">{doc.fileName || 'No file name'}{[formatFileSize(doc.fileSize), doc.fileType].filter(Boolean).map((part) => ` · ${part}`).join('')}{doc.supplierRef ? ` · Ref ${doc.supplierRef}` : ''}{doc.fileData ? '' : ' · sample record (re-upload to attach a downloadable file)'}</p>
            <div className="inline-actions">
              <button type="button" className="btn btn-ghost" onClick={() => setPreview(doc)}>Preview</button>
              {doc.fileData ? <a className="btn btn-ghost" href={doc.fileData} download={doc.fileName || `${doc.name}.bin`}>Download</a> : null}
              {!fromTask ? (
                <>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    onClick={() => setReplaceForm({
                      id: doc.id,
                      name: doc.name,
                      description: doc.description || '',
                      fileName: '',
                      fileSize: null,
                      fileType: '',
                      fileData: '',
                    })}
                  >
                    Replace file
                  </button>
                  <button type="button" className="btn btn-ghost" onClick={() => { if (window.confirm('Remove this document from the repo?')) portal.removeDocument({ id: doc.id }); }}>Remove</button>
                </>
              ) : null}
            </div>
          </article>
        );
      })}
      {docs.length === 0 ? <p className="muted">No documents in this filter. Upload the first supporting file to start the repo.</p> : null}
      <Modal open={Boolean(form)} title="Upload supporting file" onClose={() => !busy && setForm(null)}>
        {form ? (
          <>
            <FormField id="dn" label="Title" required><TextInput id="dn" value={form.name} onChange={(event) => setForm({ ...form, name: event.target.value })} placeholder="e.g. Outbound flight tickets" /></FormField>
            <FormField id="ddesc" label="Description" required><TextArea id="ddesc" value={form.description} onChange={(event) => setForm({ ...form, description: event.target.value })} placeholder="What this file is and who it is for" /></FormField>
            <FormField id="dfile" label="File" required>
              <label className={`file-drop${form.fileName ? ' has-file' : ''}`} htmlFor="doc-upload-file">
                <input
                  id="doc-upload-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf"
                  disabled={busy}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    setBusy(true);
                    const picked = await pickDocumentFile(file);
                    setBusy(false);
                    event.target.value = '';
                    if (picked.error) {
                      setNotice(picked.error);
                      return;
                    }
                    setForm((current) => ({
                      ...current,
                      ...picked,
                      name: current.name || file.name.replace(/\.[^.]+$/, '').replace(/[-_]+/g, ' '),
                    }));
                  }}
                />
                <span className="file-drop-icon"><AdminIcon name="files" size={22} /></span>
                <span className="file-drop-copy">
                  {form.fileName ? (
                    <>
                      <strong>{form.fileName}</strong>
                      <em>{[formatFileSize(form.fileSize), form.fileType].filter(Boolean).join(' · ') || 'Ready to save'}</em>
                    </>
                  ) : (
                    <>
                      <strong>Choose a supporting file</strong>
                      <em>PDF, image, or Office file · up to 2 MB</em>
                    </>
                  )}
                </span>
                <span className="file-drop-btn">{form.fileName ? 'Change file' : 'Browse'}</span>
              </label>
            </FormField>
            <FormField id="dt" label="Type"><select id="dt" className="select-control" value={form.type} onChange={(event) => setForm({ ...form, type: event.target.value })}>{DOC_TYPES.map((item) => <option key={item}>{item}</option>)}</select></FormField>
            <FormField id="dtask" label="Related task">
              <select id="dtask" className="select-control" value={form.taskId} onChange={(event) => setForm({ ...form, taskId: event.target.value })}>
                <option value="">None</option>
                {tasks.map((task) => <option key={task.id} value={task.id}>{task.name}</option>)}
              </select>
            </FormField>
            <FormField id="ddate" label="Travel date"><input id="ddate" className="control" type="date" value={form.travelDate} onChange={(event) => setForm({ ...form, travelDate: event.target.value })} /></FormField>
            <FormField id="dref" label="Supplier reference"><TextInput id="dref" value={form.supplierRef} onChange={(event) => setForm({ ...form, supplierRef: event.target.value })} /></FormField>
            <fieldset className="check-list">
              <legend>Travellers</legend>
              <label><input type="checkbox" checked={form.travellerIds.includes('all')} onChange={(event) => setForm({ ...form, travellerIds: event.target.checked ? ['all'] : [] })} /> All travellers</label>
              {booking.travellers.map((traveller) => (
                <label key={traveller.id}><input type="checkbox" disabled={form.travellerIds.includes('all')} checked={form.travellerIds.includes(traveller.id)} onChange={(event) => setForm({ ...form, travellerIds: event.target.checked ? [...form.travellerIds.filter((id) => id !== 'all'), traveller.id] : form.travellerIds.filter((id) => id !== traveller.id) })} /> {traveller.name}</label>
              ))}
            </fieldset>
            <div className="modal-actions">
              <button type="button" className="btn" disabled={busy || !form.fileData || !form.name.trim() || !form.description.trim()} onClick={saveUpload}>Save to repo</button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={Boolean(replaceForm)} title="Replace supporting file" onClose={() => !busy && setReplaceForm(null)}>
        {replaceForm ? (
          <>
            <FormField id="rn" label="Title" required><TextInput id="rn" value={replaceForm.name} onChange={(event) => setReplaceForm({ ...replaceForm, name: event.target.value })} /></FormField>
            <FormField id="rdesc" label="Description"><TextArea id="rdesc" value={replaceForm.description} onChange={(event) => setReplaceForm({ ...replaceForm, description: event.target.value })} /></FormField>
            <FormField id="rfile" label="Replacement file" required>
              <label className={`file-drop${replaceForm.fileName ? ' has-file' : ''}`} htmlFor="doc-replace-file">
                <input
                  id="doc-replace-file"
                  type="file"
                  accept=".pdf,.png,.jpg,.jpeg,.webp,.doc,.docx,.xls,.xlsx,image/*,application/pdf"
                  disabled={busy}
                  onChange={async (event) => {
                    const file = event.target.files?.[0];
                    setBusy(true);
                    const picked = await pickDocumentFile(file);
                    setBusy(false);
                    event.target.value = '';
                    if (picked.error) {
                      setNotice(picked.error);
                      return;
                    }
                    setReplaceForm((current) => ({ ...current, ...picked }));
                  }}
                />
                <span className="file-drop-icon"><AdminIcon name="files" size={22} /></span>
                <span className="file-drop-copy">
                  {replaceForm.fileName ? (
                    <>
                      <strong>{replaceForm.fileName}</strong>
                      <em>{[formatFileSize(replaceForm.fileSize), replaceForm.fileType].filter(Boolean).join(' · ') || 'Ready to save'}</em>
                    </>
                  ) : (
                    <>
                      <strong>Choose the replacement file</strong>
                      <em>PDF, image, or Office file · up to 2 MB</em>
                    </>
                  )}
                </span>
                <span className="file-drop-btn">{replaceForm.fileName ? 'Change file' : 'Browse'}</span>
              </label>
            </FormField>
            <div className="modal-actions">
              <button type="button" className="btn" disabled={busy || !replaceForm.fileData || !replaceForm.name.trim()} onClick={saveReplace}>Save replacement</button>
            </div>
          </>
        ) : null}
      </Modal>
      <Modal open={Boolean(preview)} title="Document preview" onClose={() => setPreview(null)}>
        {preview ? <TicketCard doc={preview} travellers={booking.travellers} /> : null}
      </Modal>
    </div>
  );
}

function WalletPanel({ portal, booking }) {
  const [notice, setNotice] = useState('');
  const [reminder, setReminder] = useState(null);
  if (!booking?.reference) return <SectionCard title="Travel Wallet"><p>The wallet is prepared after the booking is confirmed.</p></SectionCard>;
  const release = releaseFor(portal.state, booking);
  const reminders = portal.state.reminders.filter((item) => item.bookingId === booking.id);
  const openTasks = portal.state.tasks.filter((task) => task.bookingId === booking.id && task.bookingProgress !== 'Cancelled' && task.taskStatus !== 'Done');
  const releaseTone = booking.releasedAt || release.canRelease ? 'ready' : 'hold';
  const outstanding = release.allocation?.totalOutstanding || 0;
  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard title="Release">
        <div className={`release-panel release-${releaseTone}`}>
          <div className="release-panel-head">
            <div>
              <p className="release-kicker">{booking.releasedAt ? 'Wallet status' : release.canRelease ? 'Ready to release' : 'Release blocked'}</p>
              <StatusPill value={release.status} />
            </div>
            <p className="release-summary">
              {booking.releasedAt
                ? `Released ${formatDateTime(booking.releasedAt)} by ${userById(portal.state, booking.releasedBy)?.name || '—'}.`
                : release.canRelease
                  ? 'Payment and booking tasks are clear. You can release the wallet and tickets.'
                  : 'Clear the gates below before releasing the wallet and tickets to the customer.'}
            </p>
          </div>

          <div className="release-gates">
            <article className={`release-gate ${release.paymentOk ? 'is-ok' : 'is-blocked'}`}>
              <span className="release-gate-icon"><AdminIcon name={release.paymentOk ? 'tasks' : 'pay'} size={18} /></span>
              <div>
                <strong>Payment</strong>
                <p>{release.paymentOk ? 'Fully settled' : `${formatMoney(outstanding)} still outstanding`}</p>
              </div>
              <span className="release-gate-flag">{release.paymentOk ? 'Clear' : 'Required'}</span>
            </article>
            <article className={`release-gate ${release.tasksOk ? 'is-ok' : 'is-blocked'}`}>
              <span className="release-gate-icon"><AdminIcon name="tasks" size={18} /></span>
              <div>
                <strong>Booking tasks</strong>
                <p>
                  {release.tasksOk
                    ? 'All active tasks are Done'
                    : openTasks.length
                      ? `${openTasks.length} task${openTasks.length === 1 ? '' : 's'} still open`
                      : 'Create and complete booking tasks'}
                </p>
              </div>
              <span className="release-gate-flag">{release.tasksOk ? 'Clear' : 'Required'}</span>
            </article>
            <article className={`release-gate ${release.missing.length ? 'is-warn' : 'is-ok'}`}>
              <span className="release-gate-icon"><AdminIcon name="files" size={18} /></span>
              <div>
                <strong>Supporting files</strong>
                <p>
                  {release.missing.length
                    ? `${release.missing.length} task file${release.missing.length === 1 ? '' : 's'} still missing`
                    : 'Expected task files are in the repo'}
                </p>
              </div>
              <span className="release-gate-flag">{release.missing.length ? 'Review' : 'Clear'}</span>
            </article>
          </div>

          {release.missing.length ? (
            <div className="release-missing">
              <div className="release-missing-head">
                <strong>Missing documents</strong>
                <Link to={tripTabPath(booking.enquiryId, 'Trip files')}>Open Files</Link>
              </div>
              <ul className="release-missing-list">
                {release.missing.map(({ task, type }) => (
                  <li key={task.id}>
                    <span className="chip-soft">{type}</span>
                    <Link to={`/admin/tasks/${task.id}`}>{task.name}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ) : (
            <p className="release-note-ok">No missing task documents from the current booking tasks.</p>
          )}

          <p className="release-note">Payment and active tasks are mandatory for release. Supporting files live in the Files repo and are shared on the customer repo link.</p>

          <div className="inline-actions">
            <button type="button" className="btn" disabled={!release.canRelease} onClick={() => setNotice(portal.releaseWallet({ bookingId: booking.id }).error || 'Wallet and tickets released together.')}>Release wallet and tickets</button>
            {booking.releasedAt
              ? <Link className="btn btn-ghost" to={`/wallet/${booking.id}`} target="_blank" rel="noreferrer">Open customer wallet</Link>
              : <Link className="btn btn-ghost" to={`/wallet/${booking.id}`} target="_blank" rel="noreferrer">Preview held wallet</Link>}
            {!release.tasksOk ? <Link className="btn btn-ghost" to={tripTabPath(booking.enquiryId, 'Tasks')}>Review tasks</Link> : null}
          </div>
        </div>
      </SectionCard>
      <SectionCard title="Day-of reminders" action={<button type="button" className="btn" onClick={() => setReminder({ bookingId: booking.id, title: '', travelDate: booking.startDate, time: '09:00', bookingRef: '', relatedTicket: '', description: '', travellerIds: ['all'] })}>Add reminder</button>}>
        {reminders.map((item) => <p key={item.id}>{formatDate(item.travelDate)} {item.time} · {item.title} · {item.status} <button type="button" className="btn btn-ghost" onClick={() => setReminder(item)}>Edit</button></p>)}
        <p className="muted">These are simulated. Nothing is scheduled to send.</p>
      </SectionCard>
      {!booking.tripCompletedAt && booking.releasedAt ? <button type="button" className="btn" onClick={() => setNotice(portal.completeTrip({ bookingId: booking.id }).error || 'Trip completed and the gift task was created.')}>Mark trip completed</button> : null}
      <Modal open={Boolean(reminder)} title="Reminder" onClose={() => setReminder(null)}>
        {reminder ? (
          <>
            <FormField id="rt" label="Title" required><TextInput id="rt" value={reminder.title} onChange={(event) => setReminder({ ...reminder, title: event.target.value })} /></FormField>
            <FormField id="rd" label="Travel date" required><input id="rd" className="control" type="date" value={reminder.travelDate} onChange={(event) => setReminder({ ...reminder, travelDate: event.target.value })} /></FormField>
            <FormField id="rh" label="Time"><TextInput id="rh" value={reminder.time || ''} onChange={(event) => setReminder({ ...reminder, time: event.target.value })} /></FormField>
            <FormField id="rr" label="Booking reference"><TextInput id="rr" value={reminder.bookingRef || ''} onChange={(event) => setReminder({ ...reminder, bookingRef: event.target.value })} /></FormField>
            <FormField id="rdesc" label="Description"><TextArea id="rdesc" value={reminder.description || ''} onChange={(event) => setReminder({ ...reminder, description: event.target.value })} /></FormField>
            <div className="modal-actions"><button type="button" className="btn" onClick={() => { const result = portal.saveReminder({ ...reminder, bookingId: booking.id }); setNotice(result.error || ''); if (result.ok) setReminder(null); }}>Save reminder</button></div>
          </>
        ) : null}
      </Modal>
    </div>
  );
}

function GiftPanel({ portal, booking, customer }) {
  const [notice, setNotice] = useState('');
  const [thanksOpen, setThanksOpen] = useState(false);
  const gift = booking ? giftForBooking(portal.state, booking.id) : null;
  const [draft, setDraft] = useState(() => ({
    stage: gift?.stage || 'Not Started',
    notes: gift?.notes || '',
  }));

  useEffect(() => {
    if (!gift) return;
    setDraft({ stage: gift.stage || 'Not Started', notes: gift.notes || '' });
  }, [gift?.id, gift?.stage, gift?.notes]);

  if (!booking) return <SectionCard title="Gift"><p>No booking yet.</p></SectionCard>;
  if (!gift) {
    return (
      <SectionCard title="Gift">
        <Banner>{notice}</Banner>
        <p>The gift task is created only after the trip is marked completed.</p>
        <button type="button" className="btn" disabled={!booking.releasedAt || booking.tripCompletedAt} onClick={() => setNotice(portal.completeTrip({ bookingId: booking.id }).error || '')}>Mark trip completed</button>
      </SectionCard>
    );
  }

  const dirty = draft.stage !== (gift.stage || 'Not Started') || draft.notes !== (gift.notes || '');
  const save = () => {
    const result = portal.updateGift({ id: gift.id, ...gift, stage: draft.stage, notes: draft.notes, photos: gift.photos });
    setNotice(result.error || 'Gift details saved.');
  };

  return (
    <div className="stack">
      <Banner>{notice}</Banner>
      <SectionCard title="Trip gift preparation">
        <FormField id="stage" label="Stage">
          <select id="stage" className="select-control" value={draft.stage} onChange={(event) => setDraft((current) => ({ ...current, stage: event.target.value }))}>
            {GIFT_STAGES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </FormField>
        <FormField id="gdesc" label="Description">
          <TextArea id="gdesc" value={draft.notes} onChange={(event) => setDraft((current) => ({ ...current, notes: event.target.value }))} />
        </FormField>
        <div className="inline-actions">
          <button type="button" className="btn" disabled={!dirty} onClick={save}>Save</button>
          <button type="button" className="btn btn-ghost" onClick={() => setThanksOpen(true)}>Send a thanks note</button>
        </div>
      </SectionCard>
      <SectionCard title="Stage history">
        {gift.stageLog.length === 0 ? <p className="muted">No stage changes yet.</p> : null}
        {gift.stageLog.map((entry) => <p key={`${entry.stage}${entry.at}`}>{formatDateTime(entry.at)} · {entry.stage} {entry.note}</p>)}
      </SectionCard>
      <ShareDialog
        open={thanksOpen}
        title="Send a thanks note"
        contacts={customer?.contacts || []}
        submitLabel="Record thanks note"
        hint="Records the thanks note for now. Review and referral details can be added here later."
        onClose={() => setThanksOpen(false)}
        onSubmit={(payload) => {
          const result = portal.recordShare({
            bookingId: booking.id,
            ...payload,
            summary: 'Thanks note sent',
            subject: 'Thank you for travelling with Roam To Revel',
          });
          setNotice(result.error || 'Thanks note recorded.');
          if (result.ok) setThanksOpen(false);
        }}
      />
    </div>
  );
}

function CommsPanel({ state, enquiry, booking }) {
  const items = commsFor(state, { enquiryId: enquiry.id, bookingId: booking?.id });
  return (
    <Timeline
      items={items.map((item) => ({
        id: item.id,
        title: `${item.summary} · ${item.channel}`,
        meta: `${formatDateTime(item.at)} · ${(item.recipients || []).map((person) => person.name).join(', ')} · ${userById(state, item.sentBy)?.name || ''} · ${item.deliveryStatus}`,
        detail: item.subject,
      }))}
    />
  );
}

function ActivityPanel({ state, enquiry, booking }) {
  const items = activityFor(state, { enquiryId: enquiry.id, bookingId: booking?.id });
  return (
    <Timeline
      items={items.map((item) => ({
        id: item.id,
        title: item.description,
        meta: `${formatDateTime(item.at)} · ${userById(state, item.userId)?.name || 'Team'}${item.reference ? ` · ${item.reference}` : ''}`,
      }))}
    />
  );
}
