import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FormField } from '../../components/FormField/FormField';
import { TextArea } from '../../components/TextArea/TextArea';
import {
  ACCOMMODATION_PRIORITIES,
  ACCOMMODATION_TYPES,
  ALREADY_BOOKED,
  BUDGET_INCLUDES,
  DATE_FLEXIBILITY,
  DESTINATION_CERTAINTY,
  GROUP_TYPES,
  HEARD_ABOUT,
  HOLIDAY_VIBES,
  SPECIAL_OCCASIONS,
  SPECIAL_REQUIREMENTS,
  TRAVEL_CONFIRMATIONS,
  YES_NO,
} from '../../data/enquiryFormConfig';
import { ENQUIRY_STATUSES, REASON_STATUSES } from '../lib/constants';
import { formatDate, formatDateTime } from '../lib/format';
import { enquiryNo } from '../lib/identifiers';
import { bookingForEnquiry } from '../lib/selectors';
import { usePortal } from '../store/portalStore';
import { AdminIcon } from '../components/AdminIcon';
import { Banner, PageHeader, StatusPill } from '../components/ui';

const pick = (list, value) => list.find((item) => item.value === value)?.label || value || '';
const picks = (list, values) => (Array.isArray(values) ? values : []).map((value) => pick(list, value)).filter(Boolean);
const has = (value) => (Array.isArray(value) ? value.length > 0 : value !== undefined && value !== null && String(value).trim() !== '');

function nightsBetween(from, to) {
  if (!from || !to) return null;
  const days = Math.round((new Date(`${to}T00:00:00`) - new Date(`${from}T00:00:00`)) / 86400000);
  return Number.isFinite(days) && days > 0 ? days : null;
}

function moneyText(currency, amount) {
  if (!has(amount)) return '';
  const n = Number(String(amount).replace(/,/g, ''));
  return `${currency || ''} ${Number.isFinite(n) ? n.toLocaleString('en-IN') : amount}`.trim();
}

