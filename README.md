# 🎁 ReferralHub — Plug & Play Referral Program

A complete, production-ready, API and webhook-driven referral program application for e-commerce platforms. Built with **Node.js/Express**, **PostgreSQL/Prisma**, and **React/Vite**.

![Dashboard Screenshot](docs/dashboard.png)

## ✨ Features

### Core
- **Wallet-Exclusive Rewards** — Double-entry ledger with `Serializable` isolation for financial integrity
- **Gamification Engine** — Bronze → Silver → Gold tiers, milestone bonuses, Hot Streak detection
- **5-Layer Fraud Engine** — Device fingerprint, phone/email dedup, payment validation, address matching, order validation
- **Webhook Dispatcher** — HMAC-SHA256 signed payloads with exponential backoff retries
- **Immutable Audit Trail** — Append-only logs capturing every financial transaction

### Frontend
- **Referrer Dashboard** — Stats, share link, tier progress, recent referrals
- **Wallet & Statement** — Balance card, reward tracking, filterable ledger
- **Admin Panel** — Config, fraud queue, audit logs, webhook management
- **Premium UI** — Dark mode, glassmorphism, micro-animations

## 🚀 Quick Start

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### Setup

```bash
# 1. Clone & install
git clone https://github.com/<your-username>/referral-hub.git
cd referral-hub

# 2. Backend
cd server
npm install
cp .env.example .env  # Edit with your DB credentials
npx prisma db push
node seed.js

# 3. Frontend
cd ../client
npm install

# 4. Run both
cd ../server && npm run dev &
cd ../client && npm run dev
```

### Demo Credentials

| Role | Email | Password |
|------|-------|----------|
| 🔑 Admin | admin@referral.app | admin123 |
| 👩 Referrer (Priya) | priya@example.com | priya123 |
| 👩 Referee (Ananya) | ananya@example.com | ananya123 |

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────┐
│                  React Frontend                  │
│  Login │ Dashboard │ Wallet │ Admin Panel        │
└──────────────────────┬──────────────────────────┘
                       │ REST API (JWT Auth)
┌──────────────────────┴──────────────────────────┐
│               Express.js Backend                 │
│                                                  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │ Referral │  │  Wallet  │  │   Gamification│  │
│  │ Service  │  │  Service │  │   Engine      │  │
│  └──────────┘  └──────────┘  └───────────────┘  │
│  ┌──────────┐  ┌──────────┐  ┌───────────────┐  │
│  │  Fraud   │  │ Webhook  │  │   Audit Log   │  │
│  │  Engine  │  │ Dispatch │  │   Service     │  │
│  └──────────┘  └──────────┘  └───────────────┘  │
└──────────────────────┬──────────────────────────┘
                       │ Prisma ORM
┌──────────────────────┴──────────────────────────┐
│              PostgreSQL Database                 │
│  16+ tables: users, wallets, ledger, referrals,  │
│  fraud_checks, audit_logs, webhooks, etc.        │
└──────────────────────────────────────────────────┘
```

## 📡 API Endpoints

### Auth
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/auth/register` | Register with optional referral code |
| POST | `/api/auth/login` | JWT login |
| GET | `/api/auth/profile` | Get profile + wallet |

### Referrals
| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/api/referrals/track-click` | Log referral link click |
| GET | `/api/referrals/:code/validate` | Validate referral code |
| GET | `/api/referrals/my-code` | Get user's referral code |
| GET | `/api/referrals/my-stats` | Dashboard stats + gamification |

### Wallet
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/wallet/balance` | Current balance |
| GET | `/api/wallet/statement` | Paginated ledger |
| GET | `/api/wallet/rewards` | Reward status tracking |
| POST | `/api/wallet/redeem` | Redeem wallet balance |

### Admin
| Method | Endpoint | Description |
|--------|----------|-------------|
| GET/PUT | `/api/admin/config` | Dynamic reward config |
| GET | `/api/admin/fraud-queue` | Held referrals for review |
| POST | `/api/admin/fraud-queue/:id/approve` | Approve referral |
| POST | `/api/admin/fraud-queue/:id/reject` | Reject referral |
| GET | `/api/admin/audit-logs` | Browse audit trail |
| POST | `/api/admin/orders` | Create order |

## 🔒 Security

- **JWT** authentication with configurable expiry
- **HMAC-SHA256** webhook signatures
- **bcrypt** password hashing
- **Serializable** transaction isolation for wallet ops
- **Idempotency keys** to prevent double-processing
- **Joi** request validation on all endpoints

## 📄 License

MIT
