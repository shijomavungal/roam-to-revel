import { evaluateRelease } from './releaseRules';
import { todayISO } from './format';
import { allocatePayments } from './paymentAllocation';

export function byId(list, id) {
  return list.find((item) => item.id === id) || null;
}

export function userById(state, id) {
  return byId(state.users, id);
}

export function customerById(state, id) {
  return byId(state.customers, id);
}

export function enquiryById(state, id) {
  return byId(state.enquiries, id);
}

export function bookingById(state, id) {
  return byId(state.bookings, id);
}

export function bookingForEnquiry(state, enquiryId) {
  return state.bookings.find((item) => item.enquiryId === enquiryId) || null;
}

export function itineraryForEnquiry(state, enquiryId) {
  return state.itineraries.find((item) => item.enquiryId === enquiryId) || null;
}

export function tasksForBooking(state, bookingId) {
  return state.tasks.filter((task) => task.bookingId === bookingId);
}

export function docsForBooking(state, bookingId) {
  return state.documents.filter((doc) => doc.bookingId === bookingId);
}

export function txForBooking(state, bookingId) {
  return state.transactions.filter((tx) => tx.bookingId === bookingId);
}

export function allocationFor(state, booking) {
  if (!booking) return null;
  return allocatePayments(booking.packageAmount, txForBooking(state, booking.id), booking.instalmentRequests);
}

export function releaseFor(state, booking) {
  if (!booking) return null;
  return evaluateRelease(booking, tasksForBooking(state, booking.id), txForBooking(state, booking.id), docsForBooking(state, booking.id));
}

export function giftForBooking(state, bookingId) {
  return state.gifts.find((gift) => gift.bookingId === bookingId) || null;
}

export function isTaskOverdue(task, today = todayISO()) {
  if (!task.dueDate || task.taskStatus === 'Done' || task.bookingProgress === 'Cancelled') return false;
  return task.dueDate < today;
}

export function isGiftOverdue(gift, today = todayISO()) {
  if (!gift?.dueDate) return false;
  if (gift.stage === 'Completed' || gift.stage === 'Delivered') return false;
  return gift.dueDate < today;
}

export function customerStats(state, customerId) {
  const enquiries = state.enquiries.filter((item) => item.customerId === customerId);
  const bookings = state.bookings.filter((item) => item.customerId === customerId);
  const confirmed = bookings.filter((item) => item.status === 'Confirmed' || item.tripCompletedAt);
  const referrer = state.referrers.find((item) => item.customerId === customerId);
  const referralCount = referrer ? state.enquiries.filter((item) => item.referrerId === referrer.id).length : 0;
  return { enquiries: enquiries.length, confirmed: confirmed.length, referralCount };
}

export function referrerStats(state, referrerId) {
  const enquiries = state.enquiries.filter((item) => item.referrerId === referrerId);
  const awards = state.pointAwards.filter((item) => item.referrerId === referrerId);
  const completed = enquiries.filter((enquiry) => {
    const booking = bookingForEnquiry(state, enquiry.id);
    return Boolean(booking?.tripCompletedAt);
  });
  return {
    count: enquiries.length,
    completed: completed.length,
    points: awards.reduce((sum, award) => sum + award.points, 0),
  };
}

export function activePointRule(state, today = todayISO()) {
  return state.pointRules
    .filter((rule) => rule.status === 'Active' && rule.effectiveDate <= today)
    .sort((a, b) => b.effectiveDate.localeCompare(a.effectiveDate))[0] || null;
}

