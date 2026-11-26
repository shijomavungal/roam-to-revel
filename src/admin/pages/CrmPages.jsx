import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { TextInput } from '../../components/TextInput/TextInput';
import { TextArea } from '../../components/TextArea/TextArea';
import { CUSTOMER_STATUSES, ENQUIRY_STATUSES, PHOTO_CONSENT } from '../lib/constants';
import { formatDate, formatDateTime, formatMoney } from '../lib/format';
import { describeRule } from '../lib/referralPoints';
import { enquiryNo } from '../lib/identifiers';
import { activePointRule, activityFor, bookingForEnquiry, customerStats, referrerStats } from '../lib/selectors';
import { usePortal } from '../store/portalStore';
import { Banner, ConfirmDialog, DataTable, IconButton, Modal, PageHeader, SectionCard, StatusPill } from '../components/ui';

function useNotice() {
  const [notice, setNotice] = useState('');
  return { notice, setNotice, clear: () => setNotice('') };
}

export function UsersPage() {
  const { state, saveUser, deleteUser } = usePortal();
  const [editing, setEditing] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const { notice, setNotice } = useNotice();
  const rows = state.users.map((user) => ({
    id: user.id,
    search: `${user.name} ${user.email} ${user.mobile} ${user.status}`,
    sort: { name: user.name.toLowerCase(), status: user.status },
    user,
  }));
  return (
    <div className="stack">
      <PageHeader title="Users" lede="Passwords are never shown in the list." actions={<button type="button" className="btn" onClick={() => setEditing({})}>Add user</button>} />
      <Banner>{notice}</Banner>
      <DataTable
        rows={rows}
        columns={[
          { key: 'name', label: 'Name', sort: true, render: (row) => row.user.name },
          { key: 'mobile', label: 'Mobile', render: (row) => row.user.mobile },
          { key: 'email', label: 'Email', render: (row) => row.user.email },
          { key: 'status', label: 'Status', sort: true, render: (row) => <StatusPill value={row.user.status} /> },
          { key: 'actions', label: '', render: (row) => (
            <span className="inline-actions">
              <IconButton icon="edit" label="Edit" onClick={(event) => { event.stopPropagation(); setEditing(row.user); }} />
              <IconButton icon="trash" label="Delete" onClick={(event) => { event.stopPropagation(); setRemoveId(row.user.id); }} />
            </span>
          ) },
        ]}
      />
      {editing ? <UserForm key={editing.id || 'new'} editing={editing} onClose={() => setEditing(null)} onSave={(payload) => { const result = saveUser(payload); setNotice(result.ok ? '' : result.error); if (result.ok) setEditing(null); }} /> : null}
      <ConfirmDialog open={Boolean(removeId)} title="Delete user" danger confirmLabel="Delete" message="Delete this user? Assigned users cannot be removed." onClose={() => setRemoveId(null)} onConfirm={() => { const result = deleteUser({ id: removeId }); setNotice(result.ok ? '' : result.error); setRemoveId(null); }} />
    </div>
  );
}

function UserForm({ editing, onClose, onSave }) {
  const [form, setForm] = useState({ ...editing, password: '' });
  if (!editing) return null;
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Modal open title={editing.id ? 'Edit user' : 'Add user'} onClose={onClose}>
      <FormField id="user-name" label="Name" required><TextInput id="user-name" value={form.name || ''} onChange={set('name')} /></FormField>
      <FormField id="user-mobile" label="Mobile No." required><TextInput id="user-mobile" value={form.mobile || ''} onChange={set('mobile')} /></FormField>
      <FormField id="user-email" label="Email ID" required><TextInput id="user-email" type="email" value={form.email || ''} onChange={set('email')} /></FormField>
      <FormField id="user-password" label={editing.id ? 'Reset password' : 'Password'} required={!editing.id} hint={editing.id ? 'Leave blank to keep the current password.' : ''}>
        <TextInput id="user-password" type="password" value={form.password || ''} onChange={set('password')} />
      </FormField>
      <FormField id="user-status" label="Status">
        <select id="user-status" className="select-control" value={form.status || 'Active'} onChange={set('status')}>
          <option>Active</option>
          <option>Inactive</option>
        </select>
      </FormField>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={() => onSave({ ...form, password: editing.id ? form.password : form.password })}>Save</button>
      </div>
    </Modal>
  );
}