// Everything the customer filled in on the public enquiry form, grouped like its five steps.
// Newer enquiries carry the full form (`enquiry.form`); older sample ones only the summary.
function buildDetails(enquiry) {
  const form = enquiry.form || {};
  const s = enquiry.submitted || {};
  const traveller = form.traveller || {};
  const trip = form.trip || {};
  const budget = form.budget || {};
  const bits = form.importantBits || {};
  const personal = form.personalTouch || {};
  const heard = personal.heardAbout || {};
  const referrer = heard.referrer || null;

  const adults = Number(traveller.adults ?? s.adults ?? 0);
  const children = Number(traveller.children ?? s.children ?? 0);
  const departure = trip.departureDate ?? s.departureDate ?? '';
  const returning = trip.returnDate ?? s.returnDate ?? '';
  const nights = nightsBetween(departure, returning);
  const destination = trip.destinationCertainty === 'surprise' ? 'Surprise me' : (trip.destinations ?? s.destinations ?? '');
  const accommodation = budget.accommodationTypes ?? s.accommodationTypes ?? [];
  const requirements = bits.specialRequirements ?? s.specialRequirements ?? [];
  const currency = budget.currency ?? s.budgetCurrency ?? 'INR';
  const amount = budget.amount ?? s.budgetAmount ?? '';
  const whatsapp = traveller.whatsapp || s.mobile || '';
  const confirmed = Array.isArray(bits.travelConfirmations) ? bits.travelConfirmations : null;

  return {
    summary: {
      travellers: adults + children,
      adults,
      children,
      departure,
      returning,
      nights,
      flexibility: pick(DATE_FLEXIBILITY, trip.dateFlexibility),
      budget: moneyText(currency, amount),
      channel: pick(HEARD_ABOUT, heard.channel) || s.source || 'Website',
    },
    contact: { name: traveller.fullName ?? s.fullName ?? '', email: traveller.email ?? s.email ?? '', whatsapp },
    sections: [
      {
        key: 'traveller',
        title: 'Meet the traveller',
        icon: 'users',
        rows: [
          { label: 'Name', value: traveller.fullName ?? s.fullName },
          { label: 'Email address', value: traveller.email ?? s.email },
          { label: 'WhatsApp / mobile number', value: whatsapp },
          { label: 'Who is coming along?', value: pick(GROUP_TYPES, traveller.groupType ?? s.groupType) },
          { label: 'Number of adults', value: String(adults) },
          { label: 'Number of children', value: String(children) },
          ...(children > 0 ? [{ label: 'Children’s dates of birth', value: (traveller.childDatesOfBirth || []).filter(Boolean).map((d) => formatDate(d)).join(', ') }] : []),
        ],
      },
      {
        key: 'trip',
        title: 'Where shall we go?',
        icon: 'plan',
        rows: [
          { label: 'Destination in mind?', value: pick(DESTINATION_CERTAINTY, trip.destinationCertainty) },
          { label: 'Destination(s)', value: destination },
          { label: 'Departure date', value: departure ? formatDate(departure) : '' },
          { label: 'Return date', value: returning ? formatDate(returning) : '' },
          ...(nights ? [{ label: 'Length of trip', value: `${nights} night${nights === 1 ? '' : 's'}` }] : []),
          { label: 'How flexible are your dates?', value: pick(DATE_FLEXIBILITY, trip.dateFlexibility) },
          { label: 'Preferred departure airport', value: trip.flyFrom ?? s.flyFrom },
          { label: 'Flexible about other nearest airports?', value: pick(YES_NO, trip.flexibleNearestAirport) },
        ],
      },
      {
        key: 'budget',
        title: 'A holiday that fits',
        icon: 'coins',
        rows: [
          { label: 'Approx. budget per head', value: moneyText(currency, amount) },
          { label: 'Budget should include', chips: picks(BUDGET_INCLUDES, budget.includes) },
          { label: 'Preferred accommodation', chips: picks(ACCOMMODATION_TYPES, accommodation), wide: true },
          { label: 'What matters most in accommodation', chips: picks(ACCOMMODATION_PRIORITIES, budget.accommodationPriorities), wide: true },
        ],
      },
      {
        key: 'important',
        title: 'The important bits',
        icon: 'files',
        rows: [
          { label: 'Special requirements', chips: picks(SPECIAL_REQUIREMENTS, requirements), wide: true },
          ...(has(bits.specialRequirementsOther) ? [{ label: 'Other requirements', value: bits.specialRequirementsOther, wide: true }] : []),
          ...(confirmed ? TRAVEL_CONFIRMATIONS.map((item) => ({ label: item.label, flag: confirmed.includes(item.value), wide: true })) : []),
          { label: 'Already booked anything?', chips: picks(ALREADY_BOOKED, bits.alreadyBooked), wide: true },
        ],
      },
      {
        key: 'personal',
        title: 'Your personal touch',
        icon: 'points',
        rows: [
          { label: 'What would make this trip perfect?', chips: picks(HOLIDAY_VIBES, personal.holidayVibes), wide: true },
          { label: 'One thing they have always dreamed of doing or seeing', quote: personal.dreamExperience, wide: true },
          { label: 'Special occasion?', chips: picks(SPECIAL_OCCASIONS, personal.specialOccasion) },
          ...((has(personal.birthdayDate) || (personal.specialOccasion || []).includes('birthday')) ? [{ label: 'Birthday', value: formatDate(personal.birthdayDate) }] : []),
          ...((has(personal.anniversaryDate) || (personal.specialOccasion || []).includes('anniversary')) ? [{ label: 'Anniversary', value: formatDate(personal.anniversaryDate) }] : []),
          { label: 'Anything else they would like us to know', quote: personal.additionalNotes ?? s.notes, wide: true },
          { label: 'How they heard about Roam To Revel', value: pick(HEARD_ABOUT, heard.channel) || s.source },
          ...(heard.channel === 'other' && has(heard.otherDetail) ? [{ label: 'Tell us more (Other)', value: heard.otherDetail }] : []),
          ...(referrer?.name ? [
            { label: 'Referrer name', value: referrer.name },
            { label: 'Referrer WhatsApp', value: referrer.whatsapp || '' },
            { label: 'Referrer email', value: referrer.email || '' },
          ] : []),
        ],
      },
    ],
  };
}

const rowHasData = (row) => ('flag' in row) || (row.chips ? row.chips.length > 0 : has('quote' in row ? row.quote : row.value));

