import { CATEGORY_DOC_TYPE, DOC_FILE_MAX_BYTES, REASON_STATUSES } from '../lib/constants';
import { isEmail, isMobile, mobileKey, nowIso, addDays } from '../lib/format';
import { allocatePayments, initialIsSettled } from '../lib/paymentAllocation';
import { evaluateRelease } from '../lib/releaseRules';
import { activePointRule } from '../lib/selectors';
import { calcReferralPoints, POINTS_METHOD } from '../lib/referralPoints';
import { enquiryNo, nextEnquiryNumber } from '../lib/identifiers';
import { draftRevision, lockedRevision } from '../lib/taskSuggestions';
import { checklistTemplate } from '../data/content';

const ok = (state, meta) => ({ state, meta });
const fail = (error) => ({ error });

function take(state, key, prefix) {
  const n = state.seq[key];
  return { id: `${prefix}-${n}`, state: { ...state, seq: { ...state.seq, [key]: n + 1 } } };
}

function log(state, entry) {
  const next = take(state, 'activity', 'act');
  return {
    ...next.state,
    activities: [
      {
        id: next.id,
        at: nowIso(),
        userId: state.session.userId,
        taskId: entry.taskId || null,
        enquiryId: entry.enquiryId || null,
        bookingId: entry.bookingId || null,
        reference: entry.reference || '',
        description: entry.description,
      },
      ...next.state.activities,
    ],
  };
}

function addComm(state, entry) {
  const next = take(state, 'comm', 'cm');
  return {
    ...next.state,
    communications: [
      {
        id: next.id,
        at: nowIso(),
        deliveryStatus: 'Simulated — not delivered',
        document: entry.summary,
        ...entry,
      },
      ...next.state.communications,
    ],
  };
}

function patchById(list, id, updater) {
  return list.map((item) => (item.id === id ? updater(item) : item));
}

function customerOf(state, customerId) {
  return state.customers.find((item) => item.id === customerId) || null;
}

function enquiryOf(state, enquiryId) {
  return state.enquiries.find((item) => item.id === enquiryId) || null;
}

function bookingOf(state, bookingId) {
  return state.bookings.find((item) => item.id === bookingId) || null;
}

function bookingFor(state, enquiryId) {
  return state.bookings.find((item) => item.enquiryId === enquiryId) || null;
}

function itineraryOf(state, enquiryId) {
  return state.itineraries.find((item) => item.enquiryId === enquiryId) || null;
}

function recipientsOrFail(state, customerId, contactIds) {
  const customer = customerOf(state, customerId);
  const recipients = (customer?.contacts || []).filter((contact) => contactIds?.includes(contact.id));
  if (!recipients.length) return { error: 'Choose at least one contact.' };
  return { recipients };
}

function checklistFor(bookingId) {
  return checklistTemplate.map((item, index) => ({
    id: `${bookingId}-chk-${index}`,
    category: item.category,
    label: item.label,
    done: false,
  }));
}

function cloneDays(days, suffix) {
  return days.map((item, dayIndex) => ({
    ...item,
    id: `${item.id}-${suffix}-${dayIndex}`,
    blocks: item.blocks.map((block, blockIndex) => ({
      ...block,
      id: `${block.id}-${suffix}-${blockIndex}`,
    })),
  }));
}

function submittedFromPayload(payload) {
  const traveller = payload.traveller || {};
  const trip = payload.trip || {};
  const mobile = traveller.whatsapp || `${traveller.whatsappCountryCode || ''} ${traveller.whatsappNumber || ''}`.trim();
  return {
    fullName: String(traveller.fullName || '').trim(),
    email: String(traveller.email || '').trim(),
    mobile,
    groupType: traveller.groupType || '',
    adults: Number(traveller.adults || 0),
    children: Number(traveller.children || 0),
    destinations: trip.destinationCertainty === 'surprise' ? 'Surprise me' : trip.destinations || '',
    departureDate: trip.departureDate || '',
    returnDate: trip.returnDate || '',
    flyFrom: trip.flyFrom || '',
    budgetAmount: payload.budget?.amount || '',
    budgetCurrency: payload.budget?.currency || 'INR',
    accommodationTypes: payload.budget?.accommodationTypes || [],
    specialRequirements: payload.importantBits?.specialRequirements || [],
    notes: payload.personalTouch?.additionalNotes || payload.personalTouch?.dreamExperience || '',
    source: 'Website',
    submittedAt: payload.submittedAt,
  };
}

export function login(state, { email, password }) {
  if (!isEmail(email)) return fail('Enter a valid email address.');
  if (!String(password || '').trim()) return fail('Enter a password.');
  const found = state.users.find((user) => user.email.toLowerCase() === String(email).trim().toLowerCase());
  if (found && found.status !== 'Active') return fail('This account is inactive.');
  return ok({ ...state, session: { userId: found?.id || 'usr-henin' } });
}

export function logout(state) {
  return ok({ ...state, session: { userId: null } });
}

export function saveUser(state, payload) {
  const name = String(payload.name || '').trim();
  const email = String(payload.email || '').trim();
  const mobile = String(payload.mobile || '').trim();
  if (!name) return fail('Name is required.');
  if (!isEmail(email)) return fail('Enter a valid email address.');
  if (!isMobile(mobile)) return fail('Enter a valid mobile number.');
  const duplicate = state.users.find((user) => user.email.toLowerCase() === email.toLowerCase() && user.id !== payload.id);
  if (duplicate) return fail('Another user already uses this email.');
  if (!payload.id) {
    if (!String(payload.password || '').trim()) return fail('Password is required for a new user.');
    const next = take(state, 'user', 'usr');
    return ok({
      ...next.state,
      users: [...next.state.users, { id: next.id, name, email, mobile, password: payload.password, status: payload.status || 'Active' }],
    });
  }
  const current = state.users.find((user) => user.id === payload.id);
  if (!current) return fail('User not found.');
  return ok({
    ...state,
    users: patchById(state.users, payload.id, (user) => ({
      ...user,
      name,
      email,
      mobile,
      status: payload.status || user.status,
      password: String(payload.password || '').trim() ? payload.password : user.password,
    })),
  });
}

export function deleteUser(state, { id }) {
  if (state.session.userId === id) return fail('You cannot delete the signed-in user.');
  const used = state.bookings.some((booking) => booking.coordinatorId === id) || state.tasks.some((task) => task.assignedTo === id);
  if (used) return fail('This user is still assigned to a booking or task.');
  return ok({ ...state, users: state.users.filter((user) => user.id !== id) });
}

function primaryContact(name, mobile, email, id) {
  return { id, name, relationship: 'Primary', mobile, email, primary: true, includeInCommunication: true };
}

export function saveCustomer(state, payload) {
  const familyName = String(payload.familyName || '').trim();
  const primaryName = String(payload.primaryContact || '').trim();
  const email = String(payload.email || '').trim();
  const mobile = String(payload.mobile || '').trim();
  if (!familyName || !primaryName) return fail('Family name and primary contact are required.');
  if (!isEmail(email)) return fail('Enter a valid email address.');
  if (!isMobile(mobile)) return fail('Enter a valid mobile number.');
  const clash = state.customers.find((item) => mobileKey(item.mobile) === mobileKey(mobile) && item.id !== payload.id);
  if (clash && !payload.allowDuplicate) {
    return { error: 'A customer with this mobile number already exists.', meta: { existingCustomerId: clash.id } };
  }
  if (!payload.id) {
    const next = take(state, 'customer', 'cus');
    const contactId = `ct-${next.id}`;
    const record = {
      id: next.id,
      familyName,
      primaryContact: primaryName,
      mobile,
      email,
      contacts: [primaryContact(primaryName, mobile, email, contactId)],
      socialHandles: payload.socialHandles || '',
      photoConsent: payload.photoConsent || 'Pending',
      notes: payload.notes || '',
      createdAt: nowIso(),
      status: payload.status || 'Active',
    };
    return ok(log({ ...next.state, customers: [...next.state.customers, record] }, { description: `Customer ${familyName} created`, reference: next.id }), { customerId: next.id });
  }
  const current = customerOf(state, payload.id);
  if (!current) return fail('Customer not found.');
  return ok({
    ...state,
    customers: patchById(state.customers, payload.id, (customer) => ({
      ...customer,
      familyName,
      primaryContact: primaryName,
      mobile,
      email,
      socialHandles: payload.socialHandles || '',
      photoConsent: payload.photoConsent || customer.photoConsent,
      notes: payload.notes || '',
      status: payload.status || customer.status,
      contacts: customer.contacts.map((contact) => contact.primary ? { ...contact, name: primaryName, mobile, email } : contact),
    })),
  });
}

