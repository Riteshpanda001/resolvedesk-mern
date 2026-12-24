import { useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Menu,
  Plus,
  Users,
  X,
} from 'lucide-react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../hooks/useAuth';
import { roleLabels, roles } from '../constants/roles';
import { initials } from '../utils/format';

function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user, logout } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();
  const links = [
    { to: '/', label: 'Overview', icon: LayoutDashboard, end: true },
    { to: '/tickets', label: user.role === roles.EMPLOYEE ? 'My tickets' : user.role === roles.ENGINEER ? 'Assigned tickets' : 'All tickets', icon: LifeBuoy },
    ...(user.role === roles.ADMIN ? [{ to: '/users', label: 'User management', icon: Users }] : []),
  ];
  const currentLabel = location.pathname === '/'
    ? 'Overview'
    : location.pathname.startsWith('/users')
      ? 'User management'
      : location.pathname.endsWith('/new')
        ? 'Create ticket'
        : /^\/tickets\/[^/]+$/.test(location.pathname)
          ? 'Ticket details'
          : links.find((link) => link.to === '/tickets')?.label || 'Tickets';
  const displayName = user.name || user.email;
  const isMobile = () => window.matchMedia?.('(max-width: 760px)').matches ?? false;

  function signOut() {
    logout();
    navigate('/login', { replace: true });
  }

  return (
    <div className="app-shell">
      {mobileOpen && <button className="mobile-overlay" aria-label="Close navigation" onClick={() => setMobileOpen(false)} />}
      <aside className={`sidebar ${collapsed ? 'is-collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <NavLink to="/" className="sidebar-brand" onClick={() => setMobileOpen(false)}>
          <span className="brand-mark"><LifeBuoy size={19} /></span>
          <span className="brand-copy">ResolveDesk</span>
        </NavLink>
        <nav className="sidebar-nav" aria-label="Main navigation">
          <p className="nav-caption">Workspace</p>
          {links.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              title={collapsed ? label : undefined}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <Icon size={17} aria-hidden="true" />
              <span className="nav-copy">{label}</span>
            </NavLink>
          ))}
          {[roles.EMPLOYEE, roles.ADMIN].includes(user.role) && (
            <NavLink
              to="/tickets/new"
              title={collapsed ? 'New ticket' : undefined}
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
              onClick={() => setMobileOpen(false)}
            >
              <Plus size={17} aria-hidden="true" />
              <span className="nav-copy">New ticket</span>
            </NavLink>
          )}
        </nav>
        <div className="sidebar-footer">
          <span className="sidebar-footer-copy">Secure support workspace</span>
          <button className="nav-link" type="button" onClick={signOut} title={collapsed ? 'Sign out' : undefined}>
            <LogOut size={16} aria-hidden="true" />
            <span className="nav-copy">Sign out</span>
          </button>
          <span className="sidebar-footer-copy">ResolveDesk · Helpdesk</span>
        </div>
      </aside>
      <div className={`main-shell ${collapsed ? 'is-collapsed' : ''}`}>
        <header className="topbar">
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <button
              className="icon-btn"
              aria-label="Open navigation"
              onClick={() => {
                if (isMobile()) setMobileOpen(true);
                else setCollapsed((value) => !value);
              }}
            >
              {mobileOpen ? <X size={18} /> : isMobile() ? <Menu size={18} /> : collapsed ? <ChevronRight size={17} /> : <ChevronLeft size={17} />}
            </button>
            <div className="breadcrumbs">Workspace <span aria-hidden="true">/</span> <strong>{currentLabel}</strong></div>
          </div>
          <div className="topbar-actions">
            {user.role !== roles.ADMIN && (
              <div className="topbar-user-copy">
                <div className="user-chip-name">{user.department}</div>
              </div>
            )}
            <div className="user-chip">
              <div className="avatar" aria-hidden="true">{initials(displayName)}</div>
              <div className="topbar-user-copy">
                <div className="user-chip-name">{displayName}</div>
                <div className="user-chip-role">{roleLabels[user.role] || 'ResolveDesk user'}</div>
              </div>
            </div>
            <button className="icon-btn mobile-only" type="button" aria-label="Sign out" onClick={signOut}>
              <LogOut size={17} />
            </button>
          </div>
        </header>
        <main className="page-content">
          <Outlet />
        </main>
      </div>
    </div>
  );
}

export { AppLayout };