export function CustomersPage() {
  const { state, saveCustomer, deleteCustomer } = usePortal();
  const navigate = useNavigate();
  const [editing, setEditing] = useState(null);
  const [status, setStatus] = useState('All');
  const [notice, setNotice] = useState('');
  const [existingId, setExistingId] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const rows = state.customers.filter((customer) => status === 'All' || customer.status === status).map((customer) => {
    const stats = customerStats(state, customer.id);
    return {
      id: customer.id,
      search: `${customer.id} ${customer.familyName} ${customer.primaryContact} ${customer.mobile} ${customer.email}`,
      sort: { name: customer.familyName.toLowerCase(), enquiries: stats.enquiries, bookings: stats.confirmed },
      customer,
      stats,
    };
  });
  return (
    <div className="stack">
      <PageHeader title="Customers" lede="One record per family. New website enquiries attach themselves by mobile number." actions={<button type="button" className="btn" onClick={() => setEditing({})}>Add customer</button>} />
      <Banner>{notice}</Banner>
      {existingId ? <Banner tone="warn">That mobile number belongs to <Link to={`/admin/customers/${existingId}`}>{state.customers.find((item) => item.id === existingId)?.familyName}</Link>. Open that record instead of creating a duplicate.</Banner> : null}
      <div className="filters">
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option>All</option>
          {CUSTOMER_STATUSES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <DataTable
        rows={rows}
        initialSort={{ key: 'name', dir: 1 }}
        pageSize={10}
        columns={[
          { key: 'name', label: 'Family', sort: true, render: (row) => <Link to={`/admin/customers/${row.customer.id}`}>{row.customer.familyName}</Link> },
          { key: 'contact', label: 'Primary contact', render: (row) => row.customer.primaryContact },
          { key: 'mobile', label: 'Mobile', render: (row) => row.customer.mobile },
          { key: 'email', label: 'Email', render: (row) => row.customer.email },
          { key: 'enquiries', label: 'Enquiries', sort: true, render: (row) => row.stats.enquiries },
          { key: 'bookings', label: 'Confirmed', sort: true, render: (row) => row.stats.confirmed },
          { key: 'referrals', label: 'Referrals', render: (row) => row.stats.referralCount },
          { key: 'status', label: 'Status', render: (row) => <StatusPill value={row.customer.status} /> },
          { key: 'actions', label: '', render: (row) => (
            <span className="inline-actions">
              <IconButton icon="edit" label="Edit" onClick={() => setEditing(row.customer)} />
              <IconButton icon="trash" label="Delete" onClick={() => setRemoveId(row.customer.id)} />
            </span>
          ) },
        ]}
      />
      {editing ? <CustomerForm
        key={editing.id || 'new'}
        editing={editing}
        onClose={() => setEditing(null)}
        onSave={(payload) => {
          const result = saveCustomer(payload);
          if (!result.ok) {
            setNotice(result.error);
            setExistingId(result.existingCustomerId || null);
            return;
          }
          setNotice('');
          setExistingId(null);
          setEditing(null);
          if (!payload.id) navigate(`/admin/customers/${result.customerId}`);
        }}
      /> : null}
      <ConfirmDialog open={Boolean(removeId)} title="Delete customer" danger confirmLabel="Delete" message="Customers with enquiries or bookings cannot be deleted." onClose={() => setRemoveId(null)} onConfirm={() => { const result = deleteCustomer({ id: removeId }); setNotice(result.ok ? '' : result.error); setRemoveId(null); }} />
    </div>
  );
}

function CustomerForm({ editing, onClose, onSave }) {
  const [form, setForm] = useState(editing);
  if (!editing) return null;
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Modal open title={editing.id ? 'Edit customer' : 'Add customer'} onClose={onClose}>
      <div className="field-grid two">
        <FormField id="fam" label="Customer / family name" required><TextInput id="fam" value={form.familyName || ''} onChange={set('familyName')} /></FormField>
        <FormField id="pc" label="Primary contact name" required><TextInput id="pc" value={form.primaryContact || ''} onChange={set('primaryContact')} /></FormField>
        <FormField id="mob" label="Mobile number" required><TextInput id="mob" value={form.mobile || ''} onChange={set('mobile')} /></FormField>
        <FormField id="em" label="Email address" required><TextInput id="em" value={form.email || ''} onChange={set('email')} /></FormField>
        <FormField id="social" label="Social media handles"><TextInput id="social" value={form.socialHandles || ''} onChange={set('socialHandles')} /></FormField>
        <FormField id="consent" label="Photo consent">
          <select id="consent" className="select-control" value={form.photoConsent || 'Pending'} onChange={set('photoConsent')}>{PHOTO_CONSENT.map((item) => <option key={item}>{item}</option>)}</select>
        </FormField>
      </div>
      <FormField id="notes" label="Customer notes"><TextArea id="notes" value={form.notes || ''} onChange={set('notes')} /></FormField>
      <FormField id="cst" label="Status">
        <select id="cst" className="select-control" value={form.status || 'Active'} onChange={set('status')}>{CUSTOMER_STATUSES.map((item) => <option key={item}>{item}</option>)}</select>
      </FormField>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={() => onSave(form)}>Save</button>
      </div>
    </Modal>
  );
}

