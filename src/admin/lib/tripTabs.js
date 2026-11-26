export const TRIP_TABS = [
  { id: 'Overview', label: 'Overview', icon: 'dashboard' },
  { id: 'Itinerary', label: 'Itinerary', icon: 'plan' },
  { id: 'Lock pack & payments', label: 'Lock', icon: 'pay' },
  { id: 'Tasks', label: 'Tasks', icon: 'tasks' },
  { id: 'Visualization', label: 'Visual', icon: 'board' },
  { id: 'Tips & checklist', label: 'Tips', icon: 'tips' },
  { id: 'Trip files', label: 'Files', icon: 'files' },
  { id: 'Wallet', label: 'Wallet', icon: 'wallet' },
  { id: 'Communications', label: 'Comms', icon: 'enquiry' },
  { id: 'Activity', label: 'Activity', icon: 'chart' },
  { id: 'Gift', label: 'Gift', icon: 'gift' },
];

const TRIP_TAB_IDS = new Set(TRIP_TABS.map((item) => item.id));

const TAB_ALIASES = {
  wallet: 'Wallet',
  gift: 'Gift',
  visualization: 'Visualization',
  visual: 'Visualization',
  itinerary: 'Itinerary',
};

export function resolveTripTab(value) {
  const raw = String(value || '').trim();
  if (!raw) return 'Overview';
  if (TRIP_TAB_IDS.has(raw)) return raw;
  return TAB_ALIASES[raw.toLowerCase()] || 'Overview';
}

export function tripTabPath(enquiryId, tab) {
  if (!enquiryId) return '/admin/bookings';
  const resolved = resolveTripTab(tab);
  if (resolved === 'Overview') return `/admin/trips/${enquiryId}`;
  return `/admin/trips/${enquiryId}?tab=${encodeURIComponent(resolved)}`;
}
