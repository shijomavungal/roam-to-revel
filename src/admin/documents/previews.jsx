import { companyInfo } from '../data/content';
import { formatDate, formatMoney } from '../lib/format';
import { resolveTipIcon } from '../lib/tipIcons';
import stackedLogo from '../../img/Roam-To-Revel-Stacked-Logo.png';

const PLACE_KINDS = ['activity', 'attraction', 'hotel'];
const longDate = (iso) => {
  const d = new Date(`${iso}T00:00:00`);
  return Number.isNaN(d.getTime()) ? '' : d.toLocaleDateString('en-GB', { day: 'numeric', month: 'long' });
};

// One bullet, written the way the agency's itinerary PDF reads:
//   "09:30 – Flight departure from London Stansted"
//   "Visit **Trevi Fountain** - Included"      "Optional* - Dinner near **Piazza Navona**"
function ItineraryLine({ block }) {
  const optional = block.inclusion === 'optional';
  const title = PLACE_KINDS.includes(block.kind) || block.kind === 'meal' ? <strong>{block.title}</strong> : block.title;
  return (
    <li>
      {block.time ? <>{block.time} – </> : null}
      {optional ? <>Optional* - </> : null}
      {title}
      {block.inclusion === 'included' && PLACE_KINDS.concat(['transfer']).includes(block.kind) ? ' - Included' : ''}
      {block.inclusion === 'not_included' ? ' - Not included' : ''}
      {block.detail ? <span className="pdf-note"> {block.detail}</span> : null}
    </li>
  );
}

export function ItineraryPreview({ customer, booking, revision }) {
  const destination = booking?.destination || 'Holiday';
  const lead = customer?.primaryContact || customer?.familyName || '';
  return (
    <article className="doc-sheet pdf-doc">
      <header className="pdf-head">
        <img src={stackedLogo} alt="Roam To Revel" />
        <h1>{destination} Holidays{lead ? ` – ${lead} & Family` : ''}</h1>
      </header>
      {revision.days.map((day, index) => (
        <section key={day.id} className="pdf-day">
          <h2>Day {day.dayNumber || index + 1}{day.date ? ` – ${longDate(day.date)}` : ''}{day.title ? ` | ${day.title}` : ''}</h2>
          {['Morning', 'Afternoon', 'Evening', 'Night'].map((period) => {
            const blocks = day.blocks.filter((block) => block.period === period);
            if (!blocks.length) return null;
            return (
              <div key={period} className="pdf-period">
                <h3>{period}</h3>
                <ul>{blocks.map((block) => <ItineraryLine key={block.id} block={block} />)}</ul>
              </div>
            );
          })}
        </section>
      ))}
    </article>
  );
}

export function LockPackPreview({ customer, booking, revision, allocation, terms, photoClause }) {
  return (
    <article className="doc-sheet">
      <ItineraryPreview customer={customer} booking={booking} revision={revision} />
      <div className="doc-body">
        <h3>Agreed package</h3>
        <p>{formatMoney(booking.packageAmount, 'INR')} for the whole group.</p>
        <h3>Payment terms</h3>
        <ul>
          {allocation.instalments.map((inst) => (
            <li key={inst.key}>{inst.label}: {inst.percent}% · {formatMoney(inst.expected)}</li>
          ))}
        </ul>
        <h3>Photo consent — {customer?.photoConsent}</h3>
        <p>{photoClause}</p>
        <h3>Terms and conditions</h3>
        {terms.split('\n').map((line) => <p key={line}>{line}</p>)}
        <p>{companyInfo.phones.map((phone) => `${phone.label} ${phone.value}`).join(' · ')}</p>
      </div>
    </article>
  );
}

const TIP_FLAGS = { Italy: '🇮🇹', Portugal: '🇵🇹', Greece: '🇬🇷' };

export function TipsPreview({ content }) {
  if (!content) return null;
  const sections = (content.sections || []).filter((section) => section.heading !== 'Your trip');
  const flag = TIP_FLAGS[content.country] || '';
  return (
    <article className="doc-sheet tips-doc">
      <header className="tips-head">
        <img src={stackedLogo} alt="Roam To Revel" />
        <div className="tips-title-block">
          <h1>{content.title}{flag ? ` ${flag}` : ''}</h1>
          <p className="tips-family">{content.family}</p>
        </div>
      </header>
      <div className="tips-body">
        {sections.map((section) => (
          <section key={section.heading} className="tips-section">
            <h2><span className="tips-emoji" aria-hidden="true">{resolveTipIcon(section)}</span> {String(section.heading).toUpperCase()}</h2>
            <ul>{section.items.map((item) => <li key={item}>{item}</li>)}</ul>
          </section>
        ))}
      </div>
      <footer className="tips-closing">
        <p className="tips-closing-title">❤ {content.closing || 'Have a Wonderful Journey!'}</p>
        <p>{content.closingThanks || 'Thank you for choosing Roam to Revel Holiday Planners.'}</p>
        <p>{content.closingWish || `We wish you a safe and memorable holiday${content.country ? ` in ${content.country}` : ''}.`}</p>
      </footer>
    </article>
  );
}

export function MoneyDoc({ doc, booking, customer }) {
  return (
    <article className="doc-sheet ticket">
      <p className="doc-kicker">{doc.kind === 'invoice' ? 'Invoice' : 'Receipt'}</p>
      <h2>{doc.number}</h2>
      <p>{customer?.familyName} · {booking?.reference || booking?.id}</p>
      <p>{formatDate(doc.date)} · {formatMoney(doc.amount)}</p>
      <p className="muted">Simulated document. Nothing was sent to a payment provider.</p>
    </article>
  );
}

export function TicketCard({ doc, travellers, showDownload = false }) {
  const who = doc.travellerIds?.includes('all')
    ? 'All travellers'
    : (doc.travellerIds || []).map((id) => travellers.find((item) => item.id === id)?.name || id).join(', ');
  return (
    <article className="ticket">
      <p className="doc-kicker">{doc.type}</p>
      <h3>{doc.name}</h3>
      {doc.description ? <p>{doc.description}</p> : null}
      <p>{who}</p>
      <p>{formatDate(doc.travelDate)} · Ref {doc.supplierRef || '—'}</p>
      {doc.fileName ? <p className="muted">{doc.fileName}</p> : null}
      {showDownload && doc.fileData ? (
        <p><a href={doc.fileData} download={doc.fileName || `${doc.name}.bin`}>Download file</a></p>
      ) : null}
      {showDownload && !doc.fileData ? <p className="muted">File attached at the desk; re-upload in admin to enable download here.</p> : null}
    </article>
  );
}