export function deleteCustomer(state, { id }) {
  const used = state.enquiries.some((item) => item.customerId === id) || state.bookings.some((item) => item.customerId === id);
  if (used) return fail('This customer has enquiries or bookings and cannot be deleted.');
  return ok({
    ...state,
    customers: state.customers.filter((item) => item.id !== id),
    referrers: state.referrers.map((item) => (item.customerId === id ? { ...item, customerId: null } : item)),
  });
}

export function saveContact(state, payload) {
  const customer = customerOf(state, payload.customerId);
  if (!customer) return fail('Customer not found.');
  const name = String(payload.name || '').trim();
  const mobile = String(payload.mobile || '').trim();
  const email = String(payload.email || '').trim();
  if (!name) return fail('Contact name is required.');
  if (!isMobile(mobile)) return fail('Enter a valid mobile number.');
  if (email && !isEmail(email)) return fail('Enter a valid email address.');
  let contacts;
  if (!payload.id) {
    const next = take(state, 'contact', 'ct');
    contacts = [...customer.contacts, {
      id: next.id,
      name,
      relationship: payload.relationship || '',
      mobile,
      email,
      primary: false,
      includeInCommunication: Boolean(payload.includeInCommunication),
    }];
    state = next.state;
  } else {
    contacts = customer.contacts.map((contact) => contact.id === payload.id ? {
      ...contact,
      name,
      relationship: payload.relationship || '',
      mobile,
      email,
      includeInCommunication: Boolean(payload.includeInCommunication),
    } : contact);
  }
  return ok({
    ...state,
    customers: patchById(state.customers, customer.id, (item) => ({ ...item, contacts })),
  });
}

export function deleteContact(state, { customerId, contactId }) {
  const customer = customerOf(state, customerId);
  const contact = customer?.contacts.find((item) => item.id === contactId);
  if (!contact) return fail('Contact not found.');
  if (contact.primary) return fail('Choose another primary contact before removing this one.');
  return ok({
    ...state,
    customers: patchById(state.customers, customerId, (item) => ({
      ...item,
      contacts: item.contacts.filter((entry) => entry.id !== contactId),
    })),
  });
}

export function makePrimary(state, { customerId, contactId }) {
  const customer = customerOf(state, customerId);
  const contact = customer?.contacts.find((item) => item.id === contactId);
  if (!contact) return fail('Contact not found.');
  return ok(log({
    ...state,
    customers: patchById(state.customers, customerId, (item) => ({
      ...item,
      primaryContact: contact.name,
      mobile: contact.mobile,
      email: contact.email || item.email,
      contacts: item.contacts.map((entry) => ({ ...entry, primary: entry.id === contactId })),
    })),
  }, { description: `Primary contact changed to ${contact.name}`, enquiryId: null, reference: customerId }));
}

export function setEnquiryStatus(state, { enquiryId, status, reason }) {
  const enquiry = enquiryOf(state, enquiryId);
  if (!enquiry) return fail('Enquiry not found.');
  if (enquiry.duplicateOfCustomerId && !enquiry.customerId) return fail('Resolve the duplicate customer before changing status.');
  if (REASON_STATUSES.includes(status) && !String(reason || '').trim()) return fail('A reason is required.');
  if (status === 'Converted to Itinerary' && !itineraryOf(state, enquiryId)) return fail('Start the itinerary before using this status.');
  const next = {
    ...state,
    enquiries: patchById(state.enquiries, enquiryId, (item) => ({
      ...item,
      status,
      lostReason: REASON_STATUSES.includes(status) ? reason.trim() : item.lostReason,
    })),
  };
  return ok(log(next, { enquiryId, bookingId: bookingFor(state, enquiryId)?.id || null, description: `Enquiry marked ${status}${REASON_STATUSES.includes(status) ? `: ${reason.trim()}` : ''}` }));
}

export function mapReferrer(state, { enquiryId, referrerId }) {
  const enquiry = enquiryOf(state, enquiryId);
  if (!enquiry) return fail('Enquiry not found.');
  return ok(log({
    ...state,
    enquiries: patchById(state.enquiries, enquiryId, (item) => ({ ...item, referrerId: referrerId || null })),
  }, { enquiryId, description: referrerId ? 'Enquiry mapped to a referrer' : 'Referrer removed from enquiry' }));
}

export function linkEnquiryCustomer(state, { enquiryId, customerId }) {
  if (!customerOf(state, customerId)) return fail('Customer not found.');
  return ok({
    ...state,
    enquiries: patchById(state.enquiries, enquiryId, (item) => ({
      ...item,
      customerId,
      duplicateOfCustomerId: null,
      pendingProfile: null,
    })),
  });
}

export function resolveDuplicate(state, { enquiryId, mode }) {
  const enquiry = enquiryOf(state, enquiryId);
  if (!enquiry?.duplicateOfCustomerId) return fail('This enquiry is not waiting on a duplicate review.');
  if (mode === 'existing') {
    const next = {
      ...state,
      enquiries: patchById(state.enquiries, enquiryId, (item) => ({
        ...item,
        customerId: item.duplicateOfCustomerId,
        duplicateOfCustomerId: null,
        pendingProfile: null,
      })),
    };
    return ok(log(next, { enquiryId, description: 'Enquiry linked to the existing customer' }));
  }
  const profile = enquiry.pendingProfile;
  if (!profile) return fail('The submitted customer details are missing.');
  const created = saveCustomer(state, { ...profile, socialHandles: '', photoConsent: 'Pending', notes: 'Created after a duplicate-mobile review.', status: 'Active', allowDuplicate: true });
  if (created.error) return created;
  const customerId = created.meta.customerId;
  return ok(log({
    ...created.state,
    enquiries: patchById(created.state.enquiries, enquiryId, (item) => ({
      ...item,
      customerId,
      duplicateOfCustomerId: null,
      pendingProfile: null,
    })),
  }, { enquiryId, description: 'A separate customer was created after duplicate review' }));
}

export function saveReferrer(state, payload) {
  const name = String(payload.name || '').trim();
  const mobile = String(payload.mobile || '').trim();
  const email = String(payload.email || '').trim();
  if (!name) return fail('Name is required.');
  if (!isMobile(mobile)) return fail('Enter a valid mobile number.');
  if (email && !isEmail(email)) return fail('Enter a valid email address.');
  if (!payload.id) {
    const next = take(state, 'referrer', 'ref');
    return ok({
      ...next.state,
      referrers: [...next.state.referrers, { id: next.id, name, mobile, email, notes: payload.notes || '', customerId: payload.customerId || null }],
    });
  }
  return ok({
    ...state,
    referrers: patchById(state.referrers, payload.id, (item) => ({
      ...item,
      name,
      mobile,
      email,
      notes: payload.notes || '',
      customerId: payload.customerId || null,
    })),
  });
}

export function deleteReferrer(state, { id }) {
  if (state.enquiries.some((item) => item.referrerId === id) || state.pointAwards.some((item) => item.referrerId === id)) {
    return fail('This referrer is linked to an enquiry or points award.');
  }
  return ok({ ...state, referrers: state.referrers.filter((item) => item.id !== id) });
}

