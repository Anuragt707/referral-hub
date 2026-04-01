// ============================================================================
// Sidebar — Navigation with active state indicators
// ============================================================================

import { NavLink } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { HiOutlineHome, HiOutlineCurrencyRupee, HiOutlineCog6Tooth, HiOutlineArrowRightOnRectangle, HiOutlineGift } from 'react-icons/hi2';

const navItems = [
  { path: '/dashboard', label: 'Dashboard', icon: HiOutlineHome },
  { path: '/wallet', label: 'Wallet', icon: HiOutlineCurrencyRupee },
];

const adminItems = [
  { path: '/admin', label: 'Admin Panel', icon: HiOutlineCog6Tooth },
];

function SidebarLink({ item }) {
  return (
    <NavLink to={item.path}>
      {({ isActive }) => (
        <div style={{
          display: 'flex', alignItems: 'center', gap: 12,
          padding: '10px 12px', borderRadius: 'var(--radius-sm)',
          color: isActive ? '#fff' : 'var(--text-secondary)',
          background: isActive ? 'rgba(124, 58, 237, 0.15)' : 'transparent',
          fontWeight: isActive ? 600 : 500, fontSize: 'var(--font-size-sm)',
          textDecoration: 'none', marginBottom: 4,
          transition: 'all 150ms ease',
          borderLeft: isActive ? '3px solid var(--accent-primary)' : '3px solid transparent',
        }}>
          <item.icon size={20} style={{ opacity: isActive ? 1 : 0.6 }} />
          {item.label}
        </div>
      )}
    </NavLink>
  );
}

export default function Sidebar() {
  const { user, logout } = useAuth();

  return (
    <aside style={{
      position: 'fixed', top: 0, left: 0, bottom: 0,
      width: 'var(--sidebar-width)', background: 'var(--bg-secondary)',
      borderRight: '1px solid var(--border-subtle)',
      display: 'flex', flexDirection: 'column', zIndex: 100,
    }}>
      {/* Logo */}
      <div style={{
        padding: '24px 20px', borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', gap: '12px',
      }}>
        <div style={{
          width: 40, height: 40, borderRadius: 'var(--radius-md)',
          background: 'var(--gradient-primary)', display: 'flex',
          alignItems: 'center', justifyContent: 'center', fontSize: 20,
        }}>
          <HiOutlineGift color="#fff" />
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 'var(--font-size-base)', lineHeight: 1.2 }}>ReferralHub</div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>Referral Program</div>
        </div>
      </div>

      {/* User Section */}
      <div style={{
        padding: '16px 20px', borderBottom: '1px solid var(--border-subtle)',
        display: 'flex', alignItems: 'center', gap: '12px',
      }}>
        <div style={{
          width: 36, height: 36, borderRadius: 'var(--radius-full)',
          background: 'var(--gradient-primary)', display: 'flex',
          alignItems: 'center', justifyContent: 'center',
          fontSize: 'var(--font-size-sm)', fontWeight: 700, color: '#fff',
        }}>
          {user?.name?.charAt(0) || 'U'}
        </div>
        <div style={{ flex: 1, minWidth: 0 }}>
          <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
            {user?.name || 'User'}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <span className={`badge-tier ${user?.tier?.toLowerCase() || 'bronze'}`}
              style={{ padding: '2px 8px', fontSize: '10px', borderRadius: 'var(--radius-full)' }}>
              {user?.tier || 'BRONZE'}
            </span>
          </div>
        </div>
      </div>

      {/* Navigation */}
      <nav style={{ flex: 1, padding: '16px 12px', overflow: 'auto' }}>
        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)', fontWeight: 600, padding: '0 8px', marginBottom: 8, textTransform: 'uppercase', letterSpacing: '0.1em' }}>
          Main
        </div>
        {navItems.map(item => (
          <SidebarLink key={item.path} item={item} />
        ))}

        {user?.role === 'ADMIN' && (
          <>
            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)', fontWeight: 600, padding: '16px 8px 8px', textTransform: 'uppercase', letterSpacing: '0.1em' }}>
              Admin
            </div>
            {adminItems.map(item => (
              <SidebarLink key={item.path} item={item} />
            ))}
          </>
        )}
      </nav>

      {/* Logout */}
      <div style={{ padding: '16px 12px', borderTop: '1px solid var(--border-subtle)' }}>
        <button onClick={logout} className="btn btn-secondary" style={{ width: '100%', justifyContent: 'flex-start' }}>
          <HiOutlineArrowRightOnRectangle size={18} /> Sign Out
        </button>
      </div>
    </aside>
  );
}
