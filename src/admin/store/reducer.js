import { flushSync } from 'react-dom';
import { createSeed } from '../data/seed';
import { handlers } from './mutations';

export function reducer(state, action) {
  if (action.type === 'demo/reset') {
    const fresh = createSeed();
    action.respond?.({ ok: true });
    return { ...fresh, session: state.session };
  }
  const handler = handlers[action.type];
  if (!handler) return state;
  const result = handler(state, action.payload || {});
  if (result.error) {
    action.respond?.({ ok: false, error: result.error, ...(result.meta || {}) });
    return state;
  }
  action.respond?.({ ok: true, ...(result.meta || {}) });
  return result.state;
}

export function createApi(dispatch) {
  const run = (type, payload) => {
    let result = { ok: true };
    flushSync(() => {
      dispatch({
        type,
        payload,
        respond: (value) => {
          result = value;
        },
      });
    });
    return result;
  };
  return {
    login: (payload) => run('session/login', payload),
    logout: () => run('session/logout'),
    resetDemo: () => run('demo/reset'),
    saveUser: (payload) => run('user/save', payload),
    deleteUser: (payload) => run('user/delete', payload),
    saveCustomer: (payload) => run('customer/save', payload),
    deleteCustomer: (payload) => run('customer/delete', payload),
    saveContact: (payload) => run('contact/save', payload),
    deleteContact: (payload) => run('contact/delete', payload),
    makePrimary: (payload) => run('contact/primary', payload),
    setEnquiryStatus: (payload) => run('enquiry/status', payload),
    mapReferrer: (payload) => run('enquiry/referrer', payload),
    linkEnquiryCustomer: (payload) => run('enquiry/link', payload),
    resolveDuplicate: (payload) => run('enquiry/duplicate', payload),
    saveReferrer: (payload) => run('referrer/save', payload),
    deleteReferrer: (payload) => run('referrer/delete', payload),
    savePointRule: (payload) => run('rule/save', payload),
    deletePointRule: (payload) => run('rule/delete', payload),
    receivePublicEnquiry: (payload) => run('enquiry/receive', payload),
    startItinerary: (payload) => run('itinerary/start', payload),
    saveItineraryDraft: (payload) => run('itinerary/save', payload),
    shareItinerary: (payload) => run('itinerary/share', payload),
    reviseItinerary: (payload) => run('itinerary/revise', payload),
    approveAndLock: (payload) => run('itinerary/lock', payload),
    startAmendment: (payload) => run('itinerary/amend', payload),
    shareLockPack: (payload) => run('booking/lockpack', payload),
    requestInstalment: (payload) => run('booking/request', payload),
    recordPayment: (payload) => run('booking/pay', payload),
    assignCoordinator: (payload) => run('booking/coordinator', payload),
    createTasks: (payload) => run('task/create', payload),
    saveBookingTasks: (payload) => run('task/save', payload),
    updateTask: (payload) => run('task/update', payload),
    addTaskActivity: (payload) => run('task/activity', payload),
    cancelTask: (payload) => run('task/cancel', payload),
    deleteBookingTask: (payload) => run('task/delete', payload),
    saveVisualizationFile: (payload) => run('viz/file', payload),
    shareVisualization: (payload) => run('viz/share', payload),
    saveTips: (payload) => run('tips/save', payload),
    shareTips: (payload) => run('tips/share', payload),
    toggleChecklist: (payload) => run('check/toggle', payload),
    shareChecklist: (payload) => run('check/share', payload),
    addDocument: (payload) => run('doc/add', payload),
    replaceDocument: (payload) => run('doc/replace', payload),
    removeDocument: (payload) => run('doc/remove', payload),
    releaseWallet: (payload) => run('wallet/release', payload),
    saveReminder: (payload) => run('reminder/save', payload),
    completeTrip: (payload) => run('trip/complete', payload),
    updateGift: (payload) => run('gift/update', payload),
    saveConfig: (payload) => run('config/save', payload),
    updateTemplateStatus: (payload) => run('tips/template', payload),
    saveTipsTemplate: (payload) => run('tips/template-save', payload),
    deleteTipsTemplate: (payload) => run('tips/template-delete', payload),
    recordShare: (payload) => run('comm/share', payload),
  };
}