export function commsFor(state, { enquiryId, bookingId }) {
  return state.communications
    .filter((item) => (enquiryId && item.enquiryId === enquiryId) || (bookingId && item.bookingId === bookingId))
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export function activityFor(state, { enquiryId, bookingId, taskId }) {
  return state.activities
    .filter((item) => {
      if (taskId) return item.taskId === taskId;
      if (bookingId && item.bookingId === bookingId) return true;
      if (enquiryId && item.enquiryId === enquiryId) return true;
      return false;
    })
    .sort((a, b) => String(b.at).localeCompare(String(a.at)));
}

export function upcomingBooking(booking, today = todayISO()) {
  return booking.status === 'Confirmed' && !booking.tripCompletedAt && booking.endDate >= today;
}

export function selectDashboard(state, today = todayISO()) {
  const enquiries = state.enquiries;
  const confirmed = state.bookings.filter((item) => item.reference && (item.status === 'Confirmed' || item.tripCompletedAt));
  const bookingTasks = state.tasks;
  const overdueTasks = bookingTasks.filter((task) => isTaskOverdue(task, today));
  const blocked = bookingTasks.filter((task) => task.taskStatus === 'Blocked' && task.bookingProgress !== 'Cancelled');
  const activeTasks = bookingTasks.filter((task) => task.taskStatus !== 'Done' && task.bookingProgress !== 'Cancelled');
  const instalmentRows = [];
  state.bookings.forEach((booking) => {
    const allocation = allocationFor(state, booking);
    allocation.instalments.forEach((inst) => {
      if (inst.status === 'Paid' || inst.status === 'Not Requested') return;
      instalmentRows.push({ booking, inst });
    });
  });
  const releases = state.bookings.filter((item) => item.status === 'Confirmed' || item.tripCompletedAt).map((booking) => ({
    booking,
    release: releaseFor(state, booking),
  }));
  const gifts = state.gifts;
  return {
    totalEnquiries: enquiries.length,
    newEnquiries: enquiries.filter((item) => item.status === 'New').length,
    underReview: enquiries.filter((item) => item.status === 'Under Review').length,
    confirmedBookings: confirmed.length,
    upcomingTrips: state.bookings.filter((item) => upcomingBooking(item, today)).length,
    activeTasks: activeTasks.length,
    overdueTasks: overdueTasks.length,
    blockedTasks: blocked.length,
    pendingPayments: instalmentRows.length,
    overduePayments: instalmentRows.filter((row) => row.inst.status === 'Overdue').length,
    walletsReady: releases.filter((row) => row.release.status === 'Ready for Release').length,
    walletsOnHold: releases.filter((row) => row.release.status.startsWith('On Hold')).length,
    walletsReleased: releases.filter((row) => row.release.status === 'Released').length,
    missingDocs: releases.filter((row) => row.release.missing.length).length,
    taskLists: {
      overdue: overdueTasks,
      approaching: bookingTasks.filter((task) => task.dueDate && task.dueDate >= today && task.dueDate <= addOffset(today, 7) && task.taskStatus !== 'Done' && task.bookingProgress !== 'Cancelled'),
      blocked,
      awaitingCustomer: bookingTasks.filter((task) => task.bookingProgress === 'Awaiting Customer Approval'),
      missingRef: bookingTasks.filter((task) => task.category !== 'Supporting Document Collection' && task.bookingProgress !== 'Cancelled' && task.taskStatus !== 'Open' && !task.supplierRef),
      followUp: bookingTasks.filter((task) => task.nextFollowUp && task.nextFollowUp < today && task.taskStatus !== 'Done' && task.bookingProgress !== 'Cancelled'),
    },
    payments: {
      initialPending: instalmentRows.filter((row) => row.inst.key === 'initial'),
      secondPending: instalmentRows.filter((row) => row.inst.key === 'second' && row.inst.status !== 'Overdue'),
      secondOverdue: instalmentRows.filter((row) => row.inst.key === 'second' && row.inst.status === 'Overdue'),
      finalPending: instalmentRows.filter((row) => row.inst.key === 'final' && row.inst.status !== 'Overdue'),
      finalOverdue: instalmentRows.filter((row) => row.inst.key === 'final' && row.inst.status === 'Overdue'),
      received: state.transactions,
    },
    visualization: {
      notShared: state.bookings.filter((item) => item.status === 'Confirmed' && !item.tripCompletedAt && item.visualization?.status !== 'Shared'),
      shared: state.bookings.filter((item) => item.visualization?.status === 'Shared'),
    },
    gifts: {
      notStarted: gifts.filter((gift) => gift.stage === 'Not Started').length,
      inProgress: gifts.filter((gift) => gift.stage === 'In Progress' || gift.stage === 'Photos Collected').length,
      designReady: gifts.filter((gift) => gift.stage === 'Design Ready').length,
      printing: gifts.filter((gift) => gift.stage === 'Sent for Printing' || gift.stage === 'Printed').length,
      dispatched: gifts.filter((gift) => gift.stage === 'Dispatched').length,
      delivered: gifts.filter((gift) => gift.stage === 'Delivered' || gift.stage === 'Completed').length,
      overdue: gifts.filter((gift) => isGiftOverdue(gift, today)).length,
    },
    releases,
  };
}

function addOffset(iso, days) {
  const d = new Date(`${iso}T00:00:00`);
  d.setDate(d.getDate() + days);
  const z = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}

export function taskMonitoring(state, today = todayISO()) {
  const tasks = state.tasks;
  return {
    total: tasks.length,
    open: tasks.filter((task) => task.taskStatus === 'Open' && task.bookingProgress !== 'Cancelled').length,
    inProgress: tasks.filter((task) => task.taskStatus === 'In Progress').length,
    done: tasks.filter((task) => task.taskStatus === 'Done' && task.bookingProgress !== 'Cancelled').length,
    blocked: tasks.filter((task) => task.taskStatus === 'Blocked').length,
    overdue: tasks.filter((task) => isTaskOverdue(task, today)).length,
  };
}
