export const ENQUIRY_STATUSES = [
  'New',
  'Under Review',
  'Awaiting Customer Information',
  'Qualified',
  'Converted to Itinerary',
  'Rejected',
  'Closed',
  'Lost / Not Proceeding',
];

export const REASON_STATUSES = ['Rejected', 'Lost / Not Proceeding'];

export const TASK_STATUSES = ['Open', 'In Progress', 'Blocked', 'Done'];

export const BOOKING_PROGRESS = [
  'Not Started',
  'Options Shortlisted',
  'Awaiting Customer Approval',
  'Reservation Pending',
  'Confirmed',
  'Cancelled',
];

export const TASK_TIME_RELATIONS = ['Before', 'After'];

export const TASK_TYPE_FIELDS = {
  'Flight Booking': [
    { key: 'from', label: 'From', required: true },
    { key: 'to', label: 'To', required: true },
    { key: 'date', label: 'Travel date', type: 'date', required: true },
    { key: 'timeRelation', label: 'Time window', type: 'timeRelation', required: true },
    { key: 'time', label: 'Time', type: 'time', required: true },
  ],
  'Hotel Booking': [
    { key: 'hotelName', label: 'Hotel / stay', required: true },
    { key: 'location', label: 'Location' },
    { key: 'checkIn', label: 'Check-in', type: 'date', required: true },
    { key: 'checkOut', label: 'Check-out', type: 'date', required: true },
    { key: 'timeRelation', label: 'Check-in time window', type: 'timeRelation' },
    { key: 'time', label: 'Check-in time', type: 'time' },
  ],
  'Transportation Booking': [
    { key: 'from', label: 'From', required: true },
    { key: 'to', label: 'To', required: true },
    { key: 'date', label: 'Travel date', type: 'date', required: true },
    { key: 'timeRelation', label: 'Time window', type: 'timeRelation', required: true },
    { key: 'time', label: 'Time', type: 'time', required: true },
  ],
  'Event Ticket': [
    { key: 'eventName', label: 'Event', required: true },
    { key: 'location', label: 'Location' },
    { key: 'date', label: 'Event date', type: 'date', required: true },
    { key: 'timeRelation', label: 'Time window', type: 'timeRelation', required: true },
    { key: 'time', label: 'Time', type: 'time', required: true },
  ],
  Food: [
    { key: 'venue', label: 'Restaurant / venue', required: true },
    { key: 'location', label: 'Location' },
    { key: 'date', label: 'Date', type: 'date', required: true },
    { key: 'timeRelation', label: 'Time window', type: 'timeRelation', required: true },
    { key: 'time', label: 'Time', type: 'time', required: true },
  ],
};

export const TASK_CATEGORIES = Object.keys(TASK_TYPE_FIELDS);

export const KIND_TO_CATEGORY = {
  flight: 'Flight Booking',
  hotel: 'Hotel Booking',
  train: 'Transportation Booking',
  attraction: 'Event Ticket',
  transfer: 'Transportation Booking',
  meal: 'Food',
};

export const CATEGORY_DOC_TYPE = {
  'Flight Booking': 'Flight',
  'Hotel Booking': 'Hotel',
  'Transportation Booking': 'Other',
  'Event Ticket': 'Attraction',
  Food: 'Other',
};

export const DOC_TYPES = ['Flight', 'Hotel', 'Rail', 'Attraction', 'Other'];

/** Supporting docs are stored in the browser mock; keep uploads modest. */
export const DOC_FILE_MAX_BYTES = 2 * 1024 * 1024;

export const PAYMENT_METHODS = ['UPI', 'Bank transfer', 'Card', 'Cash', 'Payment link'];

export const INSTALMENT_KEYS = [
  { key: 'initial', label: 'Initial payment', percent: 50 },
  { key: 'second', label: 'Second payment', percent: 25 },
  { key: 'final', label: 'Final payment', percent: 25 },
];

export const GIFT_STAGES = [
  'Not Started',
  'In Progress',
  'Photos Collected',
  'Design Ready',
  'Sent for Printing',
  'Printed',
  'Dispatched',
  'Delivered',
  'Completed',
];

export const INCLUSION_LABELS = {
  included: 'Included',
  optional: 'Optional',
  not_included: 'Not included',
};

export const PERIODS = ['Morning', 'Afternoon', 'Evening', 'Night'];

export const BLOCK_KINDS = [
  { value: 'flight', label: 'Flight' },
  { value: 'hotel', label: 'Hotel' },
  { value: 'train', label: 'Train' },
  { value: 'attraction', label: 'Attraction' },
  { value: 'transfer', label: 'Transfer' },
  { value: 'meal', label: 'Meal' },
  { value: 'activity', label: 'Activity' },
  { value: 'note', label: 'Note' },
];

export const PHOTO_CONSENT = ['Pending', 'Granted', 'Declined'];

export const CUSTOMER_STATUSES = ['Active', 'Inactive'];

export const STORE_VERSION = 1;
