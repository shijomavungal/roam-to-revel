import { migrateIdentifiers } from '../lib/identifiers';
import { checklistTemplate, defaultPhotoClause, defaultTerms, materialiseTips, tipsForCountry, travelTipTemplates } from './content';

const at = (date, time = '09:30:00') => `${date}T${time}.000Z`;

function contact(id, name, relationship, mobile, email, primary = false, include = true) {
  return { id, name, relationship, mobile, email, primary, includeInCommunication: include };
}

function makeChecklist(prefix, doneUntil) {
  return checklistTemplate.map((item, index) => ({
    id: `${prefix}-${index}`,
    category: item.category,
    label: item.label,
    done: index < doneUntil,
  }));
}

function day(id, dayNumber, date, title, blocks) {
  return { id, dayNumber, date, title, blocks };
}

function block(id, period, time, title, detail, kind, inclusion = 'included') {
  return { id, period, time, title, detail, kind, inclusion };
}

function revision(spec) {
  return {
    number: spec.number,
    createdAt: spec.createdAt,
    modifiedBy: spec.modifiedBy,
    notes: spec.notes,
    sharingStatus: spec.sharingStatus,
    approvalStatus: spec.approvalStatus,
    locked: spec.locked,
    packageAmount: spec.packageAmount ?? null,
    currency: 'INR',
    days: spec.days,
  };
}

function payLink(bookingId, key) {
  return `https://pay.roamtorevel.example/${bookingId}/${key}`;
}

function request(bookingId, key, sentAt, dueDate) {
  return { sentAt, dueDate, link: payLink(bookingId, key) };
}

// Sample records keep their original ids and RTR-B references here; migrateIdentifiers gives
// them the R2R-yy-nnn enquiry numbers and reuses those same numbers as booking references.
// Browsers that already saved demo data: add the sample records introduced later
// (and the full form answers on sample enquiries) without touching anything else.
export function addMissingSamples(state) {
  if (!state?.enquiries || !state?.customers) return state;
  const seed = createSeed();
  const hasEnquiry = new Set(state.enquiries.map((item) => item.id));
  const hasCustomer = new Set(state.customers.map((item) => item.id));
  const hasUser = new Set((state.users || []).map((item) => item.id));
  const newEnquiries = seed.enquiries.filter((item) => item.id === 'enq-fullform' && !hasEnquiry.has(item.id));
  const newCustomers = seed.customers.filter((item) => item.id === 'cus-dsouza' && !hasCustomer.has(item.id));
  const newUsers = seed.users.filter((item) => item.id === 'usr-sony' && !hasUser.has(item.id));
  const forms = new Map(seed.enquiries.filter((item) => item.form).map((item) => [item.id, item.form]));
  const filled = state.enquiries.map((item) => (!item.form && forms.has(item.id) ? { ...item, form: forms.get(item.id) } : item));
  const changed = newEnquiries.length || newCustomers.length || newUsers.length || filled.some((item, i) => item !== state.enquiries[i]);
  if (!changed) return state;
  return {
    ...state,
    users: [...(state.users || []), ...newUsers],
    customers: [...state.customers, ...newCustomers],
    enquiries: [...filled, ...newEnquiries.map(({ number, ...rest }) => rest)],
  };
}
export function createSeed() {
  return migrateIdentifiers(addSampleForms(buildSeed()));
}