export function CustomerProfilePage() {
  const { id } = useParams();
  const { state, saveContact, deleteContact, makePrimary } = usePortal();
  const customer = state.customers.find((item) => item.id === id);
  const [tab, setTab] = useState('Overview');
  const [editing, setEditing] = useState(null);
  const [notice, setNotice] = useState('');
  if (!customer) return <PageHeader title="Customer not found" />;
  const enquiries = state.enquiries.filter((item) => item.customerId === customer.id);
  const bookings = state.bookings.filter((item) => item.customerId === customer.id);
  const referrer = state.referrers.find((item) => item.customerId === customer.id);
  const made = referrer ? state.enquiries.filter((item) => item.referrerId === referrer.id) : [];
  const tabs = ['Overview', 'Contacts', 'Enquiries', 'Bookings', 'Referrals', 'Activity'];
  return (
    <div className="stack">
      <PageHeader crumbs={[{ label: 'Customers', to: '/admin/customers' }, { label: customer.familyName }]} title={customer.familyName} lede={`${customer.id} · ${customer.primaryContact} · ${customer.mobile}`} />
      <Banner>{notice}</Banner>
      <div className="tabs">{tabs.map((item) => <button key={item} type="button" className={`tab ${tab === item ? 'active' : ''}`} onClick={() => setTab(item)}>{item}</button>)}</div>
      {tab === 'Overview' ? (
        <SectionCard title="Overview">
          <p>Email {customer.email}</p>
          <p>Photo consent <StatusPill value={customer.photoConsent} /> · Status <StatusPill value={customer.status} /></p>
          <p>Social {customer.socialHandles || '—'}</p>
          <p>Created {formatDateTime(customer.createdAt)}</p>
          <p>{customer.notes || 'No notes.'}</p>
        </SectionCard>
      ) : null}
      {tab === 'Contacts' ? (
        <SectionCard title="Additional contacts" action={<button type="button" className="btn" onClick={() => setEditing({ customerId: customer.id })}>Add contact</button>}>
          {customer.contacts.map((contact) => (
            <p key={contact.id}>
              <strong>{contact.name}</strong> · {contact.relationship || 'Contact'} · {contact.mobile} · {contact.email || 'No email'}
              {' '}{contact.primary ? <StatusPill value="Primary" /> : null}
              {' '}{contact.includeInCommunication ? <StatusPill value="In communication" /> : <StatusPill value="Not included" />}
              <span className="inline-actions">
                <IconButton icon="edit" label="Edit" onClick={() => setEditing({ ...contact, customerId: customer.id })} />
                {!contact.primary ? <IconButton icon="star" label="Make primary" onClick={() => { const result = makePrimary({ customerId: customer.id, contactId: contact.id }); setNotice(result.ok ? '' : result.error); }} /> : null}
                {!contact.primary ? <IconButton icon="trash" label="Remove" onClick={() => { const result = deleteContact({ customerId: customer.id, contactId: contact.id }); setNotice(result.ok ? '' : result.error); }} /> : null}
              </span>
            </p>
          ))}
        </SectionCard>
      ) : null}
      {tab === 'Enquiries' ? <EnquiryList enquiries={enquiries} state={state} /> : null}
      {tab === 'Bookings' ? (
        <SectionCard title="Confirmed booking history">
          {bookings.map((booking) => <p key={booking.id}><Link to={`/admin/trips/${booking.enquiryId}`}>{booking.reference || 'Awaiting deposit'}</Link> · {booking.destination} · {formatDate(booking.startDate)} · <StatusPill value={booking.tripCompletedAt ? 'Completed' : booking.status} /></p>)}
          {bookings.length === 0 ? <p className="muted">No bookings yet. Travel work still starts from an enquiry.</p> : null}
        </SectionCard>
      ) : null}
      {tab === 'Referrals' ? (
        <SectionCard title="Referral history">
          <p>Referred by: {enquiries.filter((item) => item.referrerId).map((item) => state.referrers.find((ref) => ref.id === item.referrerId)?.name).filter(Boolean).join(', ') || '—'}</p>
          <p>Referrals made: {made.length === 0 ? 'None' : made.map((item) => state.customers.find((person) => person.id === item.customerId)?.familyName || item.submitted?.fullName).join(', ')}</p>
        </SectionCard>
      ) : null}
      {tab === 'Activity' ? (
        <SectionCard title="Activity">
          {activityFor(state, {}).filter((item) => enquiries.some((enquiry) => enquiry.id === item.enquiryId) || bookings.some((booking) => booking.id === item.bookingId)).slice(0, 20).map((item) => <p key={item.id}>{formatDateTime(item.at)} · {item.description}</p>)}
        </SectionCard>
      ) : null}
      {editing ? <ContactForm key={editing.id || 'new'} editing={editing} onClose={() => setEditing(null)} onSave={(payload) => { const result = saveContact(payload); setNotice(result.ok ? '' : result.error); if (result.ok) setEditing(null); }} /> : null}
    </div>
  );
}

