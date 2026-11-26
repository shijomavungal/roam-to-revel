export const POINTS_METHOD = 'Per net amount';

// Points = whole blocks of `perAmount` in the trip's net amount, times `points` per block.
// Example: 1 point per ₹1,000 -> a ₹2,10,000 trip earns 210 points. Part blocks earn nothing.
export function calcReferralPoints(rule, netAmount) {
  if (!rule) return 0;
  const perAmount = Number(rule.perAmount);
  if (!(perAmount > 0)) return Number(rule.points) || 0;
  const net = Math.max(0, Number(netAmount) || 0);
  return Math.floor(net / perAmount) * (Number(rule.points) || 0);
}

export function describeRule(rule, formatMoney) {
  if (!rule) return '';
  const points = Number(rule.points) || 0;
  const label = `${points} point${points === 1 ? '' : 's'}`;
  if (!(Number(rule.perAmount) > 0)) return `${label} per completed trip`;
  return `${label} for every ${formatMoney(rule.perAmount)} of net trip amount`;
}

// Old saved browser data used a fixed number of points per trip. Convert it to the
// per-amount rule and recalculate awards so nothing keeps showing the old figures.
export function migrateReferralRules(state) {
  if (!state?.pointRules || state.pointRules.every((rule) => Number(rule.perAmount) > 0)) return state;
  const used = new Set((state.pointAwards || []).map((award) => award.ruleId));
  const pointRules = state.pointRules
    .filter((rule) => Number(rule.perAmount) > 0 || used.has(rule.id) || rule.status === 'Active')
    .map((rule) => (Number(rule.perAmount) > 0 ? rule : { ...rule, method: POINTS_METHOD, points: 1, perAmount: 1000 }));
  const pointAwards = (state.pointAwards || []).map((award) => {
    if (award.netAmount !== undefined) return award;
    const booking = (state.bookings || []).find((item) => item.id === award.bookingId);
    const rule = pointRules.find((item) => item.id === award.ruleId);
    const netAmount = Number(booking?.packageAmount) || 0;
    return { ...award, netAmount, points: calcReferralPoints(rule, netAmount) };
  });
  return { ...state, pointRules, pointAwards };
}
