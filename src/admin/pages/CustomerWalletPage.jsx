import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import logo from '../../img/Roam-To-Revel-Official-Horizontal-Logo-400x99.png';
import { TicketCard } from '../documents/previews';
import { DOC_TYPES } from '../lib/constants';
import { formatDate, isRepoDocument } from '../lib/format';
import { usePortal } from '../store/portalStore';
import { StatusPill } from '../components/ui';
import '../styles/admin.css';
import '../styles/admin-theme.css';

export function CustomerWalletPage() {
  const { bookingId } = useParams();
  return <WalletView key={bookingId} />;
}

function WalletView() {
  const { bookingId } = useParams();
  const { state } = usePortal();
  const booking = state.bookings.find((item) => item.id === bookingId);
  const [view, setView] = useState('day');
  const [travellerId, setTravellerId] = useState('all');
  if (!booking) {
    return (
      <main className="wallet-page">
        <div className="wallet-wrap">
          <h1>Wallet not found</h1>
        </div>
      </main>
    );
  }
  const customer = state.customers.find((item) => item.id === booking.customerId);
  const released = Boolean(booking.releasedAt);
  const documents = state.documents.filter((doc) => doc.bookingId === booking.id && isRepoDocument(doc) && (travellerId === 'all' || doc.travellerIds.includes('all') || doc.travellerIds.includes(travellerId)));
  const reminders = state.reminders.filter((item) => item.bookingId === booking.id && (travellerId === 'all' || item.travellerIds.includes('all') || item.travellerIds.includes(travellerId)));
  return (
    <main className="wallet-page">
      <div className="wallet-wrap">
        <div className="wallet-brand">
          <img src={logo} alt="Roam To Revel" />
        </div>
        <header className="wallet-hero">
          <p className="doc-kicker">Travel Wallet</p>
          <h1>{customer?.familyName}</h1>
          <p>{booking.reference} · {booking.destination}</p>
          <p>{formatDate(booking.startDate)} – {formatDate(booking.endDate)}</p>
          <StatusPill value={released ? 'Released' : 'On hold'} />
        </header>
        {!released ? (
          <section className="card">
            <h2>Your documents are not available yet</h2>
            <p>Roam To Revel releases tickets and confirmations together, after the package is paid and the bookings are finished. We will send the wallet when it is ready.</p>
            <Link to="/admin/login">Staff sign-in</Link>
          </section>
        ) : (
          <>
            <div className="wallet-toolbar">
              <div className="tabs">
                <button type="button" className={`tab ${view === 'day' ? 'active' : ''}`} onClick={() => setView('day')}>By travel day</button>
                <button type="button" className={`tab ${view === 'type' ? 'active' : ''}`} onClick={() => setView('type')}>By document type</button>
                <button type="button" className={`tab ${view === 'person' ? 'active' : ''}`} onClick={() => setView('person')}>By traveller</button>
              </div>
              <div className="wallet-filter">
                <label htmlFor="wallet-traveller">Traveller</label>
                <select id="wallet-traveller" className="select-control" value={travellerId} onChange={(event) => setTravellerId(event.target.value)}>
                  <option value="all">All travellers</option>
                  {booking.travellers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}
                </select>
              </div>
            </div>
            {view === 'day' ? groupDocs(documents, (doc) => doc.travelDate).map(([key, docs]) => (
              <section key={key} className="day-group">
                <h2>{formatDate(key)}</h2>
                {docs.map((doc) => <TicketCard key={doc.id} doc={doc} travellers={booking.travellers} showDownload />)}
              </section>
            )) : null}
            {view === 'type' ? DOC_TYPES.map((type) => {
              const docs = documents.filter((doc) => doc.type === type);
              const labels = { Flight: 'Flights', Hotel: 'Hotels', Rail: 'Rail tickets', Attraction: 'Attraction tickets', Other: 'Other documents' };
              if (!docs.length) return null;
              return (
                <section key={type} className="day-group">
                  <h2>{labels[type]}</h2>
                  {docs.map((doc) => <TicketCard key={doc.id} doc={doc} travellers={booking.travellers} showDownload />)}
                </section>
              );
            }) : null}
            {view === 'person' ? (
              <section className="day-group">
                <h2>Documents</h2>
                {documents.map((doc) => <TicketCard key={doc.id} doc={doc} travellers={booking.travellers} showDownload />)}
              </section>
            ) : null}
            <section className="card">
              <h2>Day-of reminders</h2>
              {reminders.map((item) => <p key={item.id}>{formatDate(item.travelDate)} {item.time} · {item.title} · {item.bookingRef} · {item.description}</p>)}
              {reminders.length === 0 ? <p>No reminders for this filter.</p> : null}
            </section>
          </>
        )}
      </div>
    </main>
  );
}

function groupDocs(documents, keyFn) {
  const map = new Map();
  documents.forEach((doc) => {
    const key = keyFn(doc);
    map.set(key, [...(map.get(key) || []), doc]);
  });
  return [...map.entries()].sort((a, b) => String(a[0]).localeCompare(String(b[0])));
}