function buildSeed() {
  const users = [
    { id: 'usr-henin', name: 'Henin', mobile: '+91 9847011101', email: 'henin@roamtorevel.com', password: 'welcome', status: 'Active' },
    { id: 'usr-aswin', name: 'Aswin', mobile: '+91 9847011102', email: 'aswin@roamtorevel.com', password: 'welcome', status: 'Active' },
    { id: 'usr-gladwin', name: 'Gladwin', mobile: '+91 9847011103', email: 'gladwin@roamtorevel.com', password: 'welcome', status: 'Active' },
    { id: 'usr-meera', name: 'Meera', mobile: '+91 9847011104', email: 'meera@roamtorevel.com', password: 'welcome', status: 'Inactive' },
    { id: 'usr-sony', name: 'Sony', mobile: '+91 9847011105', email: 'sony@roamtorevel.com', password: 'welcome', status: 'Active' },
  ];

  const referrers = [
    { id: 'ref-leena', name: 'Leena Varghese', mobile: '+44 7700900111', email: 'leena.varghese@example.com', notes: 'Family friend of the Abrahams. Prefers WhatsApp.', customerId: null },
    { id: 'ref-rinu', name: 'Rinu George', mobile: '+91 9847001007', email: 'rinu.george@example.com', notes: 'Existing customer. Referred the Samuel family.', customerId: 'cus-george' },
  ];

  const customers = [
    customer('cus-jannu', 'Abraham family', 'Jannu Abraham', '+44 7700 111001', 'jannu.abraham@example.com', '2026-06-02', 'Granted', '@abraham.travels', 'Repeat family. Two children, 7 and 14.', [
      contact('ct-maria', 'Maria Abraham', 'Spouse', '+44 7700 111002', 'maria.abraham@example.com', false, true),
    ]),
    customer('cus-binish', 'Binish family', 'Binish George', '+971 501112233', 'binish.george@example.com', '2026-09-14', 'Granted', '@binish.george', 'Madeira in June. Flying from Manchester.', []),
    customer('cus-nair', 'Nair family', 'Arun Nair', '+91 9847001001', 'arun.nair@example.com', '2026-10-20', 'Pending', '@nair.notes', 'Greece ideas. Dates are quite firm.', []),
    customer('cus-menon', 'Menon family', 'Rekha Menon', '+91 9847001002', 'rekha.menon@example.com', '2026-08-11', 'Granted', '', 'Paid ₹5,000 above the deposit. Excess sits on the second instalment.', []),
    customer('cus-thomas', 'Thomas family', 'Anil Thomas', '+44 7700 111005', 'anil.thomas@example.com', '2026-07-01', 'Declined', '@anilthomas', 'Photo consent declined. Do not collect gift photographs.', []),
    customer('cus-joseph', 'Joseph family', 'Sajan Joseph', '+91 9847001006', 'sajan.joseph@example.com', '2026-05-19', 'Granted', '', 'Fully paid. Hotel task is still open, so the wallet stays on hold.', []),
    customer('cus-george', 'George family', 'Rinu George', '+91 9847001007', 'rinu.george@example.com', '2026-04-02', 'Granted', '@rinu.george', 'Wallet is ready. One hotel voucher is uploaded and still needs verification.', []),
    customer('cus-philip', 'Philip family', 'Philip Mathew', '+44 7700 100200', 'philip.family@example.com', '2026-03-18', 'Granted', '@philipmathew', 'Wallet released for the December Italy trip.', [
      contact('ct-anna', 'Anna Mathew', 'Spouse', '+44 7700 100201', 'anna.mathew@example.com', false, true),
    ]),
    customer('cus-mathew', 'Mathew family', 'Lisa Mathew', '+91 9847002201', 'lisa.mathew@example.com', '2026-02-02', 'Granted', '@lisa.mathew', 'Back from Portugal. Gift photographs are being collected.', []),
    customer('cus-samuel', 'Samuel family', 'Kiran Samuel', '+91 9847002202', 'kiran.samuel@example.com', '2026-01-12', 'Granted', '@kiran.samuel', 'Gift delivered. Referral points already awarded to Rinu George.', []),
    customer('cus-iyer', 'Iyer family', 'Meera Iyer', '+91 9847003301', 'meera.iyer@example.com', '2026-11-05', 'Pending', '', 'Created automatically from the website enquiry.', []),
    customer('cus-dsouza', 'D’Souza family', 'Maria D’Souza', '+91 9847005555', 'maria.dsouza@example.com', '2026-11-17', 'Pending', '', 'Created automatically from the website enquiry.', []),
    customer('cus-krishnan', 'Krishnan family', 'Dev Krishnan', '+91 9847003302', 'dev.krishnan@example.com', '2026-09-01', 'Pending', '', '', []),
    customer('cus-mehta', 'Mehta family', 'Nisha Mehta', '+91 9847003303', 'nisha.mehta@example.com', '2026-10-28', 'Pending', '', 'Qualified. Itinerary has not been started.', []),
    customer('cus-rao', 'Rao family', 'Arjun Rao', '+91 9847003304', 'arjun.rao@example.com', '2026-08-22', 'Pending', '', '', []),
    customer('cus-dev', 'Dev family', 'Nikhil Dev', '+91 9847004401', 'nikhil.dev@example.com', '2026-06-01', 'Granted', '@nikhil.dev', 'Trip completed. Gift task not started.', []),
    customer('cus-fernandes', 'Fernandes family', 'Maria Fernandes', '+91 9847004402', 'maria.fernandes@example.com', '2026-05-11', 'Granted', '@maria.fernandes', 'Photo frame design is ready.', []),
    customer('cus-costa', 'Costa family', 'Peter Costa', '+44 7700441003', 'peter.costa@example.com', '2026-04-08', 'Granted', '', 'Frame has been sent for printing. The due date has passed.', []),
    customer('cus-das', 'Das family', 'Anita Das', '+91 9847004404', 'anita.das@example.com', '2026-03-03', 'Granted', '@anita.das', 'Gift dispatched. Waiting on delivery.', []),
  ];

  const italyDays = [
    day('it-d1', 1, '2027-07-28', 'Arrival in Rome', [
      block('it-b1', 'Morning', '08:20', 'Flight London Stansted to Rome Ciampino', 'Hand baggage only. Activate the Roma Pass on arrival.', 'flight'),
      block('it-b2', 'Afternoon', '13:30', 'Private transfer to the hotel', 'Meet the driver in arrivals.', 'transfer'),
      block('it-b3', 'Afternoon', '14:30', 'The Colours of Rome', 'Via Gregorio VII 111, Aurelio. 3-star or equivalent. City tax may be collected at the hotel.', 'hotel'),
      block('it-b4', 'Evening', '18:00', 'Trevi Fountain and Spanish Steps', 'Public transport is included.', 'activity'),
      block('it-b5', 'Night', '20:30', 'Dinner near Piazza Navona', 'Not in the package.', 'meal', 'not_included'),
    ]),
    day('it-d2', 2, '2027-07-29', 'Vatican and Rome highlights', [
      block('it-b6', 'Morning', '09:00', "St. Peter's Basilica", 'General admission, included.', 'activity'),
      block('it-b7', 'Afternoon', '13:00', 'Colosseum entry', 'Timed entry with the Roman Forum photo stop.', 'attraction'),
      block('it-b8', 'Evening', '17:00', 'Vatican Museums and Sistine Chapel', 'Optional. Entry extra if added.', 'attraction', 'optional'),
    ]),
    day('it-d3', 3, '2027-07-30', 'Rome to Pisa and Florence', [
      block('it-b9', 'Morning', '08:40', 'Transfer to Roma Termini', 'Private transfer.', 'transfer'),
      block('it-b10', 'Morning', '10:00', 'Train Roma Termini to Pisa Centrale', 'Intercity, second class. Arrive 13:44.', 'train'),
      block('it-b11', 'Afternoon', '15:00', 'Leaning Tower of Pisa', 'Photo stop. Climb is not included.', 'activity'),
      block('it-b12', 'Evening', '19:00', 'Hotel in Florence', '3-star or equivalent, breakfast included.', 'hotel'),
    ]),
    day('it-d4', 4, '2027-08-02', 'Fly home', [
      block('it-b13', 'Morning', '11:20', 'Flight Rome to London Stansted', 'Replacement flight after the original return was cancelled.', 'flight'),
    ]),
  ];

  const italyFirstDraft = italyDays.map((item) => ({
    ...item,
    id: `${item.id}-r1`,
    blocks: item.blocks.map((entry) => ({ ...entry, id: `${entry.id}-r1` })),
  }));

  const portugalDays = [
    day('pt-d1', 1, '2027-06-28', 'Edinburgh to Madeira', [
      block('pt-b1', 'Night', '21:00', 'Flight Manchester to Funchal', 'Night departure. Arrival 00:55 the next morning.', 'flight'),
    ]),
    day('pt-d2', 2, '2027-06-29', 'Madeira scenic day', [
      block('pt-b2', 'Morning', '01:30', 'Transfer and hotel check-in', 'Public transport or a shared taxi. Private transfer is extra.', 'transfer'),
      block('pt-b3', 'Morning', '08:30', 'Cabo Girão and the east coast', 'Optional guided tour.', 'activity', 'optional'),
      block('pt-b4', 'Afternoon', '14:00', 'Hotel in Funchal', '3-star or equivalent.', 'hotel'),
    ]),
  ];

  const greeceDays = [
    day('gr-d1', 1, '2027-09-12', 'Arrive in Athens', [
      block('gr-b1', 'Morning', '09:40', 'Flight to Athens', 'Morning arrival into ATH.', 'flight'),
      block('gr-b2', 'Afternoon', '13:00', 'Hotel in Plaka', '4-star style, breakfast included.', 'hotel'),
      block('gr-b3', 'Evening', '17:30', 'Acropolis photo stop', 'Timed entry to be confirmed.', 'attraction'),
    ]),
    day('gr-d2', 2, '2027-09-14', 'Island day', [
      block('gr-b4', 'Morning', '08:00', 'Ferry towards Hydra', 'Foot passengers.', 'transfer'),
      block('gr-b5', 'Afternoon', '16:00', 'Return to Athens', 'Evening at leisure.', 'activity'),
    ]),
  ];

  const philipDays = [
    day('ph-d1', 1, '2026-12-12', 'Arrival in Rome', [
      block('ph-b1', 'Morning', '07:10', 'Flight Kochi to Rome', 'One connection. Tickets already in the wallet.', 'flight'),
      block('ph-b2', 'Afternoon', '14:00', 'Airport transfer', 'Private car for the whole family.', 'transfer'),
      block('ph-b3', 'Afternoon', '15:30', 'Hotel — The Colours of Rome', 'Family room. Breakfast included.', 'hotel'),
    ]),
    day('ph-d2', 2, '2026-12-13', 'Ancient Rome', [
      block('ph-b4', 'Afternoon', '13:00', 'Colosseum', 'Timed entry for Leo. The rest of the family uses the group pass.', 'attraction'),
    ]),
    day('ph-d3', 3, '2026-12-15', 'Rome to Florence', [
      block('ph-b5', 'Morning', '10:00', 'Train Roma Termini to Firenze S.M.N.', 'Reserved seats, second class.', 'train'),
      block('ph-b6', 'Afternoon', '14:00', 'Hotel in Florence', 'Two nights, breakfast included.', 'hotel'),
    ]),
  ];

  const enquiries = [
    enquiry('enq-jannu', 'cus-jannu', 'Converted to Itinerary', 'ref-leena', '', 'Referral', 'Jannu Abraham', 'jannu.abraham@example.com', '+44 7700 111001', 'Italy', '2027-07-28', '2027-08-02', 'London Stansted', '2026-06-02T08:10:00.000Z', 2, 2, 'Rome, Florence and a day in Pisa. Keep the walking gentle for the children.'),
    enquiry('enq-jannu-2', 'cus-jannu', 'Under Review', null, '', 'Website', 'Jannu Abraham', 'jannu.abraham@example.com', '+44 7700 111001', 'Switzerland', '2027-12-20', '2027-12-27', 'London', '2026-11-01T11:00:00.000Z', 2, 2, 'A winter enquiry. Do not mix this with the Italy file.'),
    enquiry('enq-binish', 'cus-binish', 'Converted to Itinerary', null, '', 'Instagram', 'Binish George', 'binish.george@example.com', '+971 501112233', 'Portugal', '2027-06-28', '2027-07-05', 'Manchester', '2026-09-14T10:00:00.000Z', 2, 1, 'Madeira first, then a few easy days.'),
    enquiry('enq-nair', 'cus-nair', 'Converted to Itinerary', null, '', 'Website', 'Arun Nair', 'arun.nair@example.com', '+91 9847001001', 'Greece', '2027-09-12', '2027-09-20', 'Kochi', '2026-10-20T06:40:00.000Z', 2, 0, 'Athens and one island day. Draft only.'),
    enquiry('enq-menon', 'cus-menon', 'Converted to Itinerary', null, '', 'Personal', 'Rekha Menon', 'rekha.menon@example.com', '+91 9847001002', 'Greece', '2027-03-04', '2027-03-11', 'Kochi', '2026-08-11T09:00:00.000Z', 2, 1, 'Spring break. Deposit received with a small excess.'),
    enquiry('enq-thomas', 'cus-thomas', 'Converted to Itinerary', null, '', 'Website', 'Anil Thomas', 'anil.thomas@example.com', '+44 7700 111005', 'Portugal', '2027-04-10', '2027-04-18', 'London Heathrow', '2026-07-01T12:00:00.000Z', 2, 2, 'Final instalment has been requested. Tips pack already sent.'),
    enquiry('enq-joseph', 'cus-joseph', 'Converted to Itinerary', null, '', 'Website', 'Sajan Joseph', 'sajan.joseph@example.com', '+91 9847001006', 'Italy', '2027-05-02', '2027-05-09', 'Kochi', '2026-05-19T08:00:00.000Z', 2, 0, 'Paid in full. Hotel booking is the open task.'),
    enquiry('enq-george', 'cus-george', 'Converted to Itinerary', null, '', 'Website', 'Rinu George', 'rinu.george@example.com', '+91 9847001007', 'Greece', '2027-01-18', '2027-01-26', 'Kochi', '2026-04-02T08:00:00.000Z', 2, 1, 'Ready for wallet release once the hotel voucher is verified.'),
    enquiry('enq-philip', 'cus-philip', 'Converted to Itinerary', null, '', 'Personal', 'Philip Mathew', 'philip.family@example.com', '+44 7700 100200', 'Italy', '2026-12-12', '2026-12-19', 'Kochi', '2026-03-18T08:00:00.000Z', 2, 1, 'Wallet is already with the family.'),
    enquiry('enq-iyer', 'cus-iyer', 'New', null, '', 'Website', 'Meera Iyer', 'meera.iyer@example.com', '+91 9847003301', 'Portugal', '2027-08-01', '2027-08-08', 'Bengaluru', '2026-11-05T16:20:00.000Z', 2, 0, 'Brand new website enquiry. No one has reviewed it yet.'),
    { ...enquiry('enq-fullform', 'cus-dsouza', 'New', 'ref-leena', '', 'Referral', 'Maria D’Souza', 'maria.dsouza@example.com', '+91 9847005555', 'Greece, Italy', '2027-05-10', '2027-05-20', 'Kochi (COK) - Cochin International', '2026-11-17T09:30:00.000Z', 2, 2, 'Both children are vegetarian. We would love one slow beach day in every country.'), submitted: { ...enquiry('x','x','x',null,'','Referral','Maria D’Souza','maria.dsouza@example.com','+91 9847005555','Greece, Italy','2027-05-10','2027-05-20','Kochi (COK) - Cochin International','2026-11-17T09:30:00.000Z',2,2,'Both children are vegetarian. We would love one slow beach day in every country.').submitted, groupType: 'family', budgetAmount: '300000', specialRequirements: ['children', 'vegetarian'] } },
    enquiry('enq-krishnan', 'cus-krishnan', 'Lost / Not Proceeding', null, 'The family postponed indefinitely and asked us not to follow up this year.', 'Website', 'Dev Krishnan', 'dev.krishnan@example.com', '+91 9847003302', 'Italy', '2026-12-01', '2026-12-08', 'Kochi', '2026-09-01T09:00:00.000Z', 4, 0, ''),
    enquiry('enq-mehta', 'cus-mehta', 'Qualified', null, '', 'Instagram', 'Nisha Mehta', 'nisha.mehta@example.com', '+91 9847003303', 'Greece', '2027-10-02', '2027-10-10', 'Mumbai', '2026-10-28T09:00:00.000Z', 2, 0, 'Happy for us to start a plan. Itinerary not opened yet.'),
    enquiry('enq-rao', 'cus-rao', 'Rejected', null, 'The requested destination is outside the countries we currently plan.', 'Website', 'Arjun Rao', 'arjun.rao@example.com', '+91 9847003304', 'Japan', '', '', 'Delhi', '2026-08-22T09:00:00.000Z', 2, 0, ''),
    {
      id: 'enq-dup',
      customerId: null,
      duplicateOfCustomerId: 'cus-philip',
      status: 'Under Review',
      referrerId: null,
      lostReason: '',
      pendingProfile: {
        familyName: 'George family',
        primaryContact: 'Philip George',
        mobile: '+44 7700 100200',
        email: 'philip.george.new@example.com',
      },
      submitted: {
        fullName: 'Philip George',
        email: 'philip.george.new@example.com',
        mobile: '+44 7700 100200',
        groupType: 'family',
        adults: 2,
        children: 1,
        destinations: 'Italy',
        departureDate: '2027-07-01',
        returnDate: '2027-07-08',
        flyFrom: 'London',
        budgetAmount: '400000',
        budgetCurrency: 'INR',
        accommodationTypes: ['4-star style'],
        specialRequirements: [],
        notes: 'Same mobile as Philip Mathew, different name and email.',
        source: 'Website',
        submittedAt: '2026-11-04T18:05:00.000Z',
      },
    },
  ];

  const bookings = [];
  const itineraries = [
    {
      id: 'it-jannu',
      enquiryId: 'enq-jannu',
      revisions: [
        revision({ number: 1, createdAt: at('2026-06-18'), modifiedBy: 'usr-henin', notes: 'First draft shared with the family.', sharingStatus: 'Shared', approvalStatus: 'Superseded', locked: true, packageAmount: null, days: italyFirstDraft }),
        revision({ number: 2, createdAt: at('2026-07-02'), modifiedBy: 'usr-aswin', notes: 'Agreed after the return flight change.', sharingStatus: 'Shared', approvalStatus: 'Approved', locked: true, packageAmount: 480000, days: italyDays }),
      ],
    },
    { id: 'it-binish', enquiryId: 'enq-binish', revisions: [revision({ number: 1, createdAt: at('2026-10-02'), modifiedBy: 'usr-gladwin', notes: 'Locked Madeira plan. Deposit not received yet.', sharingStatus: 'Shared', approvalStatus: 'Approved', locked: true, packageAmount: 360000, days: portugalDays })] },
    { id: 'it-nair', enquiryId: 'enq-nair', revisions: [revision({ number: 1, createdAt: at('2026-10-22'), modifiedBy: 'usr-henin', notes: 'Working draft. Not shared.', sharingStatus: 'Not shared', approvalStatus: 'Draft', locked: false, packageAmount: null, days: greeceDays })] },
  ];

  const tasks = [];
  const documents = [];
  const transactions = [];
  const invoices = [];
  const receipts = [];
  const gifts = [];
  const reminders = [];
  const communications = [];
  const activities = [];

  const pushBooking = (booking) => bookings.push(booking);

  pushBooking(baseBooking({
    id: 'b-jannu', enquiryId: 'enq-jannu', customerId: 'cus-jannu', reference: 'RTR-B-1042', destination: 'Italy',
    startDate: '2027-07-28', endDate: '2027-08-02', packageAmount: 480000, coordinatorId: 'usr-henin',
    lockPackSharedAt: at('2026-07-03', '11:00:00'),
    instalmentRequests: { initial: request('b-jannu', 'initial', at('2026-07-03', '11:05:00'), '2026-07-15'), second: request('b-jannu', 'second', at('2026-10-01', '15:00:00'), '2026-10-28'), final: null },
    visualization: { fileName: 'Abraham-Italy-visualization.mp4', status: 'Shared', sharedAt: at('2026-10-01', '14:40:00') },
    tips: { status: 'Draft', templateId: 'tips-italy', content: null, sharedAt: null },
    checklist: makeChecklist('b-jannu', 4),
    travellers: [traveller('tr-jannu', 'Jannu Abraham'), traveller('tr-maria', 'Maria Abraham'), traveller('tr-jayden', 'Jayden Abraham'), traveller('tr-mia', 'Mia Abraham')],
  }));

  pushBooking(baseBooking({
    id: 'b-binish', enquiryId: 'enq-binish', customerId: 'cus-binish', reference: null, destination: 'Portugal',
    startDate: '2027-06-28', endDate: '2027-07-05', packageAmount: 360000, coordinatorId: null, status: 'Awaiting Deposit',
    lockPackSharedAt: at('2026-10-30', '10:00:00'),
    instalmentRequests: { initial: request('b-binish', 'initial', at('2026-11-01', '09:00:00'), '2026-11-20'), second: null, final: null },
    visualization: { fileName: '', status: 'Not Shared', sharedAt: null },
    tips: { status: 'Draft', templateId: null, content: null, sharedAt: null },
    checklist: makeChecklist('b-binish', 0),
    travellers: [traveller('tr-binish', 'Binish George'), traveller('tr-bina', 'Bina George'), traveller('tr-ben', 'Ben George')],
  }));

  pushBooking(baseBooking({
    id: 'b-menon', enquiryId: 'enq-menon', customerId: 'cus-menon', reference: 'RTR-B-1048', destination: 'Greece',
    startDate: '2027-03-04', endDate: '2027-03-11', packageAmount: 200000, coordinatorId: 'usr-aswin',
    lockPackSharedAt: at('2026-09-01', '10:00:00'),
    instalmentRequests: { initial: request('b-menon', 'initial', at('2026-09-01', '10:10:00'), '2026-09-10'), second: null, final: null },
    visualization: { fileName: '', status: 'Not Shared', sharedAt: null },
    tips: { status: 'Draft', templateId: null, content: null, sharedAt: null },
    checklist: makeChecklist('b-menon', 2),
    travellers: [traveller('tr-rekha', 'Rekha Menon'), traveller('tr-anilm', 'Anil Menon'), traveller('tr-ria', 'Ria Menon')],
  }));

  const thomasBookingShell = baseBooking({
    id: 'b-thomas', enquiryId: 'enq-thomas', customerId: 'cus-thomas', reference: 'RTR-B-1051', destination: 'Portugal',
    startDate: '2027-04-10', endDate: '2027-04-18', packageAmount: 320000, coordinatorId: 'usr-gladwin',
    lockPackSharedAt: at('2026-08-12', '10:00:00'),
    instalmentRequests: {
      initial: request('b-thomas', 'initial', at('2026-08-12', '10:15:00'), '2026-08-20'),
      second: request('b-thomas', 'second', at('2026-09-20', '10:15:00'), '2026-09-30'),
      final: request('b-thomas', 'final', at('2026-11-01', '10:15:00'), '2026-11-25'),
    },
    visualization: { fileName: 'Thomas-Portugal-visualization.mp4', status: 'Shared', sharedAt: at('2026-09-20', '10:00:00') },
    tips: { status: 'Sent', templateId: 'tips-portugal', content: null, sharedAt: at('2026-10-28', '16:00:00') },
    checklist: makeChecklist('b-thomas', 10),
    travellers: [traveller('tr-anil', 'Anil Thomas'), traveller('tr-sara', 'Sara Thomas'), traveller('tr-tom', 'Tom Thomas'), traveller('tr-mia-t', 'Mia Thomas')],
  });
  thomasBookingShell.tips.content = materialiseTips(tipsForCountry('Portugal'), thomasBookingShell, customers.find((item) => item.id === 'cus-thomas'));
  pushBooking(thomasBookingShell);

  pushBooking(baseBooking({
    id: 'b-joseph', enquiryId: 'enq-joseph', customerId: 'cus-joseph', reference: 'RTR-B-1055', destination: 'Italy',
    startDate: '2027-05-02', endDate: '2027-05-09', packageAmount: 240000, coordinatorId: 'usr-henin',
    lockPackSharedAt: at('2026-06-01'),
    instalmentRequests: {
      initial: request('b-joseph', 'initial', at('2026-06-01'), '2026-06-10'),
      second: request('b-joseph', 'second', at('2026-07-01'), '2026-07-10'),
      final: request('b-joseph', 'final', at('2026-08-01'), '2026-08-10'),
    },
    visualization: { fileName: 'Joseph-Italy-visualization.mp4', status: 'Shared', sharedAt: at('2026-07-01') },
    tips: { status: 'Generated', templateId: 'tips-italy', content: null, sharedAt: null },
    checklist: makeChecklist('b-joseph', 6),
    travellers: [traveller('tr-sajan', 'Sajan Joseph'), traveller('tr-sini', 'Sini Joseph')],
  }));

  pushBooking(baseBooking({
    id: 'b-george', enquiryId: 'enq-george', customerId: 'cus-george', reference: 'RTR-B-1060', destination: 'Greece',
    startDate: '2027-01-18', endDate: '2027-01-26', packageAmount: 280000, coordinatorId: 'usr-aswin',
    lockPackSharedAt: at('2026-05-02'),
    instalmentRequests: {
      initial: request('b-george', 'initial', at('2026-05-02'), '2026-05-12'),
      second: request('b-george', 'second', at('2026-06-02'), '2026-06-12'),
      final: request('b-george', 'final', at('2026-07-02'), '2026-07-12'),
    },
    visualization: { fileName: 'George-Greece-visualization.mp4', status: 'Shared', sharedAt: at('2026-06-02') },
    tips: { status: 'Sent', templateId: 'tips-greece', content: null, sharedAt: at('2026-08-20') },
    checklist: makeChecklist('b-george', 14),
    travellers: [traveller('tr-rinu', 'Rinu George'), traveller('tr-riya', 'Riya George'), traveller('tr-devg', 'Dev George')],
  }));

  const philip = baseBooking({
    id: 'b-philip', enquiryId: 'enq-philip', customerId: 'cus-philip', reference: 'RTR-B-1066', destination: 'Italy',
    startDate: '2026-12-12', endDate: '2026-12-19', packageAmount: 510000, coordinatorId: 'usr-gladwin',
    lockPackSharedAt: at('2026-04-10'),
    instalmentRequests: {
      initial: request('b-philip', 'initial', at('2026-04-10'), '2026-04-20'),
      second: request('b-philip', 'second', at('2026-05-10'), '2026-05-20'),
      final: request('b-philip', 'final', at('2026-06-10'), '2026-06-20'),
    },
    visualization: { fileName: 'Philip-Italy-visualization.mp4', status: 'Shared', sharedAt: at('2026-05-10') },
    tips: { status: 'Sent', templateId: 'tips-italy', content: null, sharedAt: at('2026-09-01') },
    checklist: makeChecklist('b-philip', 14),
    travellers: [traveller('tr-philip', 'Philip Mathew'), traveller('tr-anna-p', 'Anna Mathew'), traveller('tr-leo', 'Leo Mathew')],
    releasedAt: at('2026-09-15', '16:10:00'),
    releasedBy: 'usr-gladwin',
  });
  philip.tips.content = materialiseTips(tipsForCountry('Italy'), philip, customers.find((item) => item.id === 'cus-philip'));
  pushBooking(philip);

  const addPipelineItinerary = (booking, modifiedBy = 'usr-henin') => {
    if (itineraries.some((item) => item.enquiryId === booking.enquiryId)) return;
    itineraries.push({
      id: `it-${booking.id}`,
      enquiryId: booking.enquiryId,
      revisions: [revision({
        number: 1,
        createdAt: booking.lockPackSharedAt,
        modifiedBy,
        notes: 'Approved package.',
        sharingStatus: 'Shared',
        approvalStatus: 'Approved',
        locked: true,
        packageAmount: booking.packageAmount,
        days: [day(`${booking.id}-d1`, 1, booking.startDate, `Arrival in ${booking.destination}`, [
          block(`${booking.id}-flt`, 'Morning', '09:30', `Flight to ${booking.destination}`, 'Included in the package.', 'flight'),
          block(`${booking.id}-htl`, 'Afternoon', '15:00', `Hotel in ${booking.destination}`, '3-star or equivalent with breakfast.', 'hotel'),
          block(`${booking.id}-trn`, 'Evening', '18:00', 'Transfer to the hotel', 'Private transfer for the group.', 'transfer'),
        ])],
      })],
    });
  };

  ['b-menon', 'b-thomas', 'b-joseph', 'b-george'].forEach((id) => {
    addPipelineItinerary(bookings.find((item) => item.id === id));
  });
  itineraries.push({
    id: 'it-philip',
    enquiryId: 'enq-philip',
    revisions: [revision({
      number: 1,
      createdAt: at('2026-04-10'),
      modifiedBy: 'usr-gladwin',
      notes: 'Approved Italy plan.',
      sharingStatus: 'Shared',
      approvalStatus: 'Approved',
      locked: true,
      packageAmount: 510000,
      days: philipDays,
    })],
  });

  const addTask = (spec) => tasks.push({
    estimatedCost: 0,
    actualCost: 0,
    currency: 'INR',
    supplierRef: '',
    nextFollowUp: '',
    blocker: '',
    notes: '',
    activities: [],
    replacementOf: null,
    ...spec,
  });

  addTask({ id: 't-out', bookingId: 'b-jannu', name: 'Flight — London Stansted to Rome', category: 'Flight Booking', description: 'Outbound on 28 July 2027.', dueDate: '2026-09-15', travelDate: '2027-07-28', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', estimatedCost: 85000, actualCost: 82000, supplierRef: 'FR2281', notes: 'Hand baggage only, as agreed.' });
  addTask({ id: 't-old-return', bookingId: 'b-jannu', name: 'Flight — original Rome return', category: 'Flight Booking', description: 'Original return sector, cancelled by the airline.', dueDate: '2026-09-15', travelDate: '2027-08-02', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Cancelled', supplierRef: 'FR9001', notes: 'Kept for history. Does not count towards wallet release.', activities: [{ id: 'ta-old', at: at('2026-09-20', '12:00:00'), done: 'Airline cancelled the original return.', bookingReference: 'FR9001', blockers: 'Schedule change', nextAction: 'Book the replacement', notes: '', updatedBy: 'usr-aswin' }] });
  addTask({ id: 't-new-return', bookingId: 'b-jannu', name: 'Flight — replacement Rome return', category: 'Flight Booking', description: 'Replacement return on 2 August 2027.', dueDate: '2026-10-05', travelDate: '2027-08-02', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', estimatedCost: 42000, actualCost: 45500, supplierRef: 'FR7740', replacementOf: 't-old-return' });
  addTask({ id: 't-rome-hotel', bookingId: 'b-jannu', name: 'Hotel — The Colours of Rome', category: 'Hotel Booking', description: 'Via Gregorio VII 111. Two nights.', dueDate: '2026-11-20', travelDate: '2027-07-28', assignedTo: 'usr-henin', taskStatus: 'In Progress', bookingProgress: 'Options Shortlisted', estimatedCost: 48000, actualCost: 0, nextFollowUp: '2026-11-12' });
  addTask({ id: 't-florence-hotel', bookingId: 'b-jannu', name: 'Hotel — Florence', category: 'Hotel Booking', description: 'Breakfast included. Not yet requested.', dueDate: '2026-10-20', travelDate: '2027-07-30', assignedTo: 'usr-gladwin', taskStatus: 'Open', bookingProgress: 'Not Started', estimatedCost: 36000 });
  addTask({ id: 't-train', bookingId: 'b-jannu', name: 'Train — Roma Termini to Pisa', category: 'Train Ticket Booking', description: 'Intercity 10:00, arrive Pisa 13:44.', dueDate: '2026-11-18', travelDate: '2027-07-30', assignedTo: 'usr-aswin', taskStatus: 'Blocked', bookingProgress: 'Reservation Pending', blocker: 'Desired coach is waitlisted. Need a family decision on second class vs first.', nextFollowUp: '2026-11-04', supplierRef: '' });
  addTask({ id: 't-colosseum', bookingId: 'b-jannu', name: 'Attraction — Colosseum', category: 'Attraction Ticket Booking', description: 'Timed entry on 29 July, 13:00.', dueDate: '2026-11-22', travelDate: '2027-07-29', assignedTo: 'usr-henin', taskStatus: 'In Progress', bookingProgress: 'Awaiting Customer Approval', estimatedCost: 18000, supplierRef: '' });
  addTask({ id: 't-transfer', bookingId: 'b-jannu', name: 'Transfer — Ciampino to hotel', category: 'Transfer / Transportation Booking', description: 'Private arrival transfer.', dueDate: '2026-10-01', travelDate: '2027-07-28', assignedTo: 'usr-gladwin', taskStatus: 'Done', bookingProgress: 'Confirmed', estimatedCost: 8000, actualCost: 7500, supplierRef: 'TR-441' });
  addTask({ id: 't-docs', bookingId: 'b-jannu', name: 'Supporting Document Collection', category: 'Supporting Document Collection', description: 'Passports for all four travellers.', dueDate: '2026-11-10', travelDate: '2027-07-28', assignedTo: 'usr-henin', taskStatus: 'Open', bookingProgress: 'Not Started', nextFollowUp: '2026-11-09' });

  addTask({ id: 't-menon-flt', bookingId: 'b-menon', name: 'Flight — Kochi to Athens', category: 'Flight Booking', dueDate: '2026-12-01', travelDate: '2027-03-04', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'EK551', estimatedCost: 60000, actualCost: 58000, description: 'Outbound for the Menon family.' });
  addTask({ id: 't-menon-htl', bookingId: 'b-menon', name: 'Hotel — Athens', category: 'Hotel Booking', dueDate: '2026-12-10', travelDate: '2027-03-04', assignedTo: 'usr-aswin', taskStatus: 'In Progress', bookingProgress: 'Options Shortlisted', estimatedCost: 40000, description: 'Plaka, breakfast included.' });

  addTask({ id: 't-th-flt', bookingId: 'b-thomas', name: 'Flight — London to Lisbon', category: 'Flight Booking', dueDate: '2026-11-30', travelDate: '2027-04-10', assignedTo: 'usr-gladwin', taskStatus: 'In Progress', bookingProgress: 'Reservation Pending', supplierRef: 'TP908', estimatedCost: 70000, description: 'Return sector still being priced.' });
  addTask({ id: 't-th-htl', bookingId: 'b-thomas', name: 'Hotel — Lisbon', category: 'Hotel Booking', dueDate: '2026-11-20', travelDate: '2027-04-10', assignedTo: 'usr-henin', taskStatus: 'Open', bookingProgress: 'Not Started', estimatedCost: 45000, description: 'Awaiting the final rooming list.' });

  addTask({ id: 't-jo-flt', bookingId: 'b-joseph', name: 'Flight — Kochi to Rome', category: 'Flight Booking', dueDate: '2026-09-01', travelDate: '2027-05-02', assignedTo: 'usr-henin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'QR228', actualCost: 64000, estimatedCost: 66000, description: 'Tickets issued.' });
  addTask({ id: 't-jo-htl', bookingId: 'b-joseph', name: 'Hotel — Rome', category: 'Hotel Booking', dueDate: '2026-10-01', travelDate: '2027-05-02', assignedTo: 'usr-henin', taskStatus: 'Open', bookingProgress: 'Not Started', estimatedCost: 38000, description: 'This open task is holding the wallet.' });
  addTask({ id: 't-jo-tr', bookingId: 'b-joseph', name: 'Transfer — Rome airport', category: 'Transfer / Transportation Booking', dueDate: '2026-09-15', travelDate: '2027-05-02', assignedTo: 'usr-gladwin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'TR-220', actualCost: 6000, estimatedCost: 6000, description: 'Private car.' });

  addTask({ id: 't-ge-flt', bookingId: 'b-george', name: 'Flight — Kochi to Athens', category: 'Flight Booking', dueDate: '2026-08-01', travelDate: '2027-01-18', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'AI145', actualCost: 72000, estimatedCost: 70000, description: 'Issued.' });
  addTask({ id: 't-ge-htl', bookingId: 'b-george', name: 'Hotel — Athens', category: 'Hotel Booking', dueDate: '2026-08-10', travelDate: '2027-01-18', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'HT-ATH-19', actualCost: 41000, estimatedCost: 40000, description: 'Voucher uploaded to the trip file repo.' });
  addTask({ id: 't-ge-att', bookingId: 'b-george', name: 'Attraction — Acropolis', category: 'Attraction Ticket Booking', dueDate: '2026-08-12', travelDate: '2027-01-19', assignedTo: 'usr-gladwin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'ACR-5521', actualCost: 9000, estimatedCost: 9000, description: 'Timed entry.' });

  addTask({ id: 't-ph-flt', bookingId: 'b-philip', name: 'Flight — Kochi to Rome', category: 'Flight Booking', dueDate: '2026-07-01', travelDate: '2026-12-12', assignedTo: 'usr-gladwin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'QR510', actualCost: 140000, estimatedCost: 135000, description: 'All three travellers.' });
  addTask({ id: 't-ph-tr', bookingId: 'b-philip', name: 'Transfer — Fiumicino to hotel', category: 'Transfer / Transportation Booking', dueDate: '2026-07-10', travelDate: '2026-12-12', assignedTo: 'usr-henin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'TR-88', actualCost: 9000, estimatedCost: 9000, description: 'Private car.' });
  addTask({ id: 't-ph-htl', bookingId: 'b-philip', name: 'Hotel — The Colours of Rome', category: 'Hotel Booking', dueDate: '2026-07-15', travelDate: '2026-12-12', assignedTo: 'usr-gladwin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'HT-ROM-3', actualCost: 62000, estimatedCost: 60000, description: 'Family room.' });
  addTask({ id: 't-ph-att', bookingId: 'b-philip', name: 'Attraction — Colosseum', category: 'Attraction Ticket Booking', dueDate: '2026-08-01', travelDate: '2026-12-13', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'OCO4345180', actualCost: 7000, estimatedCost: 7000, description: 'Timed entry.' });
  addTask({ id: 't-ph-rail', bookingId: 'b-philip', name: 'Train — Rome to Florence', category: 'Train Ticket Booking', dueDate: '2026-08-05', travelDate: '2026-12-15', assignedTo: 'usr-aswin', taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: 'NJHCQN', actualCost: 12000, estimatedCost: 11000, description: '10:00 Intercity.' });

  const addDoc = (spec) => documents.push({
    travellerIds: ['all'],
    status: 'Available',
    supplierRef: '',
    description: '',
    fileName: spec.name,
    fileSize: 180000,
    fileType: 'application/pdf',
    fileData: '',
    ...spec,
  });

  addDoc({ id: 'doc-out', bookingId: 'b-jannu', taskId: 't-out', name: 'Outbound flight tickets', description: 'Kochi–Rome outbound e-tickets for the Abraham family.', type: 'Flight', supplierRef: 'FR2281', travelDate: '2027-07-28', fileName: 'Abraham-outbound.pdf', uploadedBy: 'usr-aswin', uploadedAt: at('2026-09-16') });
  addDoc({ id: 'doc-rome', bookingId: 'b-jannu', taskId: 't-rome-hotel', name: 'Rome hotel hold confirmation', description: 'Provisional hold at The Colours of Rome pending final payment.', type: 'Hotel', supplierRef: '', travelDate: '2027-07-28', fileName: 'Colours-of-Rome-hold.pdf', uploadedBy: 'usr-henin', uploadedAt: at('2026-11-02') });

  addDoc({ id: 'doc-ge-flt', bookingId: 'b-george', taskId: 't-ge-flt', name: 'Athens flight tickets', description: 'Issued tickets Kochi to Athens.', type: 'Flight', supplierRef: 'AI145', travelDate: '2027-01-18', fileName: 'George-Athens-flights.pdf', uploadedBy: 'usr-aswin', uploadedAt: at('2026-08-02') });
  addDoc({ id: 'doc-ge-htl', bookingId: 'b-george', taskId: 't-ge-htl', name: 'Athens hotel voucher', description: 'Hotel voucher for the Athens stay.', type: 'Hotel', supplierRef: 'HT-ATH-19', travelDate: '2027-01-18', fileName: 'George-Athens-hotel.pdf', uploadedBy: 'usr-aswin', uploadedAt: at('2026-08-11') });
  addDoc({ id: 'doc-ge-att', bookingId: 'b-george', taskId: 't-ge-att', name: 'Acropolis timed entry', description: 'Timed entry tickets for the Acropolis visit.', type: 'Attraction', supplierRef: 'ACR-5521', travelDate: '2027-01-19', fileName: 'George-Acropolis.pdf', uploadedBy: 'usr-gladwin', uploadedAt: at('2026-08-12') });

  addDoc({ id: 'doc-ph-flt', bookingId: 'b-philip', taskId: 't-ph-flt', name: 'Rome flight tickets', description: 'Outbound and return flights for all three travellers.', type: 'Flight', supplierRef: 'QR510', travelDate: '2026-12-12', fileName: 'Philip-Rome-flights.pdf', uploadedBy: 'usr-gladwin', uploadedAt: at('2026-07-02') });
  addDoc({ id: 'doc-ph-tr', bookingId: 'b-philip', taskId: 't-ph-tr', name: 'Fiumicino airport transfer', description: 'Private car confirmation from Fiumicino to the hotel.', type: 'Other', supplierRef: 'TR-88', travelDate: '2026-12-12', fileName: 'Philip-Fiumicino-transfer.pdf', uploadedBy: 'usr-henin', uploadedAt: at('2026-07-11') });
  addDoc({ id: 'doc-ph-htl', bookingId: 'b-philip', taskId: 't-ph-htl', name: 'Colours of Rome hotel voucher', description: 'Family room voucher for the Rome stay.', type: 'Hotel', supplierRef: 'HT-ROM-3', travelDate: '2026-12-12', fileName: 'Philip-Colours-of-Rome.pdf', uploadedBy: 'usr-gladwin', uploadedAt: at('2026-07-16') });
  addDoc({ id: 'doc-ph-att', bookingId: 'b-philip', taskId: 't-ph-att', name: 'Colosseum ticket — Leo', description: 'Timed Colosseum entry for Leo.', type: 'Attraction', supplierRef: 'OCO4345180', travelDate: '2026-12-13', travellerIds: ['tr-leo'], fileName: 'Leo-Colosseum.pdf', uploadedBy: 'usr-aswin', uploadedAt: at('2026-08-02') });
  addDoc({ id: 'doc-ph-rail', bookingId: 'b-philip', taskId: 't-ph-rail', name: 'Rome–Florence train tickets', description: '10:00 Intercity tickets Rome to Florence.', type: 'Rail', supplierRef: 'NJHCQN', travelDate: '2026-12-15', fileName: 'Philip-Rome-Florence.pdf', uploadedBy: 'usr-aswin', uploadedAt: at('2026-08-06') });

  transactions.push(
    tx('tx-jannu', 'b-jannu', 240000, '2026-07-14', 'Bank transfer', 'UTR-ABR-240', 'Initial 50% deposit.', 'usr-henin'),
    tx('tx-menon', 'b-menon', 105000, '2026-09-08', 'UPI', 'UPI-MEN-105', 'Deposit plus ₹5,000 excess.', 'usr-aswin'),
    tx('tx-th-1', 'b-thomas', 160000, '2026-08-18', 'Bank transfer', 'UTR-TH-160', 'Initial 50%.', 'usr-gladwin'),
    tx('tx-th-2', 'b-thomas', 80000, '2026-09-28', 'Card', 'CARD-TH-80', 'Second 25%.', 'usr-gladwin'),
    tx('tx-jo', 'b-joseph', 240000, '2026-08-05', 'Bank transfer', 'UTR-JO-240', 'Paid in one transfer. Allocated across all three instalments.', 'usr-henin'),
    tx('tx-ge', 'b-george', 280000, '2026-07-08', 'UPI', 'UPI-GE-280', 'Full package amount.', 'usr-aswin'),
    tx('tx-ph', 'b-philip', 510000, '2026-06-18', 'Bank transfer', 'UTR-PH-510', 'Full package amount.', 'usr-gladwin'),
  );

  invoices.push(
    invoice('inv-jannu', 'INV-2401', 'b-jannu', '2026-07-03', 240000, 'initial'),
    invoice('inv-binish', 'INV-2410', 'b-binish', '2026-11-01', 180000, 'initial'),
    invoice('inv-menon', 'INV-2388', 'b-menon', '2026-09-01', 100000, 'initial'),
    invoice('inv-th-f', 'INV-2444', 'b-thomas', '2026-11-01', 80000, 'final'),
  );
  receipts.push(
    receipt('rc-jannu', 'RCT-2401', 'b-jannu', '2026-07-14', 240000, 'tx-jannu'),
    receipt('rc-menon', 'RCT-2388', 'b-menon', '2026-09-08', 105000, 'tx-menon'),
    receipt('rc-th-1', 'RCT-2420', 'b-thomas', '2026-08-18', 160000, 'tx-th-1'),
    receipt('rc-th-2', 'RCT-2433', 'b-thomas', '2026-09-28', 80000, 'tx-th-2'),
    receipt('rc-jo', 'RCT-2412', 'b-joseph', '2026-08-05', 240000, 'tx-jo'),
    receipt('rc-ge', 'RCT-2418', 'b-george', '2026-07-08', 280000, 'tx-ge'),
    receipt('rc-ph', 'RCT-2360', 'b-philip', '2026-06-18', 510000, 'tx-ph'),
  );

  reminders.push(
    { id: 'rm-1', bookingId: 'b-philip', title: 'Flight check-in', bookingRef: 'QR510', travellerIds: ['all'], travelDate: '2026-12-12', time: '05:10', relatedTicket: 'Philip-Rome-flights.pdf', description: 'Online check-in opens 24 hours before the Kochi departure.', status: 'Scheduled' },
    { id: 'rm-2', bookingId: 'b-philip', title: 'Airport transfer pickup', bookingRef: 'TR-88', travellerIds: ['all'], travelDate: '2026-12-12', time: '14:00', relatedTicket: 'Philip-Fiumicino-transfer.pdf', description: 'Driver will be in arrivals with a Roam To Revel card.', status: 'Scheduled' },
    { id: 'rm-3', bookingId: 'b-philip', title: 'Colosseum entry', bookingRef: 'OCO4345180', travellerIds: ['tr-leo'], travelDate: '2026-12-13', time: '12:45', relatedTicket: 'Leo-Colosseum.pdf', description: 'Be at the entrance 15 minutes before the timed slot.', status: 'Scheduled' },
    { id: 'rm-4', bookingId: 'b-philip', title: 'Train to Florence', bookingRef: 'NJHCQN', travellerIds: ['all'], travelDate: '2026-12-15', time: '09:30', relatedTicket: 'Philip-Rome-Florence.pdf', description: 'Roma Termini, 10:00 departure. Doors close one minute before.', status: 'Scheduled' },
    { id: 'rm-5', bookingId: 'b-philip', title: 'Hotel check-in', bookingRef: 'HT-ROM-3', travellerIds: ['all'], travelDate: '2026-12-12', time: '15:30', relatedTicket: 'Philip-Colours-of-Rome.pdf', description: 'The Colours of Rome, Via Gregorio VII 111.', status: 'Scheduled' },
  );

  const completedSpecs = [
    { key: 'mathew', customerId: 'cus-mathew', enquiryId: 'enq-mathew', family: 'Mathew family', contact: 'Lisa Mathew', mobile: '+91 9847002201', email: 'lisa.mathew@example.com', destination: 'Portugal', start: '2026-10-10', end: '2026-10-20', amount: 190000, coordinatorId: 'usr-henin', reference: 'RTR-B-1004', giftStage: 'In Progress', referrerId: null },
    { key: 'samuel', customerId: 'cus-samuel', enquiryId: 'enq-samuel', family: 'Samuel family', contact: 'Kiran Samuel', mobile: '+91 9847002202', email: 'kiran.samuel@example.com', destination: 'Greece', start: '2026-09-05', end: '2026-09-15', amount: 210000, coordinatorId: 'usr-aswin', reference: 'RTR-B-1008', giftStage: 'Completed', referrerId: 'ref-rinu', award: true },
    { key: 'dev', customerId: 'cus-dev', enquiryId: 'enq-dev', family: 'Dev family', contact: 'Nikhil Dev', mobile: '+91 9847004401', email: 'nikhil.dev@example.com', destination: 'Italy', start: '2026-10-20', end: '2026-10-28', amount: 175000, coordinatorId: 'usr-gladwin', reference: 'RTR-B-1012', giftStage: 'Not Started', referrerId: null },
    { key: 'fernandes', customerId: 'cus-fernandes', enquiryId: 'enq-fernandes', family: 'Fernandes family', contact: 'Maria Fernandes', mobile: '+91 9847004402', email: 'maria.fernandes@example.com', destination: 'Portugal', start: '2026-08-01', end: '2026-08-09', amount: 160000, coordinatorId: 'usr-henin', reference: 'RTR-B-1016', giftStage: 'Design Ready', referrerId: null },
    { key: 'costa', customerId: 'cus-costa', enquiryId: 'enq-costa', family: 'Costa family', contact: 'Peter Costa', mobile: '+44 7700441003', email: 'peter.costa@example.com', destination: 'Italy', start: '2026-07-02', end: '2026-07-10', amount: 220000, coordinatorId: 'usr-aswin', reference: 'RTR-B-1020', giftStage: 'Sent for Printing', referrerId: null, dueDate: '2026-10-30' },
    { key: 'das', customerId: 'cus-das', enquiryId: 'enq-das', family: 'Das family', contact: 'Anita Das', mobile: '+91 9847004404', email: 'anita.das@example.com', destination: 'Greece', start: '2026-06-12', end: '2026-06-20', amount: 185000, coordinatorId: 'usr-gladwin', reference: 'RTR-B-1024', giftStage: 'Dispatched', referrerId: null },
  ];

  completedSpecs.forEach((spec) => {
    enquiries.push(enquiry(spec.enquiryId, spec.customerId, 'Converted to Itinerary', spec.referrerId, '', spec.referrerId ? 'Referral' : 'Website', spec.contact, spec.email, spec.mobile, spec.destination, spec.start, spec.end, 'Kochi', at(spec.start), 2, 0, 'Completed trip.'));
    const booking = baseBooking({
      id: `b-${spec.key}`,
      enquiryId: spec.enquiryId,
      customerId: spec.customerId,
      reference: spec.reference,
      destination: spec.destination,
      startDate: spec.start,
      endDate: spec.end,
      packageAmount: spec.amount,
      coordinatorId: spec.coordinatorId,
      lockPackSharedAt: at(spec.start),
      instalmentRequests: {
        initial: request(`b-${spec.key}`, 'initial', at(spec.start), spec.start),
        second: request(`b-${spec.key}`, 'second', at(spec.start), spec.start),
        final: request(`b-${spec.key}`, 'final', at(spec.start), spec.end),
      },
      visualization: { fileName: `${spec.family}-visualization.mp4`, status: 'Shared', sharedAt: at(spec.start) },
      tips: { status: 'Sent', templateId: tipsForCountry(spec.destination)?.id || null, content: null, sharedAt: at(spec.start) },
      checklist: makeChecklist(`b-${spec.key}`, 14),
      travellers: [traveller(`tr-${spec.key}`, spec.contact)],
      releasedAt: at(spec.end, '08:00:00'),
      releasedBy: spec.coordinatorId,
      tripCompletedAt: at(spec.end, '18:00:00'),
    });
    pushBooking(booking);
    addPipelineItinerary(booking, spec.coordinatorId);
    addTask({ id: `t-${spec.key}`, bookingId: booking.id, name: `Hotel — ${spec.destination}`, category: 'Hotel Booking', description: 'Stay completed.', dueDate: spec.start, travelDate: spec.start, assignedTo: spec.coordinatorId, taskStatus: 'Done', bookingProgress: 'Confirmed', supplierRef: `HT-${spec.key}`, actualCost: 40000, estimatedCost: 40000 });
    addDoc({ id: `doc-${spec.key}`, bookingId: booking.id, taskId: `t-${spec.key}`, name: `${spec.key}-hotel.pdf`, type: 'Hotel', supplierRef: `HT-${spec.key}`, travelDate: spec.start, uploadedBy: spec.coordinatorId, uploadedAt: at(spec.start) });
    transactions.push(tx(`tx-${spec.key}`, booking.id, spec.amount, spec.start, 'Bank transfer', `UTR-${spec.key}`, 'Package paid in full.', spec.coordinatorId));
    receipts.push(receipt(`rc-${spec.key}`, `RCT-${spec.reference.slice(-4)}`, booking.id, spec.start, spec.amount, `tx-${spec.key}`));
    gifts.push(makeGift(spec, booking));
  });

  communications.push(
    comm('cm-1', 'enq-jannu', 'b-jannu', at('2026-06-18', '15:00:00'), 'Email', 'Jannu Abraham', 'First itinerary draft', 'Itinerary shared', 'usr-henin'),
    comm('cm-2', 'enq-jannu', 'b-jannu', at('2026-07-02', '16:00:00'), 'WhatsApp', 'Jannu Abraham', 'Revised itinerary', 'Revised itinerary shared', 'usr-aswin'),
    comm('cm-3', 'enq-jannu', 'b-jannu', at('2026-07-03', '11:00:00'), 'Email', 'Jannu Abraham', 'Booking lock pack and terms', 'Booking Lock Pack shared', 'usr-henin'),
    comm('cm-4', 'enq-jannu', 'b-jannu', at('2026-07-03', '11:05:00'), 'Email', 'Jannu Abraham', 'Initial payment request — ₹2,40,000', 'Payment request shared', 'usr-henin'),
    comm('cm-5', 'enq-jannu', 'b-jannu', at('2026-10-01', '14:40:00'), 'WhatsApp', 'Maria Abraham', 'Italy visualization', 'Itinerary visualization shared', 'usr-henin'),
    comm('cm-6', 'enq-jannu', 'b-jannu', at('2026-10-01', '15:00:00'), 'Email', 'Jannu Abraham', 'Second payment request — ₹1,20,000', 'Payment request shared', 'usr-henin'),
    comm('cm-7', 'enq-binish', 'b-binish', at('2026-10-30', '10:00:00'), 'Email', 'Binish George', 'Madeira lock pack', 'Booking Lock Pack shared', 'usr-gladwin'),
    comm('cm-8', 'enq-binish', 'b-binish', at('2026-11-01', '09:00:00'), 'WhatsApp', 'Binish George', 'Initial payment request — ₹1,80,000', 'Payment request shared', 'usr-gladwin'),
    comm('cm-9', 'enq-thomas', 'b-thomas', at('2026-10-28', '16:00:00'), 'Email', 'Anil Thomas', 'Portugal travel tips', 'Travel Tips Pack shared', 'usr-gladwin'),
    comm('cm-10', 'enq-philip', 'b-philip', at('2026-09-15', '16:12:00'), 'WhatsApp', 'Philip Mathew', 'Travel Wallet is ready', 'Travel Wallet released', 'usr-gladwin'),
    comm('cm-11', 'enq-samuel', 'b-samuel', at('2026-10-05', '11:00:00'), 'Email', 'Kiran Samuel', 'How was Greece?', 'Review request sent', 'usr-aswin'),
    comm('cm-12', 'enq-samuel', 'b-samuel', at('2026-10-05', '11:05:00'), 'WhatsApp', 'Kiran Samuel', 'Know a family who should travel with us?', 'Referral request sent', 'usr-aswin'),
  );

  activities.push(
    act('ac-1', at('2026-06-18'), 'enq-jannu', 'b-jannu', 'Itinerary created', 'usr-henin', ''),
    act('ac-2', at('2026-07-02'), 'enq-jannu', 'b-jannu', 'Itinerary revised to revision 2', 'usr-aswin', ''),
    act('ac-3', at('2026-07-02', '18:00:00'), 'enq-jannu', 'b-jannu', 'Itinerary approved and locked at ₹4,80,000', 'usr-henin', 'RTR-B-1042'),
    act('ac-4', at('2026-07-03', '11:00:00'), 'enq-jannu', 'b-jannu', 'Booking Lock Pack shared', 'usr-henin', 'RTR-B-1042'),
    act('ac-5', at('2026-07-14'), 'enq-jannu', 'b-jannu', 'Deposit of ₹2,40,000 received', 'usr-henin', 'UTR-ABR-240'),
    act('ac-6', at('2026-07-14', '10:00:00'), 'enq-jannu', 'b-jannu', 'Booking confirmed. Reference RTR-B-1042. Coordinator Henin.', 'usr-henin', 'RTR-B-1042'),
    act('ac-7', at('2026-09-20'), 'enq-jannu', 'b-jannu', 'Return flight cancelled and a replacement task opened', 'usr-aswin', 't-new-return'),
    act('ac-8', at('2026-10-01', '14:40:00'), 'enq-jannu', 'b-jannu', 'Itinerary visualization shared', 'usr-henin', 'RTR-B-1042'),
    act('ac-9', at('2026-10-01', '15:00:00'), 'enq-jannu', 'b-jannu', 'Second payment requested', 'usr-henin', 'RTR-B-1042'),
    act('ac-10', at('2026-09-08'), 'enq-menon', 'b-menon', '₹1,05,000 received. ₹5,000 carried to the second instalment.', 'usr-aswin', 'UPI-MEN-105'),
    act('ac-11', at('2026-09-15', '16:10:00'), 'enq-philip', 'b-philip', 'Travel Wallet released', 'usr-gladwin', 'RTR-B-1066'),
    act('ac-12', at('2026-09-16'), 'enq-samuel', 'b-samuel', 'Referral points awarded to Rinu George', 'usr-aswin', 'RTR-B-1008'),
    act('ac-13', at('2026-10-20', '18:00:00'), 'enq-mathew', 'b-mathew', 'Trip marked completed. Gift task created.', 'usr-henin', 'RTR-B-1004'),
  );

  const pointAwards = [
    { id: 'award-samuel', referrerId: 'ref-rinu', customerId: 'cus-samuel', bookingId: 'b-samuel', points: 210, netAmount: 210000, awardedAt: at('2026-09-16'), ruleId: 'rule-2026' },
  ];

  return {
    session: { userId: null },
    users,
    customers,
    enquiries,
    referrers,
    pointRules: [
      { id: 'rule-2026', name: 'Referral points — 2026', points: 1, perAmount: 1000, method: 'Per net amount', effectiveDate: '2026-01-01', status: 'Active', description: '1 point for every ₹1,000 of the referred trip’s net amount. Awarded once, after the trip is marked completed.' },
    ],
    pointAwards,
    itineraries,
    bookings,
    transactions,
    invoices,
    receipts,
    tasks,
    documents,
    reminders,
    communications,
    activities,
    gifts,
    travelTipsTemplates: travelTipTemplates,
    config: { giftDueDays: 18, terms: defaultTerms, photoConsentClause: defaultPhotoClause },
    seq: { customer: 2100, enquiry: 2100, referrer: 80, booking: 2100, task: 4000, tx: 5000, doc: 6000, comm: 7000, activity: 8000, invoice: 9000, receipt: 9100, gift: 1200, contact: 4000, reminder: 200, rule: 30, user: 50, tips: 100 },
  };
}

function customer(id, familyName, primaryContact, mobile, email, createdAt, photoConsent, socialHandles, notes, extraContacts) {
  return {
    id,
    familyName,
    primaryContact,
    mobile,
    email,
    contacts: [contact(`ct-${id}`, primaryContact, 'Primary', mobile, email, true, true), ...extraContacts],
    socialHandles,
    photoConsent,
    notes,
    createdAt: createdAt.includes('T') ? createdAt : at(createdAt),
    status: 'Active',
  };
}

function enquiry(id, customerId, status, referrerId, lostReason, source, fullName, email, mobile, destinations, departureDate, returnDate, flyFrom, submittedAt, adults, children, notes) {
  return {
    id,
    customerId,
    duplicateOfCustomerId: null,
    status,
    referrerId,
    lostReason,
    pendingProfile: null,
    submitted: {
      fullName,
      email,
      mobile,
      groupType: 'family',
      adults,
      children,
      destinations,
      departureDate,
      returnDate,
      flyFrom,
      budgetAmount: '',
      budgetCurrency: 'INR',
      accommodationTypes: ['4-star style'],
      specialRequirements: [],
      notes,
      source,
      submittedAt,
    },
  };
}

function traveller(id, name) {
  return { id, name };
}

function baseBooking(spec) {
  return {
    status: 'Confirmed',
    releasedAt: null,
    releasedBy: null,
    tripCompletedAt: null,
    ...spec,
    instalmentRequests: { initial: null, second: null, final: null, ...spec.instalmentRequests },
  };
}

function tx(id, bookingId, amount, date, method, reference, notes, recordedBy) {
  return { id, bookingId, amount, date, method, reference, notes, recordedBy };
}

function invoice(id, number, bookingId, date, amount, instalment) {
  return { id, number, bookingId, date, amount, instalment, kind: 'invoice' };
}

function receipt(id, number, bookingId, date, amount, transactionId) {
  return { id, number, bookingId, date, amount, transactionId, kind: 'receipt' };
}

function comm(id, enquiryId, bookingId, when, channel, recipient, subject, summary, sentBy) {
  return { id, enquiryId, bookingId, at: when, channel, recipients: [{ name: recipient }], subject, summary, document: summary, sentBy, deliveryStatus: 'Simulated — not delivered' };
}

function act(id, when, enquiryId, bookingId, description, userId, reference) {
  return { id, at: when, enquiryId, bookingId, taskId: null, description, userId, reference };
}

function makeGift(spec, booking) {
  const stages = ['Not Started', 'In Progress', 'Photos Collected', 'Design Ready', 'Sent for Printing', 'Printed', 'Dispatched', 'Delivered', 'Completed'];
  const index = stages.indexOf(spec.giftStage);
  const dueDate = spec.dueDate || addDaysLocal(spec.end, 18);
  const stageLog = stages.slice(0, index + 1).map((stage, step) => ({
    stage,
    at: at(addDaysLocal(spec.end, step + 1), '10:00:00'),
    note: stage === spec.giftStage ? 'Current stage' : '',
  }));
  const photos = index >= 2 ? [{ id: `ph-${spec.key}`, name: `${spec.family.replace(' family', '')}-favourite.jpg` }] : [];
  return {
    id: `gift-${spec.key}`,
    bookingId: booking.id,
    assignedUserId: spec.coordinatorId,
    dueDate,
    stage: spec.giftStage,
    notes: spec.giftStage === 'In Progress' ? 'Using the Instagram handle the family shared. No automatic collection.' : '',
    stageLog,
    photos,
    designReadyDate: index >= 3 ? addDaysLocal(spec.end, 8) : '',
    printingDate: index >= 4 ? addDaysLocal(spec.end, 12) : '',
    dispatchDate: index >= 6 ? addDaysLocal(spec.end, 16) : '',
    courier: index >= 6 ? 'BlueDart' : '',
    tracking: index >= 6 ? `BD${spec.reference.slice(-4)}` : '',
    deliveryDate: index >= 7 ? addDaysLocal(spec.end, 20) : '',
  };
}

function addDaysLocal(isoDate, days) {
  const d = new Date(`${isoDate}T00:00:00`);
  d.setDate(d.getDate() + days);
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
// Full website-form answers for a few sample enquiries, so the enquiry detail screen
// shows every question the customer answered. Other samples only carry the summary.
function sampleForm(enquiry, code, number, extra) {
  const s = enquiry.submitted;
  return {
    source: 'public_enquiry_form',
    submittedAt: s.submittedAt,
    traveller: {
      fullName: s.fullName,
      email: s.email,
      whatsappCountryCode: code,
      whatsappNumber: number,
      whatsapp: `${code} ${number}`,
      groupType: s.groupType,
      adults: s.adults,
      children: s.children,
      childDatesOfBirth: extra.childDatesOfBirth || [],
      totalTravellers: s.adults + s.children,
    },
    trip: {
      destinationCertainty: extra.certainty,
      destinations: s.destinations,
      departureDate: s.departureDate,
      returnDate: s.returnDate,
      dateFlexibility: extra.flexibility,
      flyFrom: s.flyFrom,
      flexibleNearestAirport: extra.nearestAirport || '',
    },
    budget: {
      amount: extra.budget || s.budgetAmount,
      currency: s.budgetCurrency,
      includes: extra.includes,
      accommodationTypes: extra.stay,
      accommodationPriorities: extra.priorities,
    },
    importantBits: {
      specialRequirements: extra.requirements,
      specialRequirementsOther: extra.requirementsOther || '',
      travelConfirmations: extra.confirmations,
      alreadyBooked: extra.booked,
    },
    personalTouch: {
      holidayVibes: extra.vibes,
      dreamExperience: extra.dream,
      specialOccasion: extra.occasion || [],
      birthdayDate: extra.birthday || '',
      anniversaryDate: extra.anniversary || '',
      additionalNotes: s.notes,
      heardAbout: { channel: extra.heard, otherDetail: '', referrer: extra.referrer || null },
    },
  };
}

function addSampleForms(state) {
  const extras = {
    'enq-iyer': { code: '+91', number: '9847003301', certainty: 'decided', flexibility: 'few_days', nearestAirport: 'yes', budget: '350000', includes: ['flights', 'accommodation', 'airport_transfers'], stay: ['four_star', 'boutique'], priorities: ['location', 'breakfast', 'quiet'], requirements: ['vegetarian'], confirmations: ['passports', 'insurance'], booked: ['nothing'], vibes: ['relax', 'food', 'instagram'], dream: 'Watching the sunset over the Douro river with a glass of port, and a long lazy lunch in Lisbon.', occasion: ['anniversary'], anniversary: '2027-08-04', heard: 'website' },
    'enq-jannu': { code: '+44', number: '7700 111001', certainty: 'decided', flexibility: 'fixed', nearestAirport: 'no', budget: '480000', includes: ['flights', 'accommodation', 'airport_transfers', 'activities'], stay: ['three_star', 'four_star'], priorities: ['location', 'family', 'breakfast'], requirements: ['children'], confirmations: ['passports', 'insurance'], booked: ['nothing'], vibes: ['explore', 'family', 'food'], dream: 'Showing the children the Colosseum and letting them throw a coin into the Trevi Fountain.', childDatesOfBirth: ['2019-03-14', '2012-09-02'], heard: 'referral', referrer: { name: 'Leena Varghese', whatsappCountryCode: '+44', whatsappNumber: '7700900111', whatsapp: '+44 7700900111', email: 'leena.varghese@example.com' } },
    'enq-jannu-2': { code: '+44', number: '7700 111001', certainty: 'ideas', flexibility: 'few_days', nearestAirport: 'yes', budget: '650000', includes: ['flights', 'accommodation', 'activities'], stay: ['four_star', 'apartments'], priorities: ['views', 'family'], requirements: ['children', 'other'], requirementsOther: 'Ski lessons for the children if possible.', confirmations: ['passports'], booked: ['nothing'], vibes: ['adventure', 'family'], dream: 'A snowy week with a scenic train ride and a proper chalet fire in the evening.', childDatesOfBirth: ['2019-03-14', '2012-09-02'], occasion: ['treat'], heard: 'whatsapp' },
    'enq-mehta': { code: '+91', number: '9847003303', certainty: 'ideas', flexibility: 'very_flexible', budget: '500000', includes: ['everything'], stay: ['four_star', 'open'], priorities: ['price', 'location'], requirements: ['none'], confirmations: ['passports', 'insurance'], booked: ['flights'], vibes: ['everything'], dream: 'Island hopping with whitewashed villages and fresh seafood by the water.', occasion: ['birthday'], birthday: '2027-10-05', heard: 'instagram' },
    'enq-fullform': { code: '+91', number: '9847005555', certainty: 'ideas', flexibility: 'few_days', nearestAirport: 'yes', budget: '300000', includes: ['flights', 'accommodation', 'airport_transfers', 'activities', 'car_rental', 'everything'], stay: ['budget', 'three_star', 'four_star', 'five_star', 'boutique', 'apartments', 'all_inclusive', 'open'], priorities: ['location', 'price', 'views', 'breakfast', 'pool', 'family', 'luxury', 'quiet'], requirements: ['vegetarian', 'halal', 'accessibility', 'elderly', 'children', 'dietary', 'medical', 'visa', 'other'], requirementsOther: 'Ground-floor rooms please, grandmother finds stairs difficult.', confirmations: ['passports', 'insurance'], booked: ['flights', 'accommodation', 'activities'], vibes: ['relax', 'explore', 'adventure', 'food', 'shopping', 'romance', 'family', 'instagram', 'everything'], dream: 'Watching the sunrise from Santorini with the whole family, then a hands-on pasta class in Tuscany.', childDatesOfBirth: ['2016-04-09', '2020-12-30'], occasion: ['birthday', 'anniversary', 'honeymoon', 'graduation', 'reunion', 'treat'], birthday: '2027-05-14', anniversary: '2027-05-18', heard: 'referral', referrer: { name: 'Leena Varghese', whatsappCountryCode: '+44', whatsappNumber: '7700900111', whatsapp: '+44 7700900111', email: 'leena.varghese@example.com' } },
    'enq-dup': { code: '+44', number: '7700 100200', certainty: 'decided', flexibility: 'few_days', nearestAirport: 'no', budget: '400000', includes: ['flights', 'accommodation'], stay: ['four_star'], priorities: ['family', 'pool'], requirements: ['children', 'dietary'], confirmations: ['passports', 'insurance'], booked: ['nothing'], vibes: ['family', 'explore'], dream: 'A relaxed week in Italy with plenty of gelato and no early mornings.', childDatesOfBirth: ['2018-06-21'], heard: 'referral', referrer: { name: 'Philip Mathew', whatsappCountryCode: '+44', whatsappNumber: '7700100200', whatsapp: '+44 7700 100200', email: 'philip.family@example.com' } },
  };
  return {
    ...state,
    enquiries: state.enquiries.map((item) => {
      const extra = extras[item.id];
      return extra ? { ...item, form: sampleForm(item, extra.code, extra.number, extra) } : item;
    }),
  };
}
