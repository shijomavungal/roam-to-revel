import { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigate } from 'react-router-dom';
import logo from '../../img/Roam-To-Revel-Official-Horizontal-Logo-400x99.png';
import { usePortal } from '../store/portalStore';
import { AdminIcon } from '../components/AdminIcon';
import { TravelArt } from '../components/TravelArt';
import { isTaskOverdue } from '../lib/selectors';
import { formatDate } from '../lib/format';
import { enquiryNo } from '../lib/identifiers';
import '../styles/admin.css';
import '../styles/admin-theme.css';

// Menu follows the TravelPro template: single links, plus expandable groups.
// `also` lists other paths that should keep the item highlighted.
const MENU = [
  { key: 'dashboard', label: 'Dashboard', icon: 'dashboard', to: '/admin/dashboard' },
  { key: 'enquiries', label: 'Enquiries', icon: 'enquiry', to: '/admin/enquiries', badge: 'enquiries' },
  { key: 'customers', label: 'Customers', icon: 'users', to: '/admin/customers' },
  {
    key: 'bookings',
    label: 'Bookings',
    icon: 'briefcase',
    children: [
      { to: '/admin/bookings', label: 'All Bookings', also: ['/admin/trips'] },
      { to: '/admin/itineraries', label: 'Itineraries' },
      { to: '/admin/visualization', label: 'Visualization' },
      { to: '/admin/wallets', label: 'Travel Wallet' },
      { to: '/admin/gifts', label: 'Trip Closure & Gifts' },
    ],
  },
  { key: 'payments', label: 'Payments', icon: 'pay', to: '/admin/payments' },
  {
    key: 'tasks',
    label: 'Tasks',
    icon: 'tasks',
    badge: 'tasks',
    children: [
      { to: '/admin/tasks', label: 'Booking Tasks' },
      { to: '/admin/my-tasks', label: 'My Tasks' },
    ],
  },
  {
    key: 'reports',
    label: 'Reports',
    icon: 'chart',
    children: [
      { to: '/admin/task-monitoring', label: 'Task Monitoring' },
      { to: '/admin/referral-points', label: 'Referral Points' },
    ],
  },
  {
    key: 'masters',
    label: 'Masters',
    icon: 'layers',
    children: [
      { to: '/admin/referrers', label: 'Referrers' },
      { to: '/admin/users', label: 'Users' },
      { to: '/admin/travel-tips', label: 'Travel Tips' },
    ],
  },
  { key: 'settings', label: 'Settings', icon: 'gear', to: '/admin/configuration' },
];

const matches = (pathname, item) => [item.to, ...(item.also || [])].some((path) => pathname === path || pathname.startsWith(`${path}/`));

