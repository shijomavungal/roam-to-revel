/** Icons available for travel-tips section titles (PDF preview). */
export const TIP_SECTION_ICONS = [
  { emoji: '📱', label: 'Phone / before travel' },
  { emoji: '🚆', label: 'Train' },
  { emoji: '🎒', label: 'Luggage' },
  { emoji: '💶', label: 'Money' },
  { emoji: '🚕', label: 'Transport' },
  { emoji: '⛪', label: 'Vatican / church' },
  { emoji: '🏛', label: 'Sightseeing' },
  { emoji: '🍝', label: 'Food' },
  { emoji: '💧', label: 'Comfort' },
  { emoji: '🛍', label: 'Shopping' },
  { emoji: '⚠', label: 'Safety' },
  { emoji: '🌐', label: 'Connectivity' },
  { emoji: '🙏', label: 'Pilgrimage' },
  { emoji: '🆘', label: 'Emergency' },
  { emoji: '✈', label: 'Flight' },
  { emoji: '🏨', label: 'Hotel' },
  { emoji: '🗺', label: 'Maps' },
  { emoji: '🌤', label: 'Weather' },
  { emoji: '💊', label: 'Health' },
  { emoji: '✦', label: 'General' },
];

export function defaultTipIcon(heading = '') {
  const text = String(heading).toLowerCase();
  if (text.includes('before')) return '📱';
  if (text.includes('train')) return '🚆';
  if (text.includes('luggage')) return '🎒';
  if (text.includes('money') || text.includes('payment')) return '💶';
  if (text.includes('transport')) return '🚕';
  if (text.includes('vatican')) return '⛪';
  if (text.includes('sightseeing') || text.includes('etiquette')) return '🏛';
  if (text.includes('food')) return '🍝';
  if (text.includes('comfortable')) return '💧';
  if (text.includes('shopping')) return '🛍';
  if (text.includes('safety')) return '⚠';
  if (text.includes('connectivity')) return '🌐';
  if (text.includes('pilgrimage')) return '🙏';
  if (text.includes('emergency')) return '🆘';
  if (text.includes('flight') || text.includes('airport')) return '✈';
  if (text.includes('hotel') || text.includes('stay')) return '🏨';
  if (text.includes('weather') || text.includes('climate')) return '🌤';
  if (text.includes('health') || text.includes('medical')) return '💊';
  return '✦';
}

export function resolveTipIcon(section) {
  const chosen = String(section?.icon || '').trim();
  if (chosen) return chosen;
  return defaultTipIcon(section?.heading);
}