export function savePointRule(state, payload) {
  const name = String(payload.name || '').trim();
  const points = Number(payload.points);
  const perAmount = Number(payload.perAmount);
  if (!name) return fail('Configuration name is required.');
  if (!Number.isFinite(points) || points <= 0) return fail('Enter the points to award.');
  if (!Number.isFinite(perAmount) || perAmount <= 0) return fail('Enter the net trip amount that earns those points.');
  if (!payload.effectiveDate) return fail('Effective date is required.');
  const record = {
    name,
    points,
    perAmount,
    method: POINTS_METHOD,
    effectiveDate: payload.effectiveDate,
    status: payload.status || 'Active',
    description: payload.description || '',
  };
  if (!payload.id) {
    const next = take(state, 'rule', 'rule');
    return ok({ ...next.state, pointRules: [...next.state.pointRules, { id: next.id, ...record }] });
  }
  return ok({ ...state, pointRules: patchById(state.pointRules, payload.id, (item) => ({ ...item, ...record })) });
}

export function deletePointRule(state, { id }) {
  if (state.pointAwards.some((item) => item.ruleId === id)) return fail('This rule has already been used for an award.');
  return ok({ ...state, pointRules: state.pointRules.filter((item) => item.id !== id) });
}

export function receivePublicEnquiry(state, payload) {
  const submitted = submittedFromPayload(payload);
  if (!submitted.fullName || !submitted.mobile) return fail('The enquiry is missing a name or mobile number.');
  if (state.enquiries.some((item) => item.submitted?.submittedAt === submitted.submittedAt && item.submitted?.email === submitted.email)) {
    return ok(state);
  }
  let next = state;
  let referrerId = null;
  const heard = payload.personalTouch?.heardAbout;
  if (heard?.channel === 'referral' && heard.referrer?.name) {
    const refMobile = heard.referrer.whatsapp || '';
    const existing = next.referrers.find((item) => (mobileKey(refMobile) && mobileKey(item.mobile) === mobileKey(refMobile)) || item.name.toLowerCase() === heard.referrer.name.trim().toLowerCase());
    if (existing) referrerId = existing.id;
    else {
      const created = saveReferrer(next, { name: heard.referrer.name.trim(), mobile: refMobile || submitted.mobile, email: heard.referrer.email || '', notes: 'Added from a website enquiry.', customerId: null });
      if (!created.error) {
        next = created.state;
        referrerId = next.referrers.at(-1).id;
      }
    }
  }
  const match = next.customers.find((item) => mobileKey(item.mobile) === mobileKey(submitted.mobile));
  const nameDiffers = match && (match.primaryContact.trim().toLowerCase() !== submitted.fullName.toLowerCase() || match.email.trim().toLowerCase() !== submitted.email.toLowerCase());
  const enq = take(next, 'enquiry', 'enq');
  next = enq.state;
  let customerId = null;
  let duplicateOfCustomerId = null;
  let pendingProfile = null;
  if (match && nameDiffers) {
    duplicateOfCustomerId = match.id;
    const last = submitted.fullName.split(' ').filter(Boolean).slice(-1)[0] || submitted.fullName;
    pendingProfile = {
      familyName: submitted.groupType === 'family' ? `${last} family` : submitted.fullName,
      primaryContact: submitted.fullName,
      mobile: submitted.mobile,
      email: submitted.email,
    };
  } else if (match) {
    customerId = match.id;
  } else {
    const last = submitted.fullName.split(' ').filter(Boolean).slice(-1)[0] || submitted.fullName;
    const created = saveCustomer(next, {
      familyName: submitted.groupType === 'family' ? `${last} family` : submitted.fullName,
      primaryContact: submitted.fullName,
      mobile: submitted.mobile,
      email: submitted.email,
      socialHandles: '',
      photoConsent: 'Pending',
      notes: 'Created automatically from the website enquiry.',
      status: 'Active',
    });
    if (created.error) return created;
    next = created.state;
    customerId = created.meta.customerId;
  }
  const record = {
    id: enq.id,
    number: nextEnquiryNumber(next, submitted.submittedAt),
    customerId,
    duplicateOfCustomerId,
    status: 'New',
    referrerId,
    lostReason: '',
    pendingProfile,
    submitted,
    form: payload,
  };
  next = {
    ...next,
    enquiries: [record, ...next.enquiries],
  };
  return ok(log(next, { enquiryId: enq.id, description: customerId ? 'Enquiry received and linked to a customer' : 'Enquiry received. Mobile matches a customer with different details.' }), { enquiryId: enq.id, duplicate: Boolean(duplicateOfCustomerId) });
}

export function startItinerary(state, { enquiryId }) {
  const enquiry = enquiryOf(state, enquiryId);
  if (!enquiry) return fail('Enquiry not found.');
  if (!enquiry.customerId) return fail('Link a customer before preparing the itinerary.');
  if (['Lost / Not Proceeding', 'Rejected', 'Closed'].includes(enquiry.status)) return fail('This enquiry is closed.');
  if (itineraryOf(state, enquiryId)) {
    return ok({
      ...state,
      enquiries: patchById(state.enquiries, enquiryId, (item) => ({ ...item, status: 'Converted to Itinerary' })),
    });
  }
  const customer = customerOf(state, enquiry.customerId);
  const start = enquiry.submitted?.departureDate || new Date().toISOString().slice(0, 10);
  const destination = enquiry.submitted?.destinations || 'Destination to confirm';
  const itinerary = {
    id: `it-${enquiryId}`,
    enquiryId,
    revisions: [{
      number: 1,
      createdAt: nowIso(),
      modifiedBy: state.session.userId,
      notes: 'Draft started from the enquiry.',
      sharingStatus: 'Not shared',
      approvalStatus: 'Draft',
      locked: false,
      packageAmount: null,
      currency: 'INR',
      days: [{
        id: `${enquiryId}-d1`,
        dayNumber: 1,
        date: start,
        title: `Arrival — ${destination}`,
        blocks: [{
          id: `${enquiryId}-b1`,
          period: 'Morning',
          time: '10:00',
          title: `Travel to ${destination}`,
          detail: `Plan for ${customer?.familyName || 'the family'}.`,
          kind: 'flight',
          inclusion: 'included',
        }],
      }],
    }],
  };
  const next = {
    ...state,
    itineraries: [...state.itineraries, itinerary],
    enquiries: patchById(state.enquiries, enquiryId, (item) => ({ ...item, status: 'Converted to Itinerary' })),
  };
  return ok(log(next, { enquiryId, description: 'Enquiry converted to itinerary' }));
}

export function saveItineraryDraft(state, { enquiryId, days, notes }) {
  const itinerary = itineraryOf(state, enquiryId);
  const draft = draftRevision(itinerary);
  if (!draft) return fail('The itinerary is locked. Start an amendment to make changes.');
  if (draft.sharingStatus === 'Shared') return fail('This revision has been shared. Create a new revision before editing.');
  if (!days?.length) return fail('Add at least one day.');
  return ok({
    ...state,
    itineraries: patchById(state.itineraries, itinerary.id, (item) => ({
      ...item,
      revisions: item.revisions.map((rev) => rev.number === draft.number ? { ...rev, days, notes: notes ?? rev.notes, modifiedBy: state.session.userId } : rev),
    })),
  });
}

export function shareItinerary(state, { enquiryId, contactIds, channel }) {
  const enquiry = enquiryOf(state, enquiryId);
  const itinerary = itineraryOf(state, enquiryId);
  const draft = draftRevision(itinerary);
  if (!draft) return fail('There is no draft to share.');
  const picked = recipientsOrFail(state, enquiry.customerId, contactIds);
  if (picked.error) return picked;
  let next = {
    ...state,
    itineraries: patchById(state.itineraries, itinerary.id, (item) => ({
      ...item,
      revisions: item.revisions.map((rev) => rev.number === draft.number ? { ...rev, sharingStatus: 'Shared' } : rev),
    })),
  };
  next = addComm(next, {
    enquiryId,
    bookingId: bookingFor(state, enquiryId)?.id || null,
    channel,
    recipients: picked.recipients.map((item) => ({ name: item.name, email: item.email, mobile: item.mobile })),
    subject: `Itinerary revision ${draft.number}`,
    summary: draft.number > 1 ? 'Revised itinerary shared' : 'Itinerary shared',
    sentBy: state.session.userId,
  });
  return ok(log(next, { enquiryId, description: `Itinerary revision ${draft.number} shared` }));
}

