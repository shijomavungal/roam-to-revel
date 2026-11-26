import { createContext, useContext, useEffect, useMemo, useReducer } from 'react';
import { STORE_VERSION } from '../lib/constants';
import { addMissingSamples, createSeed } from '../data/seed';
import { migrateReferralRules } from '../lib/referralPoints';
import { migrateIdentifiers } from '../lib/identifiers';
import { createApi, reducer } from './reducer';

const STORAGE_KEY = 'rtr:admin-store';
const PortalContext = createContext(null);

function loadState() {
  try {
    const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    if (raw?.version === STORE_VERSION && raw.state?.users && raw.state?.bookings) return migrateIdentifiers(migrateReferralRules(addMissingSamples(raw.state)));
  } catch {
    /* use the seed */
  }
  return createSeed();
}

export function PortalProvider({ children }) {
  const [state, dispatch] = useReducer(reducer, null, loadState);
  const api = useMemo(() => createApi(dispatch), []);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ version: STORE_VERSION, state }));
  }, [state]);

  const value = useMemo(() => ({ state, ...api }), [state, api]);
  return <PortalContext.Provider value={value}>{children}</PortalContext.Provider>;
}

export function usePortal() {
  const context = useContext(PortalContext);
  if (!context) throw new Error('usePortal must be used inside PortalProvider');
  return context;
}
