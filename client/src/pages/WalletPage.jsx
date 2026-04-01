// ============================================================================
// Wallet Page — Balance card, filter controls, ledger table with status
// ============================================================================

import { useState, useEffect } from 'react';
import api from '../api/client';
import { HiOutlineCurrencyRupee, HiOutlineFunnel, HiOutlineArrowPath, HiOutlineBanknotes, HiOutlineArrowUpCircle, HiOutlineArrowDownCircle } from 'react-icons/hi2';

export default function WalletPage() {
  const [balance, setBalance] = useState(0);
  const [statement, setStatement] = useState({ entries: [], pagination: {} });
  const [filter, setFilter] = useState('all');
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [rewards, setRewards] = useState([]);

  const fetchData = () => {
    setLoading(true);
    const typeParam = filter !== 'all' ? `&type=${filter}` : '';
    Promise.all([
      api.get('/wallet/balance'),
      api.get(`/wallet/statement?page=${page}&limit=15${typeParam}`),
      api.get('/wallet/rewards'),
    ]).then(([balRes, stmtRes, rewRes]) => {
      setBalance(balRes.data.balance);
      setStatement(stmtRes.data);
      setRewards(rewRes.data.rewards || []);
    }).catch(console.error).finally(() => setLoading(false));
  };

  useEffect(() => { fetchData(); }, [page, filter]);

  const statusBadge = (status) => {
    const map = { PENDING: 'badge-warning', CONFIRMED: 'badge-info', CREDITED: 'badge-success', HELD: 'badge-warning', REJECTED: 'badge-danger' };
    return <span className={`badge ${map[status] || 'badge-purple'}`}>{status}</span>;
  };

  return (
    <div className="page-content">
      <h1 className="page-title">Wallet & Statement</h1>
      <p className="page-subtitle">Track all your credits, debits, and reward statuses.</p>

      {/* ─── Balance Card ──────────────────────────────────────────── */}
      <div style={{
        background: 'linear-gradient(135deg, rgba(124,58,237,0.12) 0%, rgba(6,182,212,0.08) 100%)',
        border: '1px solid rgba(124,58,237,0.15)',
        borderRadius: 'var(--radius-xl)', padding: '32px 36px',
        marginBottom: 28, display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        boxShadow: 'var(--shadow-glow-purple)',
      }}>
        <div>
          <div style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)', fontWeight: 500, marginBottom: 4 }}>Available Balance</div>
          <div style={{ fontSize: '2.5rem', fontWeight: 900, letterSpacing: '-0.03em', display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineCurrencyRupee size={32} color="var(--color-success)" />
            <span>₹{(balance / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
          </div>
          <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)', marginTop: 4 }}>
            {statement.pagination.total || 0} transactions total
          </div>
        </div>
        <div style={{ display: 'flex', gap: 12 }}>
          <button className="btn btn-primary" id="redeem-wallet">
            <HiOutlineBanknotes size={18} /> Redeem
          </button>
          <button className="btn btn-secondary" onClick={fetchData}>
            <HiOutlineArrowPath size={18} />
          </button>
        </div>
      </div>

      {/* ─── Rewards Status Cards ──────────────────────────────────── */}
      {rewards.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <h3 style={{ fontWeight: 700, marginBottom: 16, display: 'flex', alignItems: 'center', gap: 8, fontSize: 'var(--font-size-lg)' }}>
            Reward Tracking
          </h3>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 12 }}>
            {rewards.slice(0, 6).map(r => (
              <div key={r.referralId} className="glass-card" style={{ padding: 18 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'start', marginBottom: 10 }}>
                  <div>
                    <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{r.refereeName}</div>
                    <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>{r.refereeEmail}</div>
                  </div>
                  {statusBadge(r.status)}
                </div>
                {r.rewards.map((rw, i) => (
                  <div key={i} style={{
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center',
                    padding: '6px 0', borderTop: i > 0 ? '1px solid var(--border-subtle)' : 'none',
                    fontSize: 'var(--font-size-xs)',
                  }}>
                    <span style={{ color: 'var(--text-secondary)' }}>{rw.type.replace(/_/g, ' ')}</span>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                      <span className="amount-credit">+₹{(rw.amount / 100).toFixed(0)}</span>
                      {statusBadge(rw.status)}
                    </div>
                  </div>
                ))}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ─── Ledger Statement ──────────────────────────────────────── */}
      <div className="glass-card">
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 20 }}>
          <h3 style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <HiOutlineFunnel size={18} color="var(--accent-primary-light)" /> Transaction History
          </h3>
          <div className="tabs" style={{ marginBottom: 0 }}>
            {['all', 'CREDIT', 'DEBIT'].map(f => (
              <button key={f} className={`tab ${filter === f ? 'active' : ''}`}
                onClick={() => { setFilter(f); setPage(1); }}>
                {f === 'all' ? 'All' : f === 'CREDIT' ? '↑ Credits' : '↓ Debits'}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div>{[1,2,3,4,5].map(i => <div key={i} className="skeleton" style={{ height: 48, marginBottom: 8 }} />)}</div>
        ) : statement.entries.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">📊</div>
            <h3>No transactions yet</h3>
            <p style={{ fontSize: 'var(--font-size-sm)' }}>Your wallet transactions will appear here</p>
          </div>
        ) : (
          <>
            <div className="data-table-wrapper">
              <table className="data-table">
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Description</th>
                    <th>Type</th>
                    <th style={{ textAlign: 'right' }}>Amount</th>
                    <th style={{ textAlign: 'right' }}>Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {statement.entries.map(entry => (
                    <tr key={entry.id}>
                      <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
                        {new Date(entry.date).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        <br />
                        <span style={{ color: 'var(--text-muted)' }}>
                          {new Date(entry.date).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>
                      <td>
                        <div style={{ fontWeight: 500, fontSize: 'var(--font-size-sm)' }}>{entry.description}</div>
                        <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>
                          {entry.referenceType?.replace(/_/g, ' ')}
                        </div>
                      </td>
                      <td>
                        <span style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                          {entry.type === 'CREDIT' ? (
                            <HiOutlineArrowUpCircle size={16} color="var(--color-success)" />
                          ) : (
                            <HiOutlineArrowDownCircle size={16} color="var(--color-danger)" />
                          )}
                          <span className={`badge ${entry.type === 'CREDIT' ? 'badge-success' : 'badge-danger'}`}>
                            {entry.type}
                          </span>
                        </span>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <span className={entry.type === 'CREDIT' ? 'amount-credit' : 'amount-debit'}>
                          {entry.type === 'CREDIT' ? '+' : '-'}₹{(entry.amount / 100).toFixed(2)}
                        </span>
                      </td>
                      <td style={{ textAlign: 'right', fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>
                        ₹{(entry.runningBalance / 100).toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {statement.pagination.totalPages > 1 && (
              <div className="pagination">
                <button disabled={page === 1} onClick={() => setPage(p => p - 1)}>← Prev</button>
                <span style={{ fontSize: 'var(--font-size-sm)', color: 'var(--text-secondary)' }}>
                  Page {page} of {statement.pagination.totalPages}
                </span>
                <button disabled={page >= statement.pagination.totalPages} onClick={() => setPage(p => p + 1)}>Next →</button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
