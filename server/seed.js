// ============================================================================
// Database Seed Script — Creates demo data for Priya (referrer) & Ananya (referee)
// ============================================================================

require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('./src/config/database');
const WalletService = require('./src/services/wallet.service');
const { REWARDS, MILESTONES, HOT_STREAK } = require('./src/config/constants');

async function seed() {
  console.log('🌱 Seeding database...\n');

  // Ensure system accounts
  await WalletService.ensureSystemAccounts();

  // Create admin user
  const adminHash = await bcrypt.hash('admin123', 12);
  const admin = await prisma.user.upsert({
    where: { email: 'admin@referral.app' },
    update: {},
    create: { email: 'admin@referral.app', phone: '9999999999', passwordHash: adminHash, name: 'Admin', role: 'ADMIN' },
  });
  console.log('👤 Admin created:', admin.email);

  // Create Priya (referrer — fashion evangelist)
  const priyaHash = await bcrypt.hash('priya123', 12);
  const priya = await prisma.user.upsert({
    where: { email: 'priya@example.com' },
    update: {},
    create: { email: 'priya@example.com', phone: '9876543210', passwordHash: priyaHash, name: 'Priya Sharma', tier: 'SILVER', totalReferrals: 7 },
  });

  // Create wallet for priya
  try { await WalletService.createWalletForUser(priya.id); } catch (e) {}
  const priyaCode = await prisma.referralCode.upsert({
    where: { userId: priya.id }, update: {},
    create: { code: 'PRIYA123', userId: priya.id },
  });

  // Credit Priya's wallet with past referral earnings
  try {
    await WalletService.creditWallet(priya.id, 150000, 'referrer_bonus', 'seed_1', 'Referral bonus: ₹1500 (past earnings)', { email: priya.email, phone: priya.phone, referralCode: 'PRIYA123' });
    await WalletService.creditWallet(priya.id, 20000, 'milestone', 'seed_2', '5th Referral Milestone Bonus: ₹200', { email: priya.email, phone: priya.phone, referralCode: 'PRIYA123' });
    await WalletService.creditWallet(priya.id, 30000, 'hot_streak', 'seed_3', 'Hot Streak Bonus: ₹300', { email: priya.email, phone: priya.phone, referralCode: 'PRIYA123' });
  } catch (e) {}

  console.log('👤 Priya created:', priya.email, '| Code:', priyaCode.code);

  // Create Ananya (referee — first-time buyer)
  const ananyaHash = await bcrypt.hash('ananya123', 12);
  const ananya = await prisma.user.upsert({
    where: { email: 'ananya@example.com' },
    update: {},
    create: { email: 'ananya@example.com', phone: '9876543211', passwordHash: ananyaHash, name: 'Ananya Patel' },
  });
  try { await WalletService.createWalletForUser(ananya.id); } catch (e) {}
  await prisma.referralCode.upsert({
    where: { userId: ananya.id }, update: {},
    create: { code: 'ANANYA22', userId: ananya.id },
  });

  // Create referral link Priya → Ananya
  try {
    await prisma.referral.create({
      data: { referralCodeId: priyaCode.id, referrerId: priya.id, refereeId: ananya.id, status: 'COMPLETED', fraudDecision: 'APPROVED' },
    });
  } catch (e) {}

  // Credit Ananya's welcome bonus
  try {
    await WalletService.creditWallet(ananya.id, 10000, 'referee_bonus', 'seed_ananya_1', 'Welcome bonus: ₹100 for joining via PRIYA123', { email: ananya.email, phone: ananya.phone, referralCode: 'PRIYA123' });
  } catch (e) {}

  console.log('👤 Ananya created:', ananya.email);

  // Create a few more demo referrals for Priya
  const demoUsers = [
    { name: 'Ritu Verma', email: 'ritu@example.com', phone: '9876543212', status: 'ORDERED' },
    { name: 'Sneha Kapoor', email: 'sneha@example.com', phone: '9876543213', status: 'SIGNED_UP' },
    { name: 'Meera Joshi', email: 'meera@example.com', phone: '9876543214', status: 'DELIVERED' },
  ];

  for (const u of demoUsers) {
    const hash = await bcrypt.hash('demo123', 12);
    const user = await prisma.user.upsert({
      where: { email: u.email }, update: {},
      create: { email: u.email, phone: u.phone, passwordHash: hash, name: u.name },
    });
    try { await WalletService.createWalletForUser(user.id); } catch (e) {}
    try {
      await prisma.referralCode.upsert({
        where: { userId: user.id }, update: {},
        create: { code: u.name.substring(0, 4).toUpperCase() + '0' + Math.random().toString(36).substring(2, 5).toUpperCase(), userId: user.id },
      });
      await prisma.referral.create({
        data: { referralCodeId: priyaCode.id, referrerId: priya.id, refereeId: user.id, status: u.status, fraudDecision: 'APPROVED' },
      });
    } catch (e) {}
    console.log(`  ↳ ${u.name} (${u.status})`);
  }

  // Seed admin config
  const configs = [
    { key: 'base_referrer_reward', value: REWARDS.BASE_REFERRER_REWARD, label: 'Base Referrer Reward (paise)', category: 'rewards' },
    { key: 'base_referee_reward', value: REWARDS.BASE_REFEREE_REWARD, label: 'Base Referee Reward (paise)', category: 'rewards' },
    { key: 'purchase_reward_percent', value: REWARDS.PURCHASE_REWARD_PERCENT, label: 'Purchase Reward %', category: 'rewards' },
    { key: 'hot_streak_bonus', value: HOT_STREAK.BONUS, label: 'Hot Streak Bonus (paise)', category: 'gamification' },
    { key: 'hot_streak_required', value: HOT_STREAK.REQUIRED_REFERRALS, label: 'Hot Streak Required Referrals', category: 'gamification' },
    { key: 'hot_streak_window_days', value: HOT_STREAK.WINDOW_DAYS, label: 'Hot Streak Window (days)', category: 'gamification' },
    { key: 'milestone_5', value: MILESTONES[0].bonus, label: '5th Referral Milestone (paise)', category: 'gamification' },
    { key: 'milestone_10', value: MILESTONES[1].bonus, label: '10th Referral Milestone (paise)', category: 'gamification' },
    { key: 'milestone_25', value: MILESTONES[2].bonus, label: '25th Referral Milestone (paise)', category: 'gamification' },
  ];

  for (const cfg of configs) {
    await prisma.adminConfig.upsert({
      where: { key: cfg.key }, update: { value: cfg.value },
      create: cfg,
    });
  }
  console.log('\n⚙️  Admin config seeded');

  console.log('\n✅ Seed complete!\n');
  console.log('Login credentials:');
  console.log('  Admin:  admin@referral.app / admin123');
  console.log('  Priya:  priya@example.com / priya123');
  console.log('  Ananya: ananya@example.com / ananya123\n');
}

seed()
  .catch(e => { console.error('❌ Seed failed:', e); process.exit(1); })
  .finally(() => prisma.$disconnect());