function Row({ row }) {
  let body;
  if (row.chips) body = row.chips.length ? <span className="chips">{row.chips.map((chip) => <span key={chip} className="chip-soft">{chip}</span>)}</span> : null;
  else if ('flag' in row) body = <span className={`flag ${row.flag ? 'yes' : 'no'}`}>{row.flag ? 'Confirmed' : 'Not confirmed'}</span>;
  else if ('quote' in row) body = has(row.quote) ? <blockquote className="quote">{row.quote}</blockquote> : null;
  else body = has(row.value) ? <span>{row.value}</span> : null;
  return (
    <div className={`detail-row ${row.wide ? 'wide' : ''}`}>
      <dt>{row.label}</dt>
      <dd>{body || <span className="not-given">Not provided</span>}</dd>
    </div>
  );
}

export function EnquiryDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const portal = usePortal();
  const { state, setEnquiryStatus, mapReferrer, resolveDuplicate, startItinerary } = portal;
  const enquiry = state.enquiries.find((item) => item.id === id);
  const [status, setStatus] = useState(enquiry?.status || '');
  const [reason, setReason] = useState(enquiry?.lostReason || '');
  const [notice, setNotice] = useState('');
  useEffect(() => {
    setStatus(enquiry?.status || '');
    setReason(enquiry?.lostReason || '');
  }, [enquiry?.id, enquiry?.status, enquiry?.lostReason]);
  if (!enquiry) return <PageHeader title="Enquiry not found" />;

  const customer = state.customers.find((item) => item.id === enquiry.customerId);
  const duplicate = state.customers.find((item) => item.id === enquiry.duplicateOfCustomerId);
  const others = state.enquiries.filter((item) => item.customerId && item.customerId === enquiry.customerId && item.id !== enquiry.id);
  const booking = bookingForEnquiry(state, enquiry.id);
  const referrer = state.referrers.find((item) => item.id === enquiry.referrerId);
  const submitted = enquiry.submitted || {};
  const details = buildDetails(enquiry);
  const { summary, contact } = details;
  const waDigits = String(contact.whatsapp || '').replace(/\D/g, '');

  return (
    <div className="stack enquiry-detail">
      <PageHeader
        crumbs={[{ label: 'Enquiries', to: '/admin/enquiries' }, { label: enquiryNo(enquiry) }]}
        title={submitted.destinations || 'Enquiry'}
        lede={`${enquiryNo(enquiry)} · received ${formatDateTime(submitted.submittedAt)}`}
        actions={(
          <>
            <StatusPill value={enquiry.status} />
            {enquiry.customerId ? <button type="button" className="btn" onClick={() => { const result = startItinerary({ enquiryId: enquiry.id }); if (!result.ok) setNotice(result.error); else navigate(`/admin/trips/${enquiry.id}`); }}>Prepare itinerary</button> : null}
          </>
        )}
      />
      <Banner>{notice}</Banner>

      {duplicate ? (
        <section className="card alert-card">
          <h2>Duplicate mobile number</h2>
          <p>This enquiry uses the same mobile as <Link to={`/admin/customers/${duplicate.id}`}>{duplicate.familyName}</Link> ({duplicate.primaryContact}, {duplicate.email}), but the submitted name or email is different.</p>
          <p className="muted">Submitted as {enquiry.pendingProfile?.primaryContact} · {enquiry.pendingProfile?.email}</p>
          <div className="inline-actions">
            <button type="button" className="btn" onClick={() => resolveDuplicate({ enquiryId: enquiry.id, mode: 'existing' })}>Use the existing customer</button>
            <button type="button" className="btn btn-ghost" onClick={() => resolveDuplicate({ enquiryId: enquiry.id, mode: 'new' })}>Create a separate customer</button>
          </div>
        </section>
      ) : null}

      <div className="summary-strip">
        <div className="summary-item">
          <span className="summary-icon tone-blue"><AdminIcon name="users" size={22} /></span>
          <div>
            <small>Travellers</small>
            <strong>{summary.travellers || '—'}</strong>
            <em>{summary.adults} adult{summary.adults === 1 ? '' : 's'} · {summary.children} child{summary.children === 1 ? '' : 'ren'}</em>
          </div>
        </div>
        <div className="summary-item">
          <span className="summary-icon tone-violet"><AdminIcon name="calendar" size={22} /></span>
          <div>
            <small>Travel dates</small>
            <strong>{summary.departure ? `${formatDate(summary.departure)}${summary.returning ? ` – ${formatDate(summary.returning)}` : ''}` : '—'}</strong>
            <em>{[summary.nights ? `${summary.nights} nights` : '', summary.flexibility].filter(Boolean).join(' · ') || 'Dates not given'}</em>
          </div>
        </div>
        <div className="summary-item">
          <span className="summary-icon tone-green"><AdminIcon name="coins" size={22} /></span>
          <div>
            <small>Budget</small>
            <strong>{summary.budget || 'Not given'}</strong>
            <em>Per head</em>
          </div>
        </div>
        <div className="summary-item">
          <span className="summary-icon tone-amber"><AdminIcon name="enquiry" size={22} /></span>
          <div>
            <small>Heard about us via</small>
            <strong>{summary.channel}</strong>
            <em>{referrer ? `Referrer: ${referrer.name}` : 'No referrer linked'}</em>
          </div>
        </div>
      </div>

      <div className="detail-layout">
        <div className="detail-main">
          {details.sections.map((section) => ({ ...section, rows: enquiry.form ? section.rows : section.rows.filter(rowHasData) })).filter((section) => section.rows.length > 0).map((section) => (
            <section key={section.key} className="card detail-card">
              <header className="detail-head">
                <span className="detail-icon"><AdminIcon name={section.icon} size={20} /></span>
                <h2>{section.title}</h2>
              </header>
              <dl className="detail-grid">
                {section.rows.map((row) => <Row key={row.label} row={row} />)}
              </dl>
            </section>
          ))}
          <p className="muted">These answers are exactly what the customer submitted, so they cannot be edited.</p>
        </div>

        <aside className="detail-side">
          <section className="card">
            <h2 className="side-title">Contact</h2>
            <p className="contact-name">{contact.name || '—'}</p>
            {contact.email ? <p className="contact-line"><a href={`mailto:${contact.email}`}>{contact.email}</a></p> : null}
            {contact.whatsapp ? <p className="contact-line">{waDigits ? <a href={`https://wa.me/${waDigits}`} target="_blank" rel="noreferrer">{contact.whatsapp}</a> : contact.whatsapp}</p> : null}
            <p className="contact-line muted">
              {customer ? <>Customer: <Link to={`/admin/customers/${customer.id}`}>{customer.familyName}</Link></> : 'No customer linked yet'}
            </p>
          </section>

          <section className="card">
            <h2 className="side-title">Review</h2>
            <FormField id="ref" label="Referrer">
              <select id="ref" className="select-control" value={enquiry.referrerId || ''} onChange={(event) => mapReferrer({ enquiryId: enquiry.id, referrerId: event.target.value })}>
                <option value="">No referrer</option>
                {state.referrers.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </FormField>
            <FormField id="st" label="Status">
              <select id="st" className="select-control" value={status} onChange={(event) => setStatus(event.target.value)}>
                {ENQUIRY_STATUSES.map((item) => <option key={item}>{item}</option>)}
              </select>
            </FormField>
            {REASON_STATUSES.includes(status) ? (
              <FormField id="why" label="Reason" required><TextArea id="why" value={reason} onChange={(event) => setReason(event.target.value)} /></FormField>
            ) : null}
            <button type="button" className="btn side-btn" onClick={() => { const result = setEnquiryStatus({ enquiryId: enquiry.id, status, reason }); setNotice(result.ok ? '' : result.error); }}>Update status</button>
            {enquiry.lostReason ? <p className="muted">Recorded reason: {enquiry.lostReason}</p> : null}
            {booking ? <p><Link to={`/admin/trips/${enquiry.id}`}>Open the trip file {booking.reference || ''}</Link></p> : null}
          </section>

          <section className="card">
            <h2 className="side-title">Other enquiries from this customer</h2>
            {others.length === 0 ? <p className="muted">No other enquiries.</p> : others.map((item) => (
              <p key={item.id} className="other-row"><Link to={`/admin/enquiries/${item.id}`}>{enquiryNo(item)} · {item.submitted?.destinations}</Link><StatusPill value={item.status} /></p>
            ))}
          </section>
        </aside>
      </div>
    </div>
  );
}
