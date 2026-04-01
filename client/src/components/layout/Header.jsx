// ============================================================================
// Header — Top bar with wallet balance and user info
// ============================================================================

import { useAuth } from '../../context/AuthContext';
import { HiOutlineCurrencyRupee, HiOutlineBell } from 'react-icons/hi2';
import { useEffect, useState } from 'react';
import api from '../../api/client';

export default function Header() {
  const { user } = useAuth();
  const [balance, setBalance] = useState(0);

  useEffect(() => {
    api.get('/wallet/balance').then(res => setBalance(res.data.balance)).catch(() => {});
  }, []);

  return (
    <header style={{
      position: 'fixed', top: 0, left: 'var(--sidebar-width)', right: 0,
      height: 'var(--header-height)',
      background: 'rgba(6, 9, 26, 0.8)', backdropFilter: 'blur(16px)',
      borderBottom: '1px solid var(--border-subtle)',
      display: 'flex', alignItems: 'center', justifyContent: 'space-between',
      padding: '0 32px', zIndex: 50,
    }}>
      <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-muted)' }}>
        Welcome back, <span style={{ color: 'var(--text-primary)', fontWeight: 600 }}>{user?.name}</span>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
        {/* Wallet Quick View */}
        <div style={{
          display: 'flex', alignItems: 'center', gap: 10,
          padding: '8px 18px', borderRadius: 'var(--radius-full)',
          background: 'rgba(16, 185, 129, 0.08)',
          border: '1px solid rgba(16, 185, 129, 0.15)',
        }}>
          <HiOutlineCurrencyRupee size={18} color="var(--color-success)" />
          <span style={{ fontWeight: 700, color: 'var(--color-success)', fontSize: 'var(--font-size-sm)' }}>
            ₹{(balance / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </span>
        </div>

        {/* Notifications */}
        <button style={{
          background: 'var(--bg-glass)', border: '1px solid var(--border-subtle)',
          borderRadius: 'var(--radius-full)', width: 38, height: 38,
          display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer',
          color: 'var(--text-secondary)', transition: 'all var(--transition-fast)',
        }}>
          <HiOutlineBell size={18} />
        </button>
      </div>
    </header>
  );
}
