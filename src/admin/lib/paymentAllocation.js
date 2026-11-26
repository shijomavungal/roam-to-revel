import { INSTALMENT_KEYS } from './constants';
import { todayISO } from './format';

export function splitPackage(totalAmount) {
  const total = Math.round(Number(totalAmount) || 0);
  const initial = Math.round(total * 0.5);
  const second = Math.round(total * 0.25);
  const final = total - initial - second;
  return [initial, second, final];
}

export function allocatePayments(packageAmount, transactions = [], requests = {}, today = todayISO()) {
  const expecteds = splitPackage(packageAmount);
  const allocated = [0, 0, 0];
  const carriedIn = [0, 0, 0];
  const ordered = [...transactions].sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.id).localeCompare(String(b.id)));

  ordered.forEach((tx) => {
    let left = Math.round(Number(tx.amount) || 0);
    let startedAt = -1;
    for (let i = 0; i < 3 && left > 0; i += 1) {
      const room = expecteds[i] - allocated[i];
      if (room <= 0) continue;
      if (startedAt < 0) startedAt = i;
      const take = Math.min(room, left);
      allocated[i] += take;
      if (startedAt < i) carriedIn[i] += take;
      left -= take;
    }
  });

  const instalments = INSTALMENT_KEYS.map((inst, index) => {
    const expected = expecteds[index];
    const got = allocated[index];
    const outstanding = Math.max(0, expected - got);
    const request = requests?.[inst.key] || null;
    let status = 'Not Requested';
    if (expected > 0 && outstanding === 0) status = 'Paid';
    else if (got > 0) status = 'Partially Paid';
    else if (request?.sentAt) status = request.dueDate && request.dueDate < today ? 'Overdue' : 'Sent to Customer';
    return {
      ...inst,
      expected,
      allocated: got,
      carriedIn: carriedIn[index],
      outstanding,
      status,
      request,
    };
  });

  const totalReceived = ordered.reduce((sum, tx) => sum + Math.round(Number(tx.amount) || 0), 0);
  const totalOutstanding = instalments.reduce((sum, inst) => sum + inst.outstanding, 0);

  return { instalments, totalReceived, totalOutstanding, currencyTotal: expecteds.reduce((s, n) => s + n, 0) };
}

export function initialIsSettled(allocation) {
  const initial = allocation.instalments.find((inst) => inst.key === 'initial');
  return Boolean(initial && initial.expected > 0 && initial.outstanding === 0);
}