export function reviseItinerary(state, { enquiryId, notes }) {
  const itinerary = itineraryOf(state, enquiryId);
  const draft = draftRevision(itinerary);
  if (!draft) return fail('Start an amendment. The approved itinerary is locked.');
  if (draft.sharingStatus !== 'Shared') return fail('Share this draft before opening another revision.');
  const number = Math.max(...itinerary.revisions.map((rev) => rev.number)) + 1;
  const copy = {
    ...draft,
    number,
    createdAt: nowIso(),
    modifiedBy: state.session.userId,
    notes: notes || 'Revision after customer feedback.',
    sharingStatus: 'Not shared',
    approvalStatus: 'Draft',
    locked: false,
    days: cloneDays(draft.days, `r${number}`),
  };
  const next = {
    ...state,
    itineraries: patchById(state.itineraries, itinerary.id, (item) => ({
      ...item,
      revisions: item.revisions.map((rev) => rev.number === draft.number ? { ...rev, locked: true, approvalStatus: rev.approvalStatus === 'Approved' ? 'Approved' : 'Superseded' } : rev).concat(copy),
    })),
  };
  return ok(log(next, { enquiryId, description: `Itinerary revised. Revision ${number} is the current draft.` }));
}

export function approveAndLock(state, { enquiryId, packageAmount, notes }) {
  const amount = Math.round(Number(packageAmount));
  if (!Number.isFinite(amount) || amount <= 0) return fail('Enter the agreed package price for the whole group.');
  const enquiry = enquiryOf(state, enquiryId);
  const itinerary = itineraryOf(state, enquiryId);
  const draft = draftRevision(itinerary);
  if (!draft) return fail('There is no open revision to lock.');
  if (draft.sharingStatus !== 'Shared') return fail('Share the itinerary with the customer before locking it.');
  const customer = customerOf(state, enquiry.customerId);
  let next = {
    ...state,
    itineraries: patchById(state.itineraries, itinerary.id, (item) => ({
      ...item,
      revisions: item.revisions.map((rev) => rev.number === draft.number ? {
        ...rev,
        locked: true,
        approvalStatus: 'Approved',
        packageAmount: amount,
        notes: notes || rev.notes,
        modifiedBy: state.session.userId,
      } : rev),
    })),
  };
  let booking = bookingFor(next, enquiryId);
  if (!booking) {
    const id = `b-${enquiryId}`;
    const submitted = enquiry.submitted || {};
    const count = Math.max(1, Number(submitted.adults || 0) + Number(submitted.children || 0));
    booking = {
      id,
      enquiryId,
      customerId: enquiry.customerId,
      reference: null,
      status: 'Awaiting Deposit',
      destination: (submitted.destinations || 'Trip').split(',')[0].trim() || 'Trip',
      startDate: submitted.departureDate || draft.days[0]?.date || '',
      endDate: submitted.returnDate || draft.days.at(-1)?.date || '',
      packageAmount: amount,
      coordinatorId: null,
      lockPackSharedAt: null,
      instalmentRequests: { initial: null, second: null, final: null },
      visualization: { fileName: '', status: 'Not Shared', sharedAt: null },
      tips: { status: 'Draft', templateId: null, content: null, sharedAt: null },
      checklist: checklistFor(id),
      travellers: Array.from({ length: count }, (_, index) => ({
        id: `${id}-tr-${index + 1}`,
        name: index === 0 ? customer?.primaryContact || 'Lead traveller' : `Traveller ${index + 1}`,
      })),
      releasedAt: null,
      releasedBy: null,
      tripCompletedAt: null,
    };
    next = { ...next, bookings: [...next.bookings, booking] };
  } else {
    next = {
      ...next,
      bookings: patchById(next.bookings, booking.id, (item) => ({ ...item, packageAmount: amount, destination: item.destination })),
    };
  }
  next = log(next, { enquiryId, bookingId: booking.id, description: `Itinerary approved and locked at ₹${amount.toLocaleString('en-IN')}` });
  return ok(next, { bookingId: booking.id });
}

export function startAmendment(state, { enquiryId, notes }) {
  const itinerary = itineraryOf(state, enquiryId);
  if (draftRevision(itinerary)) return fail('An open revision already exists.');
  const locked = lockedRevision(itinerary);
  if (!locked) return fail('Lock an approved itinerary before amending it.');
  const number = Math.max(...itinerary.revisions.map((rev) => rev.number)) + 1;
  const copy = {
    ...locked,
    number,
    createdAt: nowIso(),
    modifiedBy: state.session.userId,
    notes: notes || 'Amendment opened.',
    sharingStatus: 'Not shared',
    approvalStatus: 'Draft',
    locked: false,
    days: cloneDays(locked.days, `a${number}`),
  };
  const next = {
    ...state,
    itineraries: patchById(state.itineraries, itinerary.id, (item) => ({ ...item, revisions: [...item.revisions, copy] })),
  };
  return ok(log(next, { enquiryId, bookingId: bookingFor(state, enquiryId)?.id || null, description: `Amendment initiated. Revision ${number} opened.` }));
}

export function shareDocument(state, { bookingId, contactIds, channel, summary, subject }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  const picked = recipientsOrFail(state, booking.customerId, contactIds);
  if (picked.error) return picked;
  const next = addComm(state, {
    enquiryId: booking.enquiryId,
    bookingId,
    channel,
    recipients: picked.recipients.map((item) => ({ name: item.name, email: item.email, mobile: item.mobile })),
    subject,
    summary,
    sentBy: state.session.userId,
  });
  return ok(next);
}

export function shareLockPack(state, payload) {
  const shared = shareDocument(state, { ...payload, summary: 'Booking Lock Pack shared', subject: 'Booking lock pack and terms' });
  if (shared.error) return shared;
  const booking = bookingOf(shared.state, payload.bookingId);
  const next = {
    ...shared.state,
    bookings: patchById(shared.state.bookings, booking.id, (item) => ({ ...item, lockPackSharedAt: item.lockPackSharedAt || nowIso() })),
  };
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId: booking.id, description: 'Booking Lock Pack shared' }));
}

export function requestInstalment(state, { bookingId, key, dueDate, contactIds, channel }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  if (key === 'initial' && !booking.lockPackSharedAt) return fail('Share the Booking Lock Pack and terms before requesting the deposit.');
  if (key === 'second' && booking.visualization?.status !== 'Shared') return fail('Share the itinerary visualization before requesting the second payment.');
  if (key === 'final' && booking.status !== 'Confirmed') return fail('The final payment is requested on a confirmed booking.');
  if (!dueDate) return fail('Enter a due date.');
  const allocation = allocatePayments(booking.packageAmount, state.transactions.filter((tx) => tx.bookingId === bookingId), booking.instalmentRequests);
  const inst = allocation.instalments.find((item) => item.key === key);
  if (!inst) return fail('Unknown instalment.');
  if (inst.status === 'Paid') return fail('This instalment is already paid.');
  const picked = recipientsOrFail(state, booking.customerId, contactIds);
  if (picked.error) return picked;
  const link = `https://pay.roamtorevel.example/${bookingId}/${key}/${Date.now().toString().slice(-6)}`;
  let next = {
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({
      ...item,
      instalmentRequests: { ...item.instalmentRequests, [key]: { sentAt: nowIso(), dueDate, link } },
    })),
  };
  const inv = take(next, 'invoice', 'inv');
  next = {
    ...inv.state,
    invoices: [{ id: inv.id, number: `INV-${2400 + inv.state.invoices.length}`, bookingId, date: nowIso().slice(0, 10), amount: inst.outstanding, instalment: key, kind: 'invoice' }, ...inv.state.invoices],
  };
  next = addComm(next, {
    enquiryId: booking.enquiryId,
    bookingId,
    channel,
    recipients: picked.recipients.map((item) => ({ name: item.name, email: item.email, mobile: item.mobile })),
    subject: `${inst.label} request`,
    summary: 'Payment request shared',
    sentBy: state.session.userId,
  });
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId, description: `${inst.label} requested. The link does not mark it paid.`, reference: link }));
}