function ContactForm({ editing, onClose, onSave }) {
  const [form, setForm] = useState(editing);
  if (!editing) return null;
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: key === 'includeInCommunication' ? event.target.checked : event.target.value }));
  return (
    <Modal open title={editing.id ? 'Edit contact' : 'Add contact'} onClose={onClose}>
      <FormField id="cn" label="Contact name" required><TextInput id="cn" value={form.name || ''} onChange={set('name')} /></FormField>
      <FormField id="rel" label="Relationship"><TextInput id="rel" value={form.relationship || ''} onChange={set('relationship')} /></FormField>
      <FormField id="cm" label="Mobile number" required><TextInput id="cm" value={form.mobile || ''} onChange={set('mobile')} /></FormField>
      <FormField id="ce" label="Email address"><TextInput id="ce" value={form.email || ''} onChange={set('email')} /></FormField>
      <label className="check-row"><input type="checkbox" checked={Boolean(form.includeInCommunication)} onChange={set('includeInCommunication')} /> Include in communication</label>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={() => onSave(form)}>Save</button>
      </div>
    </Modal>
  );
}

export function EnquiriesPage() {
  const { state } = usePortal();
  const [status, setStatus] = useState('All');
  const rows = state.enquiries.filter((item) => status === 'All' || item.status === status).map((enquiry) => {
    const customer = state.customers.find((item) => item.id === enquiry.customerId);
    return {
      id: enquiry.id,
      search: `${enquiryNo(enquiry)} ${enquiry.id} ${customer?.familyName || ''} ${enquiry.submitted?.fullName || ''} ${enquiry.submitted?.destinations || ''} ${enquiry.status}`,
      sort: { date: enquiry.submitted?.submittedAt || '', status: enquiry.status },
      enquiry,
      customer,
    };
  });
  return (
    <div className="stack">
      <PageHeader title="Enquiries" lede="Submitted answers stay read-only. Status, referrer and customer link are the admin’s to update." />
      <div className="filters">
        <select className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}>
          <option>All</option>
          {ENQUIRY_STATUSES.map((item) => <option key={item}>{item}</option>)}
        </select>
      </div>
      <DataTable
        key={status}
        rows={rows}
        pageSize={10}
        initialSort={{ key: 'date', dir: -1 }}
        columns={[
          { key: 'id', label: 'Enquiry', render: (row) => <Link to={`/admin/enquiries/${row.enquiry.id}`}>{enquiryNo(row.enquiry)}</Link> },
          { key: 'customer', label: 'Customer', render: (row) => row.customer ? <Link to={`/admin/customers/${row.customer.id}`}>{row.customer.familyName}</Link> : 'Needs review' },
          { key: 'who', label: 'Submitted by', render: (row) => row.enquiry.submitted?.fullName },
          { key: 'where', label: 'Destination', render: (row) => row.enquiry.submitted?.destinations || '—' },
          { key: 'date', label: 'Received', sort: true, render: (row) => formatDateTime(row.enquiry.submitted?.submittedAt) },
          { key: 'status', label: 'Status', sort: true, render: (row) => <StatusPill value={row.enquiry.status} /> },
        ]}
      />
    </div>
  );
}

