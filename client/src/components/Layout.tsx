import { NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../auth';
import { roleLabel } from '../api';

const iconProps = { width: 18, height: 18, viewBox: '0 0 24 24', fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

const icons = {
  dashboard: (
    <svg {...iconProps}>
      <rect x="3" y="3" width="7" height="9" rx="1.5" />
      <rect x="14" y="3" width="7" height="5" rx="1.5" />
      <rect x="14" y="12" width="7" height="9" rx="1.5" />
      <rect x="3" y="16" width="7" height="5" rx="1.5" />
    </svg>
  ),
  projects: (
    <svg {...iconProps}>
      <path d="M3 21h18" />
      <path d="M5 21V8l7-5 7 5v13" />
      <path d="M10 21v-6h4v6" />
    </svg>
  ),
  units: (
    <svg {...iconProps}>
      <rect x="3" y="3" width="8" height="8" rx="1.5" />
      <rect x="13" y="3" width="8" height="8" rx="1.5" />
      <rect x="3" y="13" width="8" height="8" rx="1.5" />
      <rect x="13" y="13" width="8" height="8" rx="1.5" />
    </svg>
  ),
  customers: (
    <svg {...iconProps}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" />
      <path d="M17 11.5a3 3 0 1 0 0-6" />
      <path d="M18.5 20c0-2.4-.9-4.1-2.5-5" />
    </svg>
  ),
  reservations: (
    <svg {...iconProps}>
      <rect x="3" y="5" width="18" height="16" rx="2" />
      <path d="M8 3v4M16 3v4M3 11h18" />
      <path d="M9 16l2 2 4-4" />
    </svg>
  ),
  contracts: (
    <svg {...iconProps}>
      <path d="M7 3h7l4 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" />
      <path d="M14 3v4h4" />
      <path d="M9 12h6M9 16h6" />
    </svg>
  ),
  users: (
    <svg {...iconProps}>
      <circle cx="9" cy="8" r="3.2" />
      <path d="M2.5 20c0-3.3 2.9-5.5 6.5-5.5s6.5 2.2 6.5 5.5" />
      <path d="M17.5 8.5v6M14.5 11.5h6" />
    </svg>
  ),
};

const navItems = [
  { to: '/dashboard', label: 'لوحة التحكم', icon: icons.dashboard },
  { to: '/projects', label: 'المشاريع', icon: icons.projects },
  { to: '/units', label: 'الوحدات', icon: icons.units },
  { to: '/customers', label: 'العملاء', icon: icons.customers },
  { to: '/reservations', label: 'الحجوزات', icon: icons.reservations },
  { to: '/contracts', label: 'العقود', icon: icons.contracts },
  { to: '/users', label: 'المستخدمون', icon: icons.users, adminOnly: true },
];

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="app">
      <aside className="sidebar">
        <div className="brand">
          <span className="brand-mark">ط</span>
          <div>
            <strong>طعمه للعقارات</strong>
            <span>إدارة التطوير العقاري</span>
          </div>
        </div>

        <nav className="nav">
          {navItems
            .filter((item) => !('adminOnly' in item) || isAdmin)
            .map((item) => (
            <NavLink
              key={item.to}
              to={item.to}
              className={({ isActive }) => (isActive ? 'nav-link nav-link-active' : 'nav-link')}
            >
              {item.icon}
              <span>{item.label}</span>
            </NavLink>
            ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-chip">
            <span className="avatar">{(user?.name ?? '؟').slice(0, 1)}</span>
            <div>
              <strong>{user?.name}</strong>
              <span>{roleLabel(user?.role ?? 'user')}</span>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-ghost btn-block"
            onClick={() => {
              logout();
              navigate('/login');
            }}
          >
            تسجيل الخروج
          </button>
        </div>
      </aside>

      <main className="main">
        <Outlet />
      </main>
    </div>
  );
}