export function recordPayment(state, payload) {
  const booking = bookingOf(state, payload.bookingId);
  if (!booking) return fail('Booking not found.');
  const amount = Math.round(Number(payload.amount));
  if (!Number.isFinite(amount) || amount <= 0) return fail('Enter the amount received.');
  if (!payload.date) return fail('Enter the payment date.');
  if (!payload.method) return fail('Choose a payment method.');
  const txId = take(state, 'tx', 'tx');
  let next = {
    ...txId.state,
    transactions: [{
      id: txId.id,
      bookingId: booking.id,
      amount,
      date: payload.date,
      method: payload.method,
      reference: payload.reference || '',
      notes: payload.notes || '',
      recordedBy: state.session.userId,
    }, ...txId.state.transactions],
  };
  const rc = take(next, 'receipt', 'rc');
  next = {
    ...rc.state,
    receipts: [{ id: rc.id, number: `RCT-${3000 + rc.state.receipts.length}`, bookingId: booking.id, date: payload.date, amount, transactionId: txId.id, kind: 'receipt' }, ...rc.state.receipts],
  };
  const allocation = allocatePayments(booking.packageAmount, next.transactions.filter((tx) => tx.bookingId === booking.id), booking.instalmentRequests);
  let confirmedNow = false;
  if (booking.status !== 'Confirmed' && !booking.reference && initialIsSettled(allocation)) {
    if (!booking.lockPackSharedAt) return fail('Share the lock pack before the deposit can confirm the booking.');
    const coordinatorId = payload.coordinatorId || booking.coordinatorId;
    if (!coordinatorId) return fail('Choose the responsible travel coordinator to confirm the booking.');
    const enquiry = enquiryOf(next, booking.enquiryId);
    const reference = enquiryNo(enquiry);
    if (!reference) return fail('Enquiry number is missing; cannot confirm the booking.');
    next = {
      ...next,
      bookings: patchById(next.bookings, booking.id, (item) => ({
        ...item,
        status: 'Confirmed',
        reference,
        coordinatorId,
      })),
    };
    confirmedNow = true;
    next = log(next, { enquiryId: booking.enquiryId, bookingId: booking.id, description: `Deposit received and booking confirmed. Reference ${reference}.`, reference });
  }
  next = log(next, { enquiryId: booking.enquiryId, bookingId: booking.id, description: `Payment of ₹${amount.toLocaleString('en-IN')} received`, reference: payload.reference || txId.id });
  return ok(next, { confirmed: confirmedNow });
}

export function assignCoordinator(state, { bookingId, coordinatorId }) {
  const booking = bookingOf(state, bookingId);
  const user = state.users.find((item) => item.id === coordinatorId && item.status === 'Active');
  if (!booking || !user) return fail('Choose an active coordinator.');
  return ok(log({
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({ ...item, coordinatorId })),
  }, { enquiryId: booking.enquiryId, bookingId, description: `Responsible coordinator changed to ${user.name}` }));
}

export function createTasks(state, { bookingId, suggestions }) {
  const chosen = (suggestions || []).filter((item) => item.selected).map((item) => ({
    name: item.name,
    category: item.category,
    description: item.description || '',
    dueDate: item.dueDate,
    travelDate: item.travelDate,
    assignedTo: item.assignedTo,
    details: item.details || {},
  }));
  return saveBookingTasks(state, { bookingId, tasks: chosen });
}

export function saveBookingTasks(state, { bookingId, tasks }) {
  const booking = bookingOf(state, bookingId);
  if (!booking?.reference) return fail('Confirm the booking before creating operational tasks.');
  const rows = Array.isArray(tasks) ? tasks : [];
  if (!rows.length) return fail('Add at least one task.');
  for (const item of rows) {
    if (!String(item.name || '').trim()) return fail('Each task needs a title.');
    if (!String(item.dueDate || '').trim()) return fail('Each task needs a Complete by date.');
    if (!String(item.category || '').trim()) return fail('Choose a task type for every task.');
    if (!item.assignedTo) return fail('Assign every task to a user.');
    const budget = Number(item.estimatedCost);
    if (!Number.isFinite(budget) || budget <= 0) return fail('Each task needs a budget amount greater than zero.');
    if (item.id) {
      const existing = state.tasks.find((task) => task.id === item.id);
      if (existing?.taskStatus === 'Done') return fail('Completed tasks cannot be modified.');
    }
  }
  let next = state;
  let created = 0;
  let updated = 0;
  rows.forEach((item) => {
    const name = String(item.name || '').trim();
    const description = String(item.description || '').trim();
    const dueDate = item.dueDate;
    const category = item.category;
    const assignedTo = item.assignedTo || booking.coordinatorId;
    const estimatedCost = Number(item.estimatedCost) || 0;
    const details = item.details && typeof item.details === 'object' ? item.details : {};
    const travelDate = details.date || details.checkIn || item.travelDate || dueDate || booking.startDate;
    if (item.id && next.tasks.some((task) => task.id === item.id)) {
      next = {
        ...next,
        tasks: patchById(next.tasks, item.id, (task) => ({
          ...task,
          name,
          description,
          dueDate,
          travelDate,
          category,
          assignedTo,
          estimatedCost,
          details,
        })),
      };
      updated += 1;
      return;
    }
    const taken = take(next, 'task', 't');
    next = taken.state;
    next = {
      ...next,
      tasks: [
        {
          id: taken.id,
          bookingId,
          name,
          category,
          description,
          dueDate,
          travelDate,
          assignedTo,
          details,
          taskStatus: 'Open',
          bookingProgress: 'Not Started',
          estimatedCost,
          actualCost: 0,
          currency: 'INR',
          supplierRef: '',
          nextFollowUp: '',
          blocker: '',
          notes: '',
          activities: [],
          replacementOf: null,
        },
        ...next.tasks,
      ],
    };
    created += 1;
  });
  const parts = [];
  if (created) parts.push(`${created} created`);
  if (updated) parts.push(`${updated} updated`);
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId, description: `Tasks ${parts.join(', ')}` }));
}

