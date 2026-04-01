// ============================================================================
// Admin Page — Tabbed panel: Config, Fraud Queue, Audit Logs, Webhooks
// ============================================================================

import { useState, useEffect } from 'react';
import api from '../api/client';
import { HiOutlineCog6Tooth, HiOutlineShieldExclamation, HiOutlineClipboardDocumentList, HiOutlineGlobeAlt, HiOutlineCheck, HiOutlineXMark } from 'react-icons/hi2';

export default function AdminPage() {
  const [activeTab, setActiveTab] = useState('config');
  const [configs, setConfigs] = useState([]);
  const [fraudQueue, setFraudQueue] = useState({ checks: [], pagination: {} });
  const [auditLogs, setAuditLogs] = useState({ logs: [], pagination: {} });
  const [webhooks, setWebhooks] = useState([]);
  const [dashStats, setDashStats] = useState({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    const fetchers = {
      config: () => api.get('/admin/config').then(r => setConfigs(r.data.configs)),
      fraud: () => api.get('/admin/fraud-queue').then(r => setFraudQueue(r.data)),
      audit: () => api.get('/admin/audit-logs').then(r => setAuditLogs(r.data)),
      webhooks: () => api.get('/admin/webhooks').then(r => setWebhooks(r.data.endpoints)),
    };

    Promise.all([
      api.get('/admin/dashboard').then(r => setDashStats(r.data)),
      fetchers[activeTab]?.(),
    ]).catch(console.error).finally(() => setLoading(false));
  }, [activeTab]);

  const handleConfigSave = async (key, value) => {
    try {
      await api.put('/admin/config', { configs: [{ key, value: parseInt(value) || value }] });
      const res = await api.get('/admin/config');
      setConfigs(res.data.configs);
    } catch (e) { console.error(e); }
  };

  const handleFraudAction = async (id, action) => {
    try {
      await api.post(`/admin/fraud-queue/${id}/${action}`, { notes: `${action} by admin` });
      const res = await api.get('/admin/fraud-queue');
      setFraudQueue(res.data);
    } catch (e) { console.error(e); }
  };

  const tabs = [
    { key: 'config', label: 'Reward Config', icon: HiOutlineCog6Tooth },
    { key: 'fraud', label: 'Fraud Queue', icon: HiOutlineShieldExclamation },
    { key: 'audit', label: 'Audit Logs', icon: HiOutlineClipboardDocumentList },
    { key: 'webhooks', label: 'Webhooks', icon: HiOutlineGlobeAlt },
  ];

  return (
    <div className="page-content">
      <h1 className="page-title">Admin Panel</h1>
      <p className="page-subtitle">Configure rewards, review fraud cases, and manage webhooks.</p>

      {/* Admin Stats */}
      <div className="stats-grid" style={{ marginBottom: 24 }}>
        {[
          { label: 'Total Users', value: dashStats.totalUsers || 0, icon: '👤' },
          { label: 'Total Referrals', value: dashStats.totalReferrals || 0, icon: '🔗' },
          { label: 'Rewards Credited', value: `₹${((dashStats.totalRewardsCredited || 0) / 100).toLocaleString('en-IN')}`, icon: '💰' },
          { label: 'Pending Review', value: dashStats.pendingFraudReview || 0, icon: '⚠️' },
        ].map(s => (
          <div key={s.label} className="stat-card">
            <div style={{ fontSize: 24, marginBottom: 8 }}>{s.icon}</div>
            <div className="stat-label">{s.label}</div>
            <div className="stat-value">{s.value}</div>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="tabs">
        {tabs.map(t => (
          <button key={t.key} className={`tab ${activeTab === t.key ? 'active' : ''}`} onClick={() => setActiveTab(t.key)}>
            <t.icon size={16} style={{ marginRight: 6, verticalAlign: 'middle' }} />
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      {loading ? (
        <div>{[1,2,3].map(i => <div key={i} className="skeleton" style={{ height: 60, marginBottom: 12 }} />)}</div>
      ) : (
        <>
          {/* ─── Reward Config Tab ──────────────────────────────────── */}
          {activeTab === 'config' && (
            <div className="glass-card">
              <h3 style={{ fontWeight: 700, marginBottom: 20 }}>Reward Configuration</h3>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16 }}>
                {configs.map(cfg => (
                  <div key={cfg.key} className="form-group" style={{ marginBottom: 0 }}>
                    <label className="form-label">{cfg.label}</label>
                    <div style={{ display: 'flex', gap: 8 }}>
                      <input className="form-input" defaultValue={typeof cfg.value === 'object' ? JSON.stringify(cfg.value) : cfg.value}
                        onBlur={e => handleConfigSave(cfg.key, e.target.value)} id={`config-${cfg.key}`} />
                      <span className="badge badge-purple" style={{ whiteSpace: 'nowrap', alignSelf: 'center' }}>{cfg.category}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ─── Fraud Queue Tab ────────────────────────────────────── */}
          {activeTab === 'fraud' && (
            <div className="glass-card">
              <h3 style={{ fontWeight: 700, marginBottom: 20, display: 'flex', alignItems: 'center', gap: 8 }}>
                <HiOutlineShieldExclamation size={20} color="var(--color-warning)" />
                Fraud Review Queue ({fraudQueue.pagination.total || 0})
              </h3>

              {fraudQueue.checks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🛡️</div>
                  <h3>Queue is clear!</h3>
                  <p style={{ fontSize: 'var(--font-size-sm)' }}>No referrals pending fraud review</p>
                </div>
              ) : (
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead>
                      <tr>
                        <th>Referrer</th>
                        <th>Referee</th>
                        <th>Fraud Score</th>
                        <th>Signals</th>
                        <th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {fraudQueue.checks.map(c => (
                        <tr key={c.id}>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{c.referral.referrer.name}</div>
                            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>{c.referral.referrer.email}</div>
                          </td>
                          <td>
                            <div style={{ fontWeight: 600, fontSize: 'var(--font-size-sm)' }}>{c.referral.referee.name}</div>
                            <div style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>{c.referral.referee.email}</div>
                          </td>
                          <td>
                            <span style={{
                              fontWeight: 800, fontSize: 'var(--font-size-lg)',
                              color: c.totalScore > 80 ? 'var(--color-danger)' : c.totalScore > 50 ? 'var(--color-warning)' : 'var(--color-success)',
                            }}>{c.totalScore}</span>
                            <span style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)' }}>/100</span>
                          </td>
                          <td>
                            {c.signals.map((s, i) => (
                              <div key={i} style={{ fontSize: 'var(--font-size-xs)', marginBottom: 2, display: 'flex', gap: 4 }}>
                                <span className="badge badge-warning" style={{ padding: '1px 6px', fontSize: '10px' }}>+{s.score}</span>
                                <span style={{ color: 'var(--text-secondary)' }}>{s.signalType.replace(/_/g, ' ')}</span>
                              </div>
                            ))}
                          </td>
                          <td>
                            <div style={{ display: 'flex', gap: 6 }}>
                              <button className="btn btn-success btn-sm" onClick={() => handleFraudAction(c.id, 'approve')}>
                                <HiOutlineCheck size={14} /> Approve
                              </button>
                              <button className="btn btn-danger btn-sm" onClick={() => handleFraudAction(c.id, 'reject')}>
                                <HiOutlineXMark size={14} /> Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* ─── Audit Logs Tab ─────────────────────────────────────── */}
          {activeTab === 'audit' && (
            <div className="glass-card">
              <h3 style={{ fontWeight: 700, marginBottom: 20 }}>Audit Logs</h3>
              <div className="data-table-wrapper">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>Date</th>
                      <th>Email</th>
                      <th>Phone</th>
                      <th>Code</th>
                      <th>Type</th>
                      <th>Amount</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {auditLogs.logs?.map(l => (
                      <tr key={l.id}>
                        <td style={{ fontSize: 'var(--font-size-xs)', whiteSpace: 'nowrap' }}>
                          {new Date(l.createdAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}
                        </td>
                        <td style={{ fontSize: 'var(--font-size-xs)' }}>{l.email}</td>
                        <td style={{ fontSize: 'var(--font-size-xs)' }}>{l.phone}</td>
                        <td><code style={{ fontSize: '11px', color: 'var(--accent-primary-light)' }}>{l.referralCode || '—'}</code></td>
                        <td>
                          <span className={`badge ${l.transactionType === 'CREDIT' ? 'badge-success' : 'badge-danger'}`}>
                            {l.transactionType}
                          </span>
                        </td>
                        <td className={l.transactionType === 'CREDIT' ? 'amount-credit' : 'amount-debit'}>
                          {l.transactionType === 'CREDIT' ? '+' : '-'}₹{(l.amount / 100).toFixed(2)}
                        </td>
                        <td style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-secondary)', maxWidth: 200, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {l.description}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ─── Webhooks Tab ───────────────────────────────────────── */}
          {activeTab === 'webhooks' && (
            <div className="glass-card">
              <h3 style={{ fontWeight: 700, marginBottom: 20 }}>Registered Webhooks</h3>
              {webhooks.length === 0 ? (
                <div className="empty-state">
                  <div className="empty-icon">🌐</div>
                  <h3>No webhooks registered</h3>
                  <p style={{ fontSize: 'var(--font-size-sm)' }}>Register webhook endpoints via the API</p>
                </div>
              ) : (
                <div className="data-table-wrapper">
                  <table className="data-table">
                    <thead><tr><th>URL</th><th>Events</th><th>Status</th><th>Deliveries</th></tr></thead>
                    <tbody>
                      {webhooks.map(w => (
                        <tr key={w.id}>
                          <td><code style={{ fontSize: 'var(--font-size-xs)' }}>{w.url}</code></td>
                          <td>{w.events.map(e => <span key={e} className="badge badge-purple" style={{ marginRight: 4, fontSize: '10px' }}>{e}</span>)}</td>
                          <td><span className={`badge ${w.isActive ? 'badge-success' : 'badge-danger'}`}>{w.isActive ? 'Active' : 'Inactive'}</span></td>
                          <td>{w._count?.deliveries || 0}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
