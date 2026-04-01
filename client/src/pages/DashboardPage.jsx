// ============================================================================
// Dashboard Page — Referrer "Priya" view with stats, share, gamification
// ============================================================================

import { useState, useEffect } from 'react';
import { useAuth } from '../context/AuthContext';
import api from '../api/client';
import { HiOutlineUsers, HiOutlineCheckCircle, HiOutlineCurrencyRupee, HiOutlineChartBar, HiOutlineClipboard, HiOutlineShare, HiOutlineFire, HiOutlineTrophy, HiOutlineArrowTrendingUp } from 'react-icons/hi2';

export default function DashboardPage() {
  const { user } = useAuth();
  const [stats, setStats] = useState(null);
  const [gamification, setGamification] = useState(null);
  const [code, setCode] = useState('');
  const [copied, setCopied] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    Promise.all([
      api.get('/referrals/my-stats'),
      api.get('/referrals/my-code'),
    ]).then(([statsRes, codeRes]) => {
      setStats(statsRes.data.stats);
      setGamification(statsRes.data.gamification);
      setCode(codeRes.data.code);
    }).catch(console.error).finally(() => setLoading(false));
  }, []);

  const copyLink = () => {
    navigator.clipboard.writeText(`https://shop.example.com/ref/${code}`);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const tierConfig = { BRONZE: { color: '#b45309', bg: 'rgba(180,83,9,0.1)' }, SILVER: { color: '#94a3b8', bg: 'rgba(148,163,184,0.1)' }, GOLD: { color: '#f59e0b', bg: 'rgba(245,158,11,0.1)' } };
  const currentTier = tierConfig[gamification?.tier] || tierConfig.BRONZE;

  if (loading) return (
    <div className="page-content">
      <div className="stats-grid">{[1,2,3,4].map(i => <div key={i} className="skeleton" style={{ height: 120 }} />)}</div>
    </div>
  );

  return (
    <div className="page-content">
      <h1 className="page-title">Referral Dashboard</h1>
      <p className="page-subtitle">Hey {user?.name?.split(' ')[0]}! Here's how your referrals are performing. 🚀</p>

      {/* ─── Stat Cards ────────────────────────────────────────────── */}
      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-icon purple"><HiOutlineUsers /></div>
          <div className="stat-label">Total Referrals</div>
          <div className="stat-value">{stats?.totalReferrals || 0}</div>
          <div className="stat-change positive"><HiOutlineArrowTrendingUp size={14} /> {stats?.conversionRate || 0}% conversion</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon green"><HiOutlineCheckCircle /></div>
          <div className="stat-label">Successful</div>
          <div className="stat-value">{stats?.successfulReferrals || 0}</div>
          <div className="stat-change positive">{stats?.pendingReferrals || 0} pending</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon cyan"><HiOutlineCurrencyRupee /></div>
          <div className="stat-label">Total Earnings</div>
          <div className="stat-value">₹{((stats?.totalEarnings || 0) / 100).toLocaleString('en-IN')}</div>
        </div>

        <div className="stat-card">
          <div className="stat-icon amber"><HiOutlineChartBar /></div>
          <div className="stat-label">Link Clicks</div>
          <div className="stat-value">{stats?.clickCount || 0}</div>
        </div>
      </div>

      {/* ─── Share + Gamification Row ──────────────────────────────── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 20, marginBottom: 28 }}>
        {/* Share Card */}
        <div className="glass-card" style={{ background: 'linear-gradient(135deg, rgba(124,58,237,0.08), rgba(6,182,212,0.05))' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 20 }}>
            <HiOutlineShare size={20} color="var(--accent-primary-light)" />
            <h3 style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)' }}>Share Your Link</h3>
          </div>
          <div style={{
            display: 'flex', gap: 8, padding: '12px 16px',
            background: 'var(--bg-glass)', borderRadius: 'var(--radius-md)',
            border: '1px solid var(--border-default)', alignItems: 'center', marginBottom: 16,
          }}>
            <code style={{ flex: 1, fontSize: 'var(--font-size-sm)', color: 'var(--accent-primary-light)', fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              https://shop.example.com/ref/{code}
            </code>
            <button className="btn btn-primary btn-sm" onClick={copyLink} id="copy-referral-link">
              <HiOutlineClipboard size={16} /> {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>
          <div style={{ display: 'flex', gap: 8 }}>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }}>WhatsApp</button>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }}>Twitter</button>
            <button className="btn btn-secondary btn-sm" style={{ flex: 1 }}>Email</button>
          </div>
          <div style={{ marginTop: 12, fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>
            Your code: <strong style={{ color: 'var(--accent-primary-light)' }}>{code}</strong> · Share to earn ₹150 per referral!
          </div>
        </div>

        {/* Gamification Tier Card */}
        <div className="glass-card" style={{ position: 'relative', overflow: 'hidden' }}>
          {gamification?.hotStreak?.active && (
            <div style={{
              position: 'absolute', top: 12, right: 12,
              display: 'flex', alignItems: 'center', gap: 6,
              padding: '4px 12px', borderRadius: 'var(--radius-full)',
              background: 'rgba(245,158,11,0.15)', border: '1px solid rgba(245,158,11,0.3)',
              fontSize: 'var(--font-size-xs)', fontWeight: 700, color: '#f59e0b',
            }} className="hot-streak-active">
              <span className="flame-icon">🔥</span> Hot Streak!
            </div>
          )}

          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 16 }}>
            <HiOutlineTrophy size={20} color={currentTier.color} />
            <h3 style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)' }}>Your Tier</h3>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginBottom: 20 }}>
            <div className={`badge-tier ${gamification?.tier?.toLowerCase() || 'bronze'}`} style={{ fontSize: 'var(--font-size-base)', padding: '8px 20px' }}>
              {gamification?.tier || 'BRONZE'}
            </div>
            <div>
              <div style={{ fontSize: 'var(--font-size-sm)', fontWeight: 600 }}>
                {gamification?.multiplier || 1}x Multiplier
              </div>
              <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>
                {gamification?.totalReferrals || 0} referrals
              </div>
            </div>
          </div>

          {gamification?.nextTier && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 8, fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
                <span>{gamification.tier}</span>
                <span>{gamification.referralsToNext} more to {gamification.nextTier}</span>
              </div>
              <div className="progress-bar">
                <div className="progress-fill" style={{ width: `${gamification.progress}%` }} />
              </div>
            </>
          )}

          {/* Milestones */}
          <div style={{ marginTop: 20, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
            {gamification?.milestones?.map(m => (
              <div key={m.referralCount} style={{
                padding: '4px 10px', borderRadius: 'var(--radius-full)',
                background: m.achieved ? 'var(--color-success-bg)' : 'var(--bg-glass)',
                border: `1px solid ${m.achieved ? 'rgba(16,185,129,0.2)' : 'var(--border-subtle)'}`,
                fontSize: 'var(--font-size-xs)', fontWeight: 600,
                color: m.achieved ? 'var(--color-success)' : 'var(--text-muted)',
                display: 'flex', alignItems: 'center', gap: 4,
              }}>
                {m.achieved ? '✓' : '○'} {m.label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ─── Recent Referrals Timeline ─────────────────────────────── */}
      <div className="glass-card">
        <h3 style={{ fontWeight: 700, fontSize: 'var(--font-size-lg)', marginBottom: 20, display: 'flex', alignItems: 'center', gap: 10 }}>
          <HiOutlineUsers size={20} color="var(--accent-primary-light)" />
          Recent Referrals
        </h3>

        {stats?.recentReferrals?.length === 0 ? (
          <div className="empty-state">
            <div className="empty-icon">👥</div>
            <h3>No referrals yet</h3>
            <p style={{ fontSize: 'var(--font-size-sm)' }}>Share your link to start earning rewards!</p>
          </div>
        ) : (
          <div className="data-table-wrapper">
            <table className="data-table">
              <thead>
                <tr>
                  <th>Friend</th>
                  <th>Status</th>
                  <th>Fraud Check</th>
                  <th>Rewards</th>
                  <th>Date</th>
                </tr>
              </thead>
              <tbody>
                {stats?.recentReferrals?.map(r => (
                  <tr key={r.id}>
                    <td>
                      <div style={{ fontWeight: 600 }}>{r.refereeName}</div>
                      <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>{r.refereeEmail}</div>
                    </td>
                    <td>
                      <span className={`badge ${
                        r.status === 'COMPLETED' ? 'badge-success' :
                        r.status === 'ORDERED' || r.status === 'DELIVERED' ? 'badge-info' :
                        r.status === 'SIGNED_UP' ? 'badge-warning' : 'badge-purple'
                      }`}>
                        {r.status}
                      </span>
                    </td>
                    <td>
                      <span className={`badge ${r.fraudDecision === 'APPROVED' ? 'badge-success' : r.fraudDecision === 'HELD' ? 'badge-warning' : 'badge-danger'}`}>
                        {r.fraudDecision}
                      </span>
                    </td>
                    <td>
                      {r.rewards.length > 0 ? r.rewards.map((rw, i) => (
                        <div key={i} style={{ fontSize: 'var(--font-size-xs)', marginBottom: 2 }}>
                          <span className="amount-credit">+₹{(rw.amount / 100).toFixed(0)}</span>
                          <span style={{ color: 'var(--text-muted)', marginLeft: 4 }}>({rw.status})</span>
                        </div>
                      )) : <span style={{ color: 'var(--text-muted)', fontSize: 'var(--font-size-xs)' }}>—</span>}
                    </td>
                    <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)' }}>
                      {new Date(r.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