export function updateTask(state, payload) {
  const task = state.tasks.find((item) => item.id === payload.id);
  if (!task) return fail('Task not found.');
  if (task.taskStatus === 'Done') return fail('Completed tasks cannot be modified.');
  const taskStatus = payload.taskStatus || task.taskStatus;
  const bookingProgress = payload.bookingProgress || task.bookingProgress;
  const blocker = payload.blocker ?? task.blocker;
  const notes = payload.notes ?? task.notes;
  const actualCost = payload.actualCost != null ? Number(payload.actualCost) || 0 : task.actualCost;
  const addToFileRepo = Boolean(payload.addToFileRepo);
  const file = addToFileRepo || payload.fileName || payload.fileData ? documentFileFields(payload) : null;
  if (taskStatus === 'Blocked' && !String(blocker || '').trim()) return fail('Describe the blocker before marking the task Blocked.');
  if (taskStatus === 'Done' && (!Number.isFinite(actualCost) || actualCost <= 0)) {
    return fail('Enter the actual amount before marking the task Done.');
  }
  if (taskStatus === 'Done' && addToFileRepo) {
    if (!file?.fileName || !file?.fileData) return fail('Choose a file before adding it to the File Repo.');
    if (file.fileSize && file.fileSize > DOC_FILE_MAX_BYTES) return fail('File is too large. Keep uploads under 2 MB for this mock.');
  }
  const booking = bookingOf(state, task.bookingId);
  const changes = [];
  if (task.taskStatus !== taskStatus) changes.push(`status → ${taskStatus}`);
  if (task.bookingProgress !== bookingProgress) changes.push(`booking progress → ${bookingProgress}`);
  if (String(task.blocker || '') !== String(blocker || '') && String(blocker || '').trim()) changes.push(`blocker → ${String(blocker).trim()}`);
  if (String(task.notes || '') !== String(notes || '')) {
    const noteText = String(notes || '').trim();
    changes.push(noteText ? `notes → ${noteText}` : 'notes cleared');
  }
  if (Number(task.actualCost || 0) !== Number(actualCost || 0)) changes.push(`actual amount → ₹${Number(actualCost || 0).toLocaleString('en-IN')}`);
  if (payload.assignedTo && payload.assignedTo !== task.assignedTo) changes.push('assignment updated');
  if (payload.supplierRef && payload.supplierRef !== task.supplierRef) changes.push(`supplier ref → ${payload.supplierRef}`);
  if (taskStatus === 'Done' && addToFileRepo) changes.push(`file added to repo · ${file.fileName}`);
  const summary = changes.join(' · ');
  const activityEntry = summary ? {
    id: `ta-${Date.now()}`,
    at: nowIso(),
    done: summary,
    bookingReference: payload.supplierRef || task.supplierRef || '',
    blockers: taskStatus === 'Blocked' ? String(blocker || '') : '',
    nextAction: '',
    notes: String(notes || ''),
    updatedBy: state.session.userId,
  } : null;
  const updated = {
    ...task,
    name: payload.name ?? task.name,
    description: payload.description ?? task.description,
    dueDate: payload.dueDate ?? task.dueDate,
    travelDate: payload.travelDate ?? task.travelDate,
    assignedTo: payload.assignedTo ?? task.assignedTo,
    category: payload.category ?? task.category,
    details: payload.details !== undefined ? payload.details : (task.details || {}),
    taskStatus,
    bookingProgress,
    estimatedCost: payload.estimatedCost != null ? Number(payload.estimatedCost) || 0 : task.estimatedCost,
    actualCost,
    supplierRef: payload.supplierRef ?? task.supplierRef,
    nextFollowUp: payload.nextFollowUp ?? task.nextFollowUp,
    blocker,
    notes,
    activities: activityEntry ? [...(task.activities || []), activityEntry] : (task.activities || []),
  };
  let next = { ...state, tasks: patchById(state.tasks, task.id, () => updated) };
  if (summary) {
    next = log(next, { enquiryId: booking?.enquiryId, bookingId: task.bookingId, taskId: task.id, description: `Task updated: ${summary}`, reference: task.name });
  }
  if (taskStatus === 'Done' && addToFileRepo && file?.fileData) {
    const taken = take(next, 'doc', 'doc');
    const doc = {
      id: taken.id,
      bookingId: task.bookingId,
      taskId: task.id,
      name: updated.name,
      description: `Added from Booking tasks when “${updated.name}” was marked Done.`,
      type: CATEGORY_DOC_TYPE[updated.category] || 'Other',
      supplierRef: updated.supplierRef || '',
      travelDate: updated.travelDate || booking?.startDate || '',
      travellerIds: ['all'],
      ...file,
      uploadedBy: state.session.userId,
      uploadedAt: nowIso(),
      status: 'Available',
      replacesId: null,
      source: 'task',
    };
    next = log({ ...taken.state, documents: [doc, ...(taken.state.documents || [])] }, {
      enquiryId: booking?.enquiryId,
      bookingId: task.bookingId,
      taskId: task.id,
      description: 'Supporting document added to the trip file repo from a completed task',
      reference: doc.name,
    });
  }
  return ok(next);
}

export function addTaskActivity(state, payload) {
  const task = state.tasks.find((item) => item.id === payload.taskId);
  if (!task) return fail('Task not found.');
  if (!String(payload.done || '').trim()) return fail('Describe what was done.');
  const entry = {
    id: `ta-${Date.now()}`,
    at: nowIso(),
    done: payload.done.trim(),
    bookingReference: payload.bookingReference || '',
    blockers: payload.blockers || '',
    nextAction: payload.nextAction || '',
    notes: payload.notes || '',
    updatedBy: state.session.userId,
  };
  return ok({
    ...state,
    tasks: patchById(state.tasks, task.id, (item) => ({ ...item, activities: [...item.activities, entry] })),
  });
}

export function deleteBookingTask(state, { taskId }) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return fail('Task not found.');
  if (task.taskStatus === 'Done') return fail('Completed tasks cannot be deleted.');
  const booking = bookingOf(state, task.bookingId);
  return ok(log({
    ...state,
    tasks: state.tasks.filter((item) => item.id !== taskId),
    documents: (state.documents || []).map((doc) => (doc.taskId === taskId ? { ...doc, taskId: null } : doc)),
  }, { enquiryId: booking?.enquiryId, bookingId: task.bookingId, description: `Task deleted: ${task.name}`, reference: task.name }));
}

export function cancelTask(state, { taskId, stillRequired }) {
  const task = state.tasks.find((item) => item.id === taskId);
  if (!task) return fail('Task not found.');
  const booking = bookingOf(state, task.bookingId);
  let next = {
    ...state,
    tasks: patchById(state.tasks, taskId, (item) => ({ ...item, bookingProgress: 'Cancelled' })),
  };
  next = log(next, { enquiryId: booking?.enquiryId, bookingId: task.bookingId, taskId, description: 'Task cancelled and kept in history', reference: task.name });
  if (stillRequired) {
    const id = take(next, 'task', 't');
    next = {
      ...id.state,
      tasks: [{
        ...task,
        id: id.id,
        name: `${task.name} (replacement)`,
        taskStatus: 'Open',
        bookingProgress: 'Not Started',
        supplierRef: '',
        actualCost: 0,
        blocker: '',
        activities: [],
        replacementOf: task.id,
      }, ...id.state.tasks],
    };
    next = log(next, { enquiryId: booking?.enquiryId, bookingId: task.bookingId, taskId: id.id, description: 'Replacement task created', reference: task.name });
  }
  return ok(next);
}

export function shareVisualization(state, { bookingId, fileName, fileSize, fileType, contactIds, channel }) {
  const booking = bookingOf(state, bookingId);
  if (!booking?.reference) return fail('Visualization is shared on a confirmed booking.');
  const name = String(fileName || booking.visualization?.fileName || '').trim();
  if (!name) return fail('Select a visualization file before sending.');
  if ((channel || 'Email') !== 'Email') return fail('Visualization is sent by email as an attachment.');
  const shared = shareDocument(state, {
    bookingId,
    contactIds,
    channel: 'Email',
    summary: `Itinerary visualization emailed as attachment (${name})`,
    subject: 'Your itinerary visualization',
  });
  if (shared.error) return shared;
  const next = {
    ...shared.state,
    bookings: patchById(shared.state.bookings, bookingId, (item) => ({
      ...item,
      visualization: {
        fileName: name,
        fileSize: fileSize ?? item.visualization?.fileSize ?? null,
        fileType: fileType || item.visualization?.fileType || '',
        status: 'Shared',
        sharedAt: nowIso(),
      },
    })),
  };
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId, description: `Itinerary visualization emailed (${name})` }));
}

export function saveVisualizationFile(state, { bookingId, fileName, fileSize, fileType }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  return ok({
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({
      ...item,
      visualization: {
        ...item.visualization,
        fileName,
        fileSize: fileSize ?? null,
        fileType: fileType || '',
        status: item.visualization.status === 'Shared' ? 'Shared' : 'Not Shared',
      },
    })),
  });
}

export function saveTips(state, { bookingId, templateId, content, status }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  return ok({
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({
      ...item,
      tips: { ...item.tips, templateId, content, status: status || item.tips.status || 'Draft' },
    })),
  });
}