function EnquiryList({ enquiries, state }) {
  return (
    <SectionCard title="Enquiry history">
      {enquiries.map((enquiry) => <p key={enquiry.id}><Link to={`/admin/enquiries/${enquiry.id}`}>{enquiry.submitted?.destinations || enquiryNo(enquiry)}</Link> · <StatusPill value={enquiry.status} /></p>)}
      {enquiries.length === 0 ? <p className="muted">No enquiries.</p> : null}
      {state ? null : null}
    </SectionCard>
  );
}

export { EnquiryDetailPage } from './EnquiryDetail';

export function ReferrersPage() {
  const { state, saveReferrer, deleteReferrer } = usePortal();
  const [editing, setEditing] = useState(null);
  const [removeId, setRemoveId] = useState(null);
  const [notice, setNotice] = useState('');
  const rows = state.referrers.map((referrer) => {
    const stats = referrerStats(state, referrer.id);
    return { id: referrer.id, search: `${referrer.name} ${referrer.mobile} ${referrer.email}`, sort: { name: referrer.name.toLowerCase(), points: stats.points }, referrer, stats };
  });
  return (
    <div className="stack">
      <PageHeader title="Referrers" lede="A referrer can be an existing customer or someone outside the customer list." actions={<button type="button" className="btn" onClick={() => setEditing({})}>Add referrer</button>} />
      <Banner>{notice}</Banner>
      <DataTable
        rows={rows}
        columns={[
          { key: 'name', label: 'Name', sort: true, render: (row) => row.referrer.name },
          { key: 'mobile', label: 'Mobile', render: (row) => row.referrer.mobile },
          { key: 'email', label: 'Email', render: (row) => row.referrer.email || '—' },
          { key: 'count', label: 'Referrals', render: (row) => row.stats.count },
          { key: 'points', label: 'Points', sort: true, render: (row) => row.stats.points },
          { key: 'actions', label: '', render: (row) => (
            <span className="inline-actions">
              <IconButton icon="edit" label="Edit" onClick={() => setEditing(row.referrer)} />
              <IconButton icon="trash" label="Delete" onClick={() => setRemoveId(row.referrer.id)} />
            </span>
          ) },
        ]}
      />
      {editing ? <ReferrerForm key={editing.id || 'new'} editing={editing} customers={state.customers} onClose={() => setEditing(null)} onSave={(payload) => { const result = saveReferrer(payload); setNotice(result.ok ? '' : result.error); if (result.ok) setEditing(null); }} /> : null}
      <ConfirmDialog open={Boolean(removeId)} title="Delete referrer" danger confirmLabel="Delete" message="Linked referrers cannot be deleted." onClose={() => setRemoveId(null)} onConfirm={() => { const result = deleteReferrer({ id: removeId }); setNotice(result.ok ? '' : result.error); setRemoveId(null); }} />
    </div>
  );
}

