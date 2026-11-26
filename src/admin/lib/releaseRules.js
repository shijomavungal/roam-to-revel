import { CATEGORY_DOC_TYPE } from './constants';
import { allocatePayments, initialIsSettled } from './paymentAllocation';

export function bookingAllocation(booking, transactions) {
  return allocatePayments(booking.packageAmount, transactions, booking.instalmentRequests);
}

export function activeTasks(tasks) {
  return tasks.filter((task) => task.bookingProgress !== 'Cancelled');
}

export function documentGaps(tasks, documents) {
  const missing = [];
  activeTasks(tasks).forEach((task) => {
    const type = CATEGORY_DOC_TYPE[task.category];
    if (!type) return;
    const related = documents.filter((doc) => doc.taskId === task.id && doc.status !== 'Replaced');
    if (related.length === 0) missing.push({ task, type });
  });
  return { missing, unverified: [] };
}

export function evaluateRelease(booking, tasks, transactions, documents) {
  if (booking.releasedAt) {
    return {
      status: 'Released',
      canRelease: false,
      paymentOk: true,
      tasksOk: true,
      reasons: [],
      ...documentGaps(tasks, documents),
      allocation: bookingAllocation(booking, transactions),
    };
  }
  const allocation = bookingAllocation(booking, transactions);
  const paymentOk = allocation.totalOutstanding === 0 && allocation.totalReceived > 0 && initialIsSettled(allocation);
  const openTasks = activeTasks(tasks).filter((task) => task.taskStatus !== 'Done');
  const tasksOk = activeTasks(tasks).length > 0 && openTasks.length === 0;
  const reasons = [];
  if (!paymentOk) reasons.push('Outstanding balance must be zero before release.');
  if (!tasksOk) {
    reasons.push(
      openTasks.length
        ? `${openTasks.length} active task${openTasks.length === 1 ? '' : 's'} still not Done.`
        : 'Create and complete the booking tasks before release.',
    );
  }
  let status = 'Ready for Release';
  if (!paymentOk) status = 'On Hold — Payment Pending';
  else if (!tasksOk) status = 'On Hold — Booking Tasks Pending';
  return {
    status,
    canRelease: paymentOk && tasksOk,
    paymentOk,
    tasksOk,
    reasons,
    ...documentGaps(tasks, documents),
    allocation,
  };
}