export function shareTips(state, payload) {
  const booking = bookingOf(state, payload.bookingId);
  if (!booking?.tips?.content) return fail('Generate the travel tips pack before sharing it.');
  const shared = shareDocument(state, { ...payload, summary: 'Travel Tips Pack shared', subject: booking.tips.content.title || 'Travel tips' });
  if (shared.error) return shared;
  const next = {
    ...shared.state,
    bookings: patchById(shared.state.bookings, booking.id, (item) => ({
      ...item,
      tips: { ...item.tips, status: 'Sent', sharedAt: nowIso() },
    })),
  };
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId: booking.id, description: 'Travel Tips Pack generated and shared' }));
}

export function toggleChecklist(state, { bookingId, itemId, done }) {
  return ok({
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({
      ...item,
      checklist: item.checklist.map((entry) => entry.id === itemId ? { ...entry, done } : entry),
    })),
  });
}

export function shareChecklist(state, payload) {
  const shared = shareDocument(state, { ...payload, summary: 'Checklist shared', subject: 'Pre-departure checklist' });
  if (shared.error) return shared;
  return ok(log(shared.state, { enquiryId: bookingOf(state, payload.bookingId)?.enquiryId, bookingId: payload.bookingId, description: 'Pre-departure checklist shared' }));
}

function documentFileFields(payload) {
  const fileName = String(payload.fileName || '').trim();
  const fileSize = Number(payload.fileSize);
  const fileType = String(payload.fileType || '').trim();
  const fileData = typeof payload.fileData === 'string' && payload.fileData.startsWith('data:') ? payload.fileData : '';
  return {
    fileName,
    fileSize: Number.isFinite(fileSize) && fileSize > 0 ? fileSize : null,
    fileType,
    fileData,
  };
}

export function addDocument(state, payload) {
  const booking = bookingOf(state, payload.bookingId);
  if (!booking) return fail('Booking not found.');
  const title = String(payload.name || '').trim();
  const description = String(payload.description || '').trim();
  if (!title || !payload.type) return fail('Title and type are required.');
  if (!description) return fail('Add a short description for this file.');
  const file = documentFileFields(payload);
  if (!file.fileName) return fail('Choose a file to upload.');
  if (file.fileSize && file.fileSize > DOC_FILE_MAX_BYTES) return fail('File is too large. Keep uploads under 2 MB for this mock.');
  if (!file.fileData) return fail('The selected file could not be stored. Try a smaller file.');
  const next = take(state, 'doc', 'doc');
  const doc = {
    id: next.id,
    bookingId: booking.id,
    taskId: payload.taskId || null,
    name: title,
    description,
    type: payload.type,
    supplierRef: payload.supplierRef || '',
    travelDate: payload.travelDate || booking.startDate,
    travellerIds: payload.travellerIds?.length ? payload.travellerIds : ['all'],
    ...file,
    uploadedBy: state.session.userId,
    uploadedAt: nowIso(),
    status: 'Available',
    replacesId: null,
    source: payload.source === 'task' ? 'task' : 'upload',
  };
  return ok(log({ ...next.state, documents: [doc, ...next.state.documents] }, {
    enquiryId: booking.enquiryId,
    bookingId: booking.id,
    description: 'Supporting document uploaded to the trip file repo',
    reference: doc.name,
  }));
}

export function replaceDocument(state, { id, name, description, fileName, fileSize, fileType, fileData }) {
  const doc = state.documents.find((item) => item.id === id);
  if (!doc) return fail('Document not found.');
  if (doc.source === 'task') return fail('Files added from Booking tasks cannot be replaced here.');
  const title = String(name || doc.name || '').trim();
  if (!title) return fail('Title is required.');
  const file = documentFileFields({ fileName, fileSize, fileType, fileData });
  if (!file.fileName || !file.fileData) return fail('Choose a replacement file.');
  if (file.fileSize && file.fileSize > DOC_FILE_MAX_BYTES) return fail('File is too large. Keep uploads under 2 MB for this mock.');
  const booking = bookingOf(state, doc.bookingId);
  const next = take(state, 'doc', 'doc');
  const replacement = {
    ...doc,
    id: next.id,
    name: title,
    description: description !== undefined ? String(description || '').trim() : (doc.description || ''),
    ...file,
    status: 'Available',
    uploadedAt: nowIso(),
    uploadedBy: state.session.userId,
    replacesId: doc.id,
  };
  return ok(log({
    ...next.state,
    documents: [{ ...replacement }, ...next.state.documents.map((item) => item.id === id ? { ...item, status: 'Replaced', fileData: '' } : item)],
  }, { enquiryId: booking?.enquiryId, bookingId: doc.bookingId, description: 'Document replaced in the trip file repo', reference: title }));
}

export function removeDocument(state, { id }) {
  const doc = state.documents.find((item) => item.id === id);
  if (!doc) return fail('Document not found.');
  if (doc.source === 'task') return fail('Files added from Booking tasks cannot be removed here.');
  return ok({ ...state, documents: state.documents.filter((item) => item.id !== id) });
}

export function releaseWallet(state, { bookingId }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  if (booking.releasedAt) return fail('The Travel Wallet is already released.');
  const gate = evaluateRelease(booking, state.tasks.filter((task) => task.bookingId === bookingId), state.transactions.filter((tx) => tx.bookingId === bookingId), state.documents.filter((doc) => doc.bookingId === bookingId));
  if (!gate.canRelease) return fail(gate.reasons[0] || 'This wallet cannot be released yet.');
  const repoDocs = state.documents
    .filter((doc) => doc.bookingId === bookingId && doc.status !== 'Replaced')
    .map((doc) => doc.name);
  let next = {
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({ ...item, releasedAt: nowIso(), releasedBy: state.session.userId })),
  };
  next = addComm(next, {
    enquiryId: booking.enquiryId,
    bookingId,
    channel: 'Email',
    recipients: (customerOf(state, booking.customerId)?.contacts || []).filter((item) => item.primary).map((item) => ({ name: item.name })),
    subject: 'Your Travel Wallet',
    summary: 'Travel Wallet released',
    sentBy: state.session.userId,
  });
  return ok(log(next, { enquiryId: booking.enquiryId, bookingId, description: 'Travel Wallet released', reference: repoDocs.join(', ') }));
}

export function saveReminder(state, payload) {
  if (!payload.title || !payload.travelDate) return fail('Title and travel date are required.');
  if (!payload.id) {
    const next = take(state, 'reminder', 'rm');
    return ok({
      ...next.state,
      reminders: [...next.state.reminders, {
        id: next.id,
        bookingId: payload.bookingId,
        title: payload.title,
        bookingRef: payload.bookingRef || '',
        travellerIds: payload.travellerIds?.length ? payload.travellerIds : ['all'],
        travelDate: payload.travelDate,
        time: payload.time || '',
        relatedTicket: payload.relatedTicket || '',
        description: payload.description || '',
        status: 'Scheduled',
      }],
    });
  }
  return ok({
    ...state,
    reminders: patchById(state.reminders, payload.id, (item) => ({
      ...item,
      title: payload.title,
      bookingRef: payload.bookingRef || '',
      travellerIds: payload.travellerIds?.length ? payload.travellerIds : ['all'],
      travelDate: payload.travelDate,
      time: payload.time || '',
      relatedTicket: payload.relatedTicket || '',
      description: payload.description || '',
    })),
  });
}