function ReferrerForm({ editing, customers, onClose, onSave }) {
  const [form, setForm] = useState(editing);
  if (!editing) return null;
  const set = (key) => (event) => setForm((current) => ({ ...current, [key]: event.target.value }));
  return (
    <Modal open title={editing.id ? 'Edit referrer' : 'Add referrer'} onClose={onClose}>
      <FormField id="rn" label="Name" required><TextInput id="rn" value={form.name || ''} onChange={set('name')} /></FormField>
      <FormField id="rm" label="Mobile number" required><TextInput id="rm" value={form.mobile || ''} onChange={set('mobile')} /></FormField>
      <FormField id="re" label="Email address"><TextInput id="re" value={form.email || ''} onChange={set('email')} /></FormField>
      <FormField id="rc" label="Existing customer">
        <select id="rc" className="select-control" value={form.customerId || ''} onChange={set('customerId')}>
          <option value="">Not a customer</option>
          {customers.map((item) => <option key={item.id} value={item.id}>{item.familyName}</option>)}
        </select>
      </FormField>
      <FormField id="rnotes" label="Notes"><TextArea id="rnotes" value={form.notes || ''} onChange={set('notes')} /></FormField>
      <div className="modal-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>Cancel</button>
        <button type="button" className="btn" onClick={() => onSave(form)}>Save</button>
      </div>
    </Modal>
  );
}


