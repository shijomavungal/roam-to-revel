import { Link, useParams } from 'react-router-dom';
import logo from '../../img/Roam-To-Revel-Official-Horizontal-Logo-400x99.png';
import { TicketCard } from '../documents/previews';
import { formatDate, isRepoDocument } from '../lib/format';
import { usePortal } from '../store/portalStore';
import { StatusPill } from '../components/ui';
import '../styles/admin.css';
import '../styles/admin-theme.css';

export function CustomerDocRepoPage() {
  const { bookingId } = useParams();
  return <RepoView key={bookingId} />;
}

function RepoView() {
  const { bookingId } = useParams();
  const { state } = usePortal();
  const booking = state.bookings.find((item) => item.id === bookingId);
  if (!booking) {
    return (
      <main className="wallet-page">
        <div className="wallet-wrap">
          <h1>Document repo not found</h1>
          <p>This link does not match a booking in this browser.</p>
        </div>
      </main>
    );
  }
  const customer = state.customers.find((item) => item.id === booking.customerId);
  const documents = state.documents
    .filter((doc) => doc.bookingId === booking.id && isRepoDocument(doc))
    .sort((a, b) => String(a.travelDate || '').localeCompare(String(b.travelDate || '')) || String(a.name).localeCompare(String(b.name)));

  return (
    <main className="wallet-page">
      <div className="wallet-wrap">
        <div className="wallet-brand">
          <img src={logo} alt="Roam To Revel" />
        </div>
        <header className="wallet-hero">
          <p className="doc-kicker">Supporting documents</p>
          <h1>{customer?.familyName}</h1>
          <p>{booking.reference || 'Booking'} · {booking.destination}</p>
          <p>{formatDate(booking.startDate)} – {formatDate(booking.endDate)}</p>
          <StatusPill value={documents.length ? 'Available' : 'Awaiting files'} />
        </header>
        <section className="card">
          <h2>Your trip file repo</h2>
          <p>These are the supporting documents for your booking. Download what you need, or keep this link for later.</p>
        </section>
        {documents.length === 0 ? (
          <section className="card">
            <h2>Nothing shared yet</h2>
            <p>Your planner will upload tickets and confirmations here. Check back once they send this link again.</p>
            <Link to="/admin/login">Staff sign-in</Link>
          </section>
        ) : (
          <section className="day-group">
            <h2>Documents</h2>
            {documents.map((doc) => (
              <TicketCard key={doc.id} doc={doc} travellers={booking.travellers} showDownload />
            ))}
          </section>
        )}
      </div>
    </main>
  );
}
