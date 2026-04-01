// ============================================================================
// Login Page — Beautiful glass card login with gradient background
// ============================================================================

import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useNavigate } from 'react-router-dom';
import { HiOutlineGift, HiOutlineEnvelope, HiOutlineLockClosed, HiOutlineEye, HiOutlineEyeSlash } from 'react-icons/hi2';

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('priya@example.com');
  const [password, setPassword] = useState('priya123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      await login(email, password);
      navigate('/dashboard');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{
      minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center',
      padding: 20,
    }}>
      {/* Decorative gradient orbs */}
      <div style={{
        position: 'fixed', top: '10%', left: '20%', width: 400, height: 400,
        background: 'radial-gradient(circle, rgba(124, 58, 237, 0.15) 0%, transparent 70%)',
        borderRadius: '50%', pointerEvents: 'none',
      }} />
      <div style={{
        position: 'fixed', bottom: '10%', right: '20%', width: 300, height: 300,
        background: 'radial-gradient(circle, rgba(6, 182, 212, 0.12) 0%, transparent 70%)',
        borderRadius: '50%', pointerEvents: 'none',
      }} />

      <div style={{
        width: '100%', maxWidth: 420, position: 'relative', zIndex: 1,
        animation: 'fadeInUp 0.6s ease-out',
      }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 36 }}>
          <div style={{
            width: 64, height: 64, borderRadius: 'var(--radius-lg)',
            background: 'var(--gradient-primary)', display: 'inline-flex',
            alignItems: 'center', justifyContent: 'center', fontSize: 28,
            boxShadow: '0 8px 32px rgba(124, 58, 237, 0.3)',
            marginBottom: 16,
          }}>
            <HiOutlineGift color="#fff" />
          </div>
          <h1 style={{ fontSize: 'var(--font-size-2xl)', fontWeight: 800, marginBottom: 4 }}>ReferralHub</h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 'var(--font-size-sm)' }}>Sign in to your referral dashboard</p>
        </div>

        {/* Login Card */}
        <div className="glass-card" style={{
          background: 'rgba(15, 20, 50, 0.5)', padding: 32,
          border: '1px solid var(--border-default)',
          boxShadow: 'var(--shadow-lg)',
        }}>
          <form onSubmit={handleSubmit}>
            {error && (
              <div style={{
                padding: '12px 16px', borderRadius: 'var(--radius-sm)',
                background: 'var(--color-danger-bg)', color: 'var(--color-danger)',
                fontSize: 'var(--font-size-sm)', marginBottom: 20,
                border: '1px solid rgba(244, 63, 94, 0.2)',
              }}>{error}</div>
            )}

            <div className="form-group">
              <label className="form-label">Email</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineEnvelope size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="form-input" type="email" value={email} onChange={e => setEmail(e.target.value)}
                  placeholder="Enter your email" style={{ paddingLeft: 42 }} required id="login-email" />
              </div>
            </div>

            <div className="form-group">
              <label className="form-label">Password</label>
              <div style={{ position: 'relative' }}>
                <HiOutlineLockClosed size={18} style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)' }} />
                <input className="form-input" type={showPassword ? 'text' : 'password'} value={password}
                  onChange={e => setPassword(e.target.value)} placeholder="Enter your password"
                  style={{ paddingLeft: 42, paddingRight: 42 }} required id="login-password" />
                <button type="button" onClick={() => setShowPassword(!showPassword)}
                  style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', color: 'var(--text-muted)', cursor: 'pointer' }}>
                  {showPassword ? <HiOutlineEyeSlash size={18} /> : <HiOutlineEye size={18} />}
                </button>
              </div>
            </div>

            <button type="submit" className="btn btn-primary btn-lg" disabled={loading}
              style={{ width: '100%', marginTop: 8 }} id="login-submit">
              {loading ? 'Signing in...' : 'Sign In'}
            </button>
          </form>

          {/* Quick login buttons */}
          <div style={{ marginTop: 24, borderTop: '1px solid var(--border-subtle)', paddingTop: 20 }}>
            <p style={{ fontSize: 'var(--font-size-xs)', color: 'var(--text-muted)', marginBottom: 12, textAlign: 'center' }}>Quick Login</p>
            <div style={{ display: 'flex', gap: 8 }}>
              {[
                { label: 'Priya (Referrer)', email: 'priya@example.com', pwd: 'priya123' },
                { label: 'Ananya (Referee)', email: 'ananya@example.com', pwd: 'ananya123' },
                { label: 'Admin', email: 'admin@referral.app', pwd: 'admin123' },
              ].map(q => (
                <button key={q.email} className="btn btn-secondary btn-sm"
                  style={{ flex: 1, fontSize: '11px' }}
                  onClick={() => { setEmail(q.email); setPassword(q.pwd); }} type="button">
                  {q.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