// One row per enquiry that came in through this referrer, with the trip and points outcome.
function referralHistory(state, referrerId) {
  return state.enquiries
    .filter((enquiry) => enquiry.referrerId === referrerId)
    .map((enquiry) => {
      const customer = state.customers.find((item) => item.id === enquiry.customerId);
      const booking = bookingForEnquiry(state, enquiry.id);
      const award = booking ? state.pointAwards.find((item) => item.referrerId === referrerId && item.bookingId === booking.id) : null;
      const rule = award ? state.pointRules.find((item) => item.id === award.ruleId) : null;
      let trip = 'No booking yet';
      if (booking) trip = booking.tripCompletedAt ? 'Completed' : booking.status;
      return {
        id: enquiry.id,
        no: enquiryNo(enquiry),
        enquiry,
        customerName: customer?.familyName || enquiry.submitted?.fullName || '—',
        destination: enquiry.submitted?.destinations || '—',
        date: enquiry.submitted?.submittedAt || '',
        trip,
        netAmount: award?.netAmount ?? booking?.packageAmount ?? 0,
        points: award?.points || 0,
        awardedAt: award?.awardedAt || '',
        ruleName: rule?.name || '',
      };
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
}

function HistoryTable({ rows, limit }) {
  const shown = limit ? rows.slice(0, limit) : rows;
  if (rows.length === 0) return <p className="muted">No referrals yet.</p>;
  return (
    <>
      <table className="grid compact history-grid">
        <thead>
          <tr><th>Enquiry</th><th>Customer</th><th>Destination</th><th>Referred on</th><th>Trip</th>{limit ? null : <th className="num">Net amount</th>}<th className="num">Points</th></tr>
        </thead>
        <tbody>
          {shown.map((row) => (
            <tr key={row.id}>
              <td>{limit ? row.no : <Link to={`/admin/enquiries/${row.id}`} className="strong-link">{row.no}</Link>}</td>
              <td>{row.customerName}</td>
              <td>{row.destination}</td>
              <td>{formatDate(row.date)}</td>
              <td><StatusPill value={row.trip} /></td>
              {limit ? null : <td className="num">{row.netAmount ? formatMoney(row.netAmount) : '—'}</td>}
              <td className="num">{row.points ? <strong>+{row.points}</strong> : <span className="muted">—</span>}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {limit && rows.length > limit ? <p className="hover-more">+{rows.length - limit} more. Click to see the full history.</p> : null}
    </>
  );
}

export function ReferralPointsPage() {
  const { state } = usePortal();
  const [open, setOpen] = useState(null);
  const [hover, setHover] = useState(null);
  const rule = activePointRule(state);

  const rows = useMemo(() => state.referrers.map((referrer) => {
    const stats = referrerStats(state, referrer.id);
    const history = referralHistory(state, referrer.id);
    const customer = state.customers.find((item) => item.id === referrer.customerId);
    return {
      id: referrer.id,
      search: `${referrer.name} ${referrer.mobile} ${referrer.email} ${customer?.familyName || ''}`,
      sort: { name: referrer.name.toLowerCase(), count: stats.count, completed: stats.completed, points: stats.points },
      referrer,
      customer,
      stats,
      history,
      lastDate: history[0]?.date || '',
    };
  }), [state]);

  const totalReferrals = state.enquiries.filter((item) => item.referrerId).length;
  const completedTrips = rows.reduce((sum, row) => sum + row.stats.completed, 0);
  const pointsEarned = state.pointAwards.reduce((sum, item) => sum + item.points, 0);
  const openRow = rows.find((row) => row.id === open);
  const hoverRow = hover ? rows.find((row) => row.id === hover.id) : null;

  const showHover = (event, id) => {
    const rect = event.currentTarget.getBoundingClientRect();
    const width = Math.min(640, window.innerWidth - 24);
    const left = Math.max(12, Math.min(rect.left + rect.width / 2 - width / 2, window.innerWidth - width - 12));
    const below = rect.bottom + 320 < window.innerHeight;
    setHover({ id, left, width, top: below ? rect.bottom + 8 : rect.top - 8, flip: !below });
  };

  return (
    <div className="stack">
      <PageHeader
        title="Referral points"
        lede={rule ? `Points are calculated on the net amount of the referred trip and awarded after it is marked completed. Active rule: ${describeRule(rule, formatMoney)}.` : 'Points are awarded only after the referred trip is marked completed.'}
      />
      <div className="kpi-grid">
        <article className="kpi"><p className="kpi-value">{state.referrers.length}</p><h3>Referrers</h3></article>
        <article className="kpi"><p className="kpi-value">{totalReferrals}</p><h3>Total referrals</h3></article>
        <article className="kpi"><p className="kpi-value">{completedTrips}</p><h3>Completed referred trips</h3></article>
        <article className="kpi"><p className="kpi-value">{pointsEarned}</p><h3>Points earned</h3></article>
      </div>

      <DataTable
        rows={rows.map((row) => ({ ...row, onOpen: () => { setHover(null); setOpen(row.id); } }))}
        searchPlaceholder="Search referrers"
        initialSort={{ key: 'points', dir: -1 }}
        columns={[
          { key: 'name', label: 'Referrer', sort: true, render: (row) => (
            <div className="cell-person">
              <span className="cell-avatar" aria-hidden="true">{row.referrer.name.slice(0, 1)}</span>
              <span>
                <strong className="cell-main">{row.referrer.name}</strong>
                <small className="cell-sub">{row.customer ? `Customer · ${row.customer.familyName}` : 'External referrer'}</small>
              </span>
            </div>
          ) },
          { key: 'contact', label: 'Contact', render: (row) => (
            <div>
              <span className="cell-main">{row.referrer.mobile}</span>
              <small className="cell-sub">{row.referrer.email || '—'}</small>
            </div>
          ) },
          { key: 'count', label: 'Referrals', sort: true, render: (row) => (
            <button
              type="button"
              className="count-chip"
              onMouseEnter={(event) => showHover(event, row.id)}
              onMouseLeave={() => setHover(null)}
              onFocus={(event) => showHover(event, row.id)}
              onBlur={() => setHover(null)}
              onClick={(event) => { event.stopPropagation(); setHover(null); setOpen(row.id); }}
              aria-label={`${row.stats.count} referrals for ${row.referrer.name}. Show history`}
            >
              {row.stats.count}
            </button>
          ) },
          { key: 'completed', label: 'Completed trips', sort: true, render: (row) => row.stats.completed },
          { key: 'last', label: 'Last referral', render: (row) => formatDate(row.lastDate) },
          { key: 'points', label: 'Points', sort: true, render: (row) => <strong className={`points ${row.stats.points ? 'has' : ''}`}>{row.stats.points}</strong> },
          { key: 'actions', label: '', render: (row) => (
            <IconButton icon="history" label="View history" onClick={(event) => { event.stopPropagation(); setHover(null); setOpen(row.id); }} />
          ) },
        ]}
      />
      <p className="muted">Rules are edited under Settings.</p>

      {hoverRow ? (
        <div
          className={`hover-card ${hover.flip ? 'flip' : ''}`}
          style={{ top: hover.top, left: hover.left, width: hover.width }}
          role="tooltip"
        >
          <p className="hover-title">{hoverRow.referrer.name} · referral history</p>
          <HistoryTable rows={hoverRow.history} limit={5} />
        </div>
      ) : null}

      {openRow ? (
        <Modal open wide title={`${openRow.referrer.name} · referral history`} onClose={() => setOpen(null)}>
          <div className="history-summary">
            <div><small>Mobile</small><strong>{openRow.referrer.mobile}</strong></div>
            <div><small>Email</small><strong>{openRow.referrer.email || '—'}</strong></div>
            <div><small>Referrals</small><strong>{openRow.stats.count}</strong></div>
            <div><small>Completed trips</small><strong>{openRow.stats.completed}</strong></div>
            <div><small>Points earned</small><strong>{openRow.stats.points}</strong></div>
          </div>
          {openRow.referrer.notes ? <p className="muted">{openRow.referrer.notes}</p> : null}
          <h3 className="history-heading">Referrals</h3>
          <div className="table-scroll"><HistoryTable rows={openRow.history} /></div>
          <h3 className="history-heading">Points awarded</h3>
          {openRow.history.filter((item) => item.points).length === 0 ? <p className="muted">No points awarded yet. Points are added once a referred trip is completed.</p> : (
            <ul className="award-list">
              {openRow.history.filter((item) => item.points).map((item) => (
                <li key={item.id}>
                  <span><strong>+{item.points} pts</strong> · {item.customerName} ({item.destination}) · net {formatMoney(item.netAmount)}</span>
                  <span className="muted">{formatDate(item.awardedAt)} · {item.ruleName}</span>
                </li>
              ))}
            </ul>
          )}
          <div className="modal-actions">
            <button type="button" className="btn btn-ghost" onClick={() => setOpen(null)}>Close</button>
          </div>
        </Modal>
      ) : null}
    </div>
  );
}
