// Human-friendly numbers, one serial per calendar year:
//   Enquiry / Booking reference  R2R-26-001
// A confirmed booking reuses its enquiry number — no separate booking id.
// The internal record id (enq-…, b-…) never changes, so links and history stay intact.

const pad = (n) => String(n).padStart(3, '0');

export function yearCode(iso) {
  const text = String(iso || '');
  return /^\d{4}/.test(text) ? text.slice(2, 4) : String(new Date().getFullYear()).slice(2);
}

export const enquiryNo = (enquiry) => enquiry?.number || enquiry?.id || '';

function nextSerial(values, prefix) {
  let max = 0;
  values.forEach((value) => {
    if (typeof value === 'string' && value.startsWith(prefix)) {
      const n = Number(value.slice(prefix.length));
      if (Number.isInteger(n) && n > max) max = n;
    }
  });
  return pad(max + 1);
}

export function nextEnquiryNumber(state, iso, extra = []) {
  const prefix = `R2R-${yearCode(iso)}-`;
  return prefix + nextSerial([...state.enquiries.map((item) => item.number), ...extra], prefix);
}

// Brings sample data and anything saved in a browser onto the shared numbering:
// enquiries get a number in the order they were received, and booking references
// that still use a separate id (RTR-B-#### or R2R-B-yy-nnn) are rewritten to the
// linked enquiry number wherever they appear in history.
export function migrateIdentifiers(state) {
  if (!state?.enquiries || !state?.bookings) return state;
  let next = state;

  const unnumbered = next.enquiries
    .filter((item) => !item.number)
    .sort((a, b) => String(a.submitted?.submittedAt || '').localeCompare(String(b.submitted?.submittedAt || '')));
  if (unnumbered.length) {
    const assigned = [];
    const numbers = new Map();
    unnumbered.forEach((item) => {
      const number = nextEnquiryNumber(next, item.submitted?.submittedAt, assigned);
      assigned.push(number);
      numbers.set(item.id, number);
    });
    next = { ...next, enquiries: next.enquiries.map((item) => (numbers.has(item.id) ? { ...item, number: numbers.get(item.id) } : item)) };
  }

  const enquiryById = new Map(next.enquiries.map((item) => [item.id, item]));
  const swaps = [];
  next.bookings.forEach((item) => {
    if (!item.reference) return;
    const target = enquiryNo(enquiryById.get(item.enquiryId));
    if (target && item.reference !== target) swaps.push([item.reference, target]);
  });
  if (swaps.length) {
    // Longer keys first so RTR-B-1042 is not partially matched by a shorter sibling.
    swaps.sort((a, b) => b[0].length - a[0].length);
    let text = JSON.stringify(next);
    swaps.forEach(([from, to]) => {
      text = text.split(from).join(to);
    });
    next = JSON.parse(text);
  }
  return next;
}