export function completeTrip(state, { bookingId }) {
  const booking = bookingOf(state, bookingId);
  if (!booking) return fail('Booking not found.');
  if (!booking.releasedAt) return fail('Release the Travel Wallet before marking the trip completed.');
  if (booking.tripCompletedAt) return fail('This trip is already completed.');
  let next = {
    ...state,
    bookings: patchById(state.bookings, bookingId, (item) => ({ ...item, tripCompletedAt: nowIso() })),
  };
  const giftId = take(next, 'gift', 'gift');
  const dueDate = addDays(booking.endDate, state.config.giftDueDays || 18);
  next = {
    ...giftId.state,
    gifts: [...giftId.state.gifts, {
      id: giftId.id,
      bookingId,
      assignedUserId: booking.coordinatorId,
      dueDate,
      stage: 'Not Started',
      notes: '',
      stageLog: [{ stage: 'Not Started', at: nowIso(), note: 'Created when the trip was completed.' }],
      photos: [],
      designReadyDate: '',
      printingDate: '',
      dispatchDate: '',
      courier: '',
      tracking: '',
      deliveryDate: '',
    }],
  };
  next = log(next, { enquiryId: booking.enquiryId, bookingId, description: 'Trip marked completed. Gift task created.' });
  const enquiry = enquiryOf(next, booking.enquiryId);
  if (enquiry?.referrerId && !next.pointAwards.some((award) => award.bookingId === bookingId)) {
    const rule = activePointRule(next);
    const netAmount = Number(booking.packageAmount) || 0;
    const earned = calcReferralPoints(rule, netAmount);
    if (rule && earned > 0) {
      next = {
        ...next,
        pointAwards: [...next.pointAwards, {
          id: `award-${bookingId}`,
          referrerId: enquiry.referrerId,
          customerId: booking.customerId,
          bookingId,
          points: earned,
          netAmount,
          awardedAt: nowIso(),
          ruleId: rule.id,
        }],
      };
      next = log(next, { enquiryId: booking.enquiryId, bookingId, description: `Referral points awarded (${earned})`, reference: rule.name });
    }
  }
  return ok(next);
}

export function updateGift(state, payload) {
  const gift = state.gifts.find((item) => item.id === payload.id);
  if (!gift) return fail('Gift task not found.');
  const stage = payload.stage || gift.stage;
  const stageLog = stage === gift.stage ? gift.stageLog : [...gift.stageLog, { stage, at: nowIso(), note: payload.note || '' }];
  const booking = bookingOf(state, gift.bookingId);
  let next = {
    ...state,
    gifts: patchById(state.gifts, gift.id, (item) => ({
      ...item,
      stage,
      assignedUserId: payload.assignedUserId || item.assignedUserId,
      dueDate: payload.dueDate || item.dueDate,
      notes: payload.notes ?? item.notes,
      photos: payload.photos || item.photos,
      designReadyDate: payload.designReadyDate ?? item.designReadyDate,
      printingDate: payload.printingDate ?? item.printingDate,
      dispatchDate: payload.dispatchDate ?? item.dispatchDate,
      courier: payload.courier ?? item.courier,
      tracking: payload.tracking ?? item.tracking,
      deliveryDate: payload.deliveryDate ?? item.deliveryDate,
      stageLog,
    })),
  };
  if (stage !== gift.stage) {
    next = log(next, { enquiryId: booking?.enquiryId, bookingId: gift.bookingId, description: stage === 'Delivered' || stage === 'Completed' ? 'Gift delivered' : `Gift stage updated to ${stage}` });
  }
  return ok(next);
}

export function recordShare(state, payload) {
  const shared = shareDocument(state, payload);
  if (shared.error) return shared;
  const booking = bookingOf(shared.state, payload.bookingId);
  return ok(log(shared.state, { enquiryId: booking?.enquiryId, bookingId: payload.bookingId, description: payload.summary }));
}

export function saveConfig(state, payload) {
  const days = Number(payload.giftDueDays);
  if (!Number.isFinite(days) || days < 15 || days > 20) return fail('Gift due date must be 15 to 20 days after the trip ends.');
  return ok({
    ...state,
    config: {
      ...state.config,
      giftDueDays: days,
      terms: payload.terms ?? state.config.terms,
      photoConsentClause: payload.photoConsentClause ?? state.config.photoConsentClause,
    },
  });
}

export function updateTemplateStatus(state, { id, status }) {
  if (!id) return fail('Template is required.');
  if (!['Active', 'Inactive'].includes(status)) return fail('Status must be Active or Inactive.');
  if (!state.travelTipsTemplates.some((item) => item.id === id)) return fail('Template not found.');
  return ok({
    ...state,
    travelTipsTemplates: state.travelTipsTemplates.map((item) => item.id === id ? { ...item, status, updatedAt: nowIso().slice(0, 10) } : item),
  });
}

function normaliseTipSections(sections) {
  return (Array.isArray(sections) ? sections : [])
    .map((section) => ({
      heading: String(section?.heading || '').trim(),
      icon: String(section?.icon || '').trim(),
      items: (Array.isArray(section?.items) ? section.items : String(section?.items || '').split('\n'))
        .map((item) => String(item || '').trim())
        .filter(Boolean),
    }))
    .filter((section) => section.heading && section.items.length);
}

export function saveTipsTemplate(state, payload) {
  const name = String(payload.name || '').trim();
  const country = String(payload.country || '').trim();
  const closing = String(payload.closing || '').trim() || 'Have a Wonderful Journey!';
  const status = payload.status === 'Inactive' ? 'Inactive' : 'Active';
  const sections = normaliseTipSections(payload.sections);
  if (!name) return fail('Template name is required.');
  if (!country) return fail('Destination / country is required.');
  if (!sections.length) return fail('Add at least one section with a heading and one tip line.');
  const record = {
    name,
    country,
    status,
    closing,
    sections,
    updatedAt: nowIso().slice(0, 10),
  };
  if (!payload.id) {
    const base = state.seq?.tips ?? 100;
    const withSeq = { ...state, seq: { ...state.seq, tips: base } };
    const next = take(withSeq, 'tips', 'tips');
    return ok({
      ...next.state,
      travelTipsTemplates: [...next.state.travelTipsTemplates, { id: next.id, ...record }],
    });
  }
  if (!state.travelTipsTemplates.some((item) => item.id === payload.id)) return fail('Template not found.');
  return ok({
    ...state,
    travelTipsTemplates: patchById(state.travelTipsTemplates, payload.id, (item) => ({ ...item, ...record })),
  });
}

export function deleteTipsTemplate(state, { id }) {
  if (!id) return fail('Template is required.');
  if (!state.travelTipsTemplates.some((item) => item.id === id)) return fail('Template not found.');
  return ok({
    ...state,
    travelTipsTemplates: state.travelTipsTemplates.filter((item) => item.id !== id),
  });
}

export const handlers = {
  'session/login': login,
  'session/logout': logout,
  'user/save': saveUser,
  'user/delete': deleteUser,
  'customer/save': saveCustomer,
  'customer/delete': deleteCustomer,
  'contact/save': saveContact,
  'contact/delete': deleteContact,
  'contact/primary': makePrimary,
  'enquiry/status': setEnquiryStatus,
  'enquiry/referrer': mapReferrer,
  'enquiry/link': linkEnquiryCustomer,
  'enquiry/duplicate': resolveDuplicate,
  'referrer/save': saveReferrer,
  'referrer/delete': deleteReferrer,
  'rule/save': savePointRule,
  'rule/delete': deletePointRule,
  'enquiry/receive': receivePublicEnquiry,
  'itinerary/start': startItinerary,
  'itinerary/save': saveItineraryDraft,
  'itinerary/share': shareItinerary,
  'itinerary/revise': reviseItinerary,
  'itinerary/lock': approveAndLock,
  'itinerary/amend': startAmendment,
  'booking/lockpack': shareLockPack,
  'booking/request': requestInstalment,
  'booking/pay': recordPayment,
  'booking/coordinator': assignCoordinator,
  'task/create': createTasks,
  'task/save': saveBookingTasks,
  'task/update': updateTask,
  'task/activity': addTaskActivity,
  'task/cancel': cancelTask,
  'task/delete': deleteBookingTask,
  'viz/file': saveVisualizationFile,
  'viz/share': shareVisualization,
  'tips/save': saveTips,
  'tips/share': shareTips,
  'check/toggle': toggleChecklist,
  'check/share': shareChecklist,
  'doc/add': addDocument,
  'doc/replace': replaceDocument,
  'doc/remove': removeDocument,
  'wallet/release': releaseWallet,
  'reminder/save': saveReminder,
  'trip/complete': completeTrip,
  'gift/update': updateGift,
  'config/save': saveConfig,
  'tips/template': updateTemplateStatus,
  'tips/template-save': saveTipsTemplate,
  'tips/template-delete': deleteTipsTemplate,
  'comm/share': recordShare,
};