export function AdminLayout() {
  const { state, logout } = usePortal();
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [drawer, setDrawer] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [menu, setMenu] = useState(null);
  const [expanded, setExpanded] = useState({});
  const [query, setQuery] = useState('');
  const user = state.users.find((item) => item.id === state.session.userId);

  useEffect(() => {
    const close = (event) => {
      if (!event.target.closest('[data-menu]')) setMenu(null);
    };
    document.addEventListener('mousedown', close);
    return () => document.removeEventListener('mousedown', close);
  }, []);

  const overdue = useMemo(() => state.tasks.filter((task) => isTaskOverdue(task)), [state.tasks]);
  const badges = {
    enquiries: state.enquiries.filter((item) => item.status === 'New').length,
    tasks: overdue.length,
  };

  const results = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (q.length < 2) return [];
    const has = (...parts) => parts.some((part) => String(part || '').toLowerCase().includes(q));
    const found = [];
    state.customers.forEach((item) => {
      if (has(item.familyName, item.primaryContact, item.mobile, item.email)) found.push({ id: item.id, type: 'Customer', title: item.familyName, sub: item.primaryContact, to: `/admin/customers/${item.id}` });
    });
    state.enquiries.forEach((item) => {
      if (has(item.number, item.id, item.submitted?.fullName, item.submitted?.destinations)) found.push({ id: item.id, type: 'Enquiry', title: enquiryNo(item), sub: `${item.submitted?.fullName || ''} · ${item.submitted?.destinations || ''}`, to: `/admin/enquiries/${item.id}` });
    });
    state.bookings.forEach((item) => {
      const customer = state.customers.find((c) => c.id === item.customerId);
      if (has(item.reference, item.destination, customer?.familyName)) found.push({ id: item.id, type: 'Booking', title: item.reference || 'Awaiting reference', sub: `${customer?.familyName || ''} · ${item.destination}`, to: `/admin/trips/${item.enquiryId}` });
    });
    return found.slice(0, 8);
  }, [query, state.customers, state.enquiries, state.bookings]);

  if (!user) return <Navigate to="/admin/login" replace />;

  const isExpanded = (entry) => {
    if (expanded[entry.key] !== undefined) return expanded[entry.key];
    return entry.children.some((child) => matches(pathname, child));
  };
  const closeDrawer = () => setDrawer(false);
  const initials = user.name.split(/\s+/).map((part) => part[0]).join('').slice(0, 2).toUpperCase();

  return (
    <div className={`admin-shell ${collapsed ? 'is-collapsed' : ''}`}>
      {drawer ? <button type="button" className="scrim" aria-label="Close menu" onClick={closeDrawer} /> : null}
      <aside className={`sidebar ${drawer ? 'is-open' : ''}`}>
        <Link to="/admin/dashboard" className="sidebar-brand" onClick={closeDrawer}>
          <img src={logo} alt="Roam To Revel" />
        </Link>
        <nav className="side-nav" aria-label="Main">
          {MENU.map((entry) => {
            const badge = entry.badge ? badges[entry.badge] : 0;
            if (!entry.children) {
              return (
                <Link key={entry.key} to={entry.to} className={`nav-link ${matches(pathname, entry) ? 'active' : ''}`} onClick={closeDrawer}>
                  <AdminIcon name={entry.icon} />
                  <span className="nav-text">{entry.label}</span>
                  {badge ? <span className="nav-badge">{badge}</span> : null}
                </Link>
              );
            }
            const open = isExpanded(entry);
            const childActive = entry.children.some((child) => matches(pathname, child));
            return (
              <div key={entry.key} className="nav-group">
                <button
                  type="button"
                  className={`nav-link nav-parent ${childActive && !open ? 'active-soft' : ''} ${childActive ? 'has-active' : ''}`}
                  aria-expanded={open}
                  onClick={() => setExpanded((current) => ({ ...current, [entry.key]: !open }))}
                >
                  <AdminIcon name={entry.icon} />
                  <span className="nav-text">{entry.label}</span>
                  {badge ? <span className="nav-badge">{badge}</span> : null}
                  <span className={`nav-chevron ${open ? 'is-open' : ''}`}><AdminIcon name="chevron" size={16} /></span>
                </button>
                {open ? (
                  <div className="nav-children">
                    {entry.children.map((child) => (
                      <Link key={child.to} to={child.to} className={`nav-link nav-child ${matches(pathname, child) ? 'active' : ''}`} onClick={closeDrawer}>
                        {child.label}
                      </Link>
                    ))}
                  </div>
                ) : null}
              </div>
            );
          })}
        </nav>
        <TravelArt className="sidebar-art" />
      </aside>

      <div className="admin-main">
        <header className="topbar">
          <button
            type="button"
            className="topbar-icon menu-btn"
            aria-label="Toggle menu"
            onClick={() => (window.matchMedia('(max-width: 1024px)').matches ? setDrawer(true) : setCollapsed((value) => !value))}
          >
            <AdminIcon name="menu" />
          </button>

          <div className="global-search" data-menu="search">
            <AdminIcon name="search" size={18} />
            <input
              type="search"
              value={query}
              placeholder="Search by customer, enquiry, booking, etc..."
              aria-label="Search"
              onFocus={() => setMenu('search')}
              onChange={(event) => {
                setQuery(event.target.value);
                setMenu('search');
              }}
            />
            {menu === 'search' && query.trim().length >= 2 ? (
              <div className="dropdown search-results">
                {results.length === 0 ? <p className="dropdown-empty">No matches for “{query.trim()}”.</p> : results.map((item) => (
                  <Link
                    key={`${item.type}-${item.id}`}
                    to={item.to}
                    className="search-item"
                    onClick={() => {
                      setMenu(null);
                      setQuery('');
                    }}
                  >
                    <span>
                      <strong>{item.title}</strong>
                      <small>{item.sub}</small>
                    </span>
                    <span className="pill pill-info">{item.type}</span>
                  </Link>
                ))}
              </div>
            ) : null}
          </div>

          <div className="topbar-right">
            <div className="topbar-pop" data-menu="bell">
              <button type="button" className="topbar-icon" aria-label="Notifications" onClick={() => setMenu(menu === 'bell' ? null : 'bell')}>
                <AdminIcon name="bell" />
                {overdue.length ? <span className="bell-dot" /> : null}
              </button>
              {menu === 'bell' ? (
                <div className="dropdown bell-menu">
                  <p className="dropdown-title">Notifications</p>
                  {overdue.length === 0 ? <p className="dropdown-empty">Nothing overdue. All caught up.</p> : overdue.slice(0, 5).map((task) => (
                    <Link key={task.id} to={`/admin/tasks/${task.id}`} className="search-item" onClick={() => setMenu(null)}>
                      <span>
                        <strong>{task.name}</strong>
                        <small>Overdue since {formatDate(task.dueDate)}</small>
                      </span>
                      <span className="pill pill-bad">Overdue</span>
                    </Link>
                  ))}
                  {overdue.length > 5 ? <Link to="/admin/tasks" className="dropdown-foot" onClick={() => setMenu(null)}>View all {overdue.length} overdue tasks</Link> : null}
                </div>
              ) : null}
            </div>

            <div className="topbar-pop" data-menu="profile">
              <button type="button" className="profile-btn" aria-expanded={menu === 'profile'} onClick={() => setMenu(menu === 'profile' ? null : 'profile')}>
                <span className="avatar">{initials}</span>
                <span className="profile-text">
                  <strong>{user.name}</strong>
                  <small>Admin</small>
                </span>
                <AdminIcon name="chevron" size={16} />
              </button>
              {menu === 'profile' ? (
                <div className="dropdown profile-menu">
                  <p className="profile-name">{user.name}</p>
                  <p className="muted">{user.email}</p>
                  <p className="muted">{user.mobile}</p>
                  <button
                    type="button"
                    className="btn btn-ghost profile-logout"
                    onClick={() => {
                      logout();
                      navigate('/admin/login');
                    }}
                  >
                    <AdminIcon name="logout" size={16} /> Log out
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </header>
        <div className="admin-content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
