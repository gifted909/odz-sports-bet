import { Router, Response } from 'express';
import { z } from 'zod';
import { prisma } from '../index';
import { AuthRequest } from '../middleware/auth';

const walletRouter = Router();
const profileRouter = Router();

// ── Wallet: Balance ────────────────────────────────────────────────────────────

walletRouter.get('/balance', async (req: AuthRequest, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId }, select: { balance: true } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json({
    balance: user.balance,
    rateUSD: parseFloat(process.env.SETAZ_RATE_USD ?? '0.0045'),
  });
});

// ── Wallet: Transactions ──────────────────────────────────────────────────────

walletRouter.get('/transactions', async (req: AuthRequest, res: Response) => {
  const page = parseInt(req.query.page as string) || 1;
  const limit = 30;
  const [transactions, total] = await Promise.all([
    prisma.walletTx.findMany({
      where: { userId: req.userId },
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.walletTx.count({ where: { userId: req.userId } }),
  ]);
  return res.json({ transactions, total });
});

// ── Wallet: Top Up ────────────────────────────────────────────────────────────

const TopupSchema = z.object({
  amount: z.number().min(1000).max(10000000),
  method: z.enum(['bank_transfer', 'usdt', 'paypal', 'card']),
});

walletRouter.post('/topup', async (req: AuthRequest, res: Response) => {
  const parse = TopupSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.errors[0].message });

  const { amount, method } = parse.data;
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });

  // In production, integrate payment gateway (Flutterwave, Paystack, etc.)
  // For now, credit immediately (demo mode)
  const newBalance = user.balance + amount;

  const [, tx] = await prisma.$transaction([
    prisma.user.update({ where: { id: req.userId }, data: { balance: newBalance } }),
    prisma.walletTx.create({
      data: {
        userId: req.userId!,
        type: 'deposit',
        amount,
        balanceAfter: newBalance,
        description: `Top up via ${method.replace('_', ' ')}`,
      },
    }),
  ]);

  return res.json({ newBalance, transaction: tx });
});

// ── Wallet: Withdraw ──────────────────────────────────────────────────────────

walletRouter.post('/withdraw', async (req: AuthRequest, res: Response) => {
  const { amount, method, details } = req.body;
  if (!amount || amount < 5000) return res.status(400).json({ error: 'Minimum withdrawal is 5,000 SETAZ' });

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  if (user.balance < amount) return res.status(400).json({ error: 'Insufficient balance' });

  const newBalance = user.balance - amount;

  await prisma.$transaction([
    prisma.user.update({ where: { id: req.userId }, data: { balance: newBalance } }),
    prisma.walletTx.create({
      data: {
        userId: req.userId!,
        type: 'withdrawal',
        amount: -amount,
        balanceAfter: newBalance,
        description: `Withdrawal via ${method ?? 'bank'} — ${details ?? ''}`,
      },
    }),
  ]);

  // TODO: trigger actual payout (Flutterwave, Paystack) here

  return res.json({ newBalance, message: 'Withdrawal queued. Processed within 24 hours.' });
});

// ── Profile: Update ───────────────────────────────────────────────────────────

profileRouter.patch('/', async (req: AuthRequest, res: Response) => {
  const allowed = ['username', 'phone', 'avatar'];
  const update: any = {};
  for (const k of allowed) {
    if (req.body[k] !== undefined) update[k] = req.body[k];
  }

  if (update.username) {
    const exists = await prisma.user.findFirst({ where: { username: update.username, NOT: { id: req.userId } } });
    if (exists) return res.status(409).json({ error: 'Username taken' });
  }

  const user = await prisma.user.update({ where: { id: req.userId }, data: update });
  const { passwordHash, ...safe } = user as any;
  return res.json(safe);
});

// ── Profile: Change Password ──────────────────────────────────────────────────

import bcrypt from 'bcryptjs';

profileRouter.post('/change-password', async (req: AuthRequest, res: Response) => {
  const { oldPassword, newPassword } = req.body;
  if (!oldPassword || !newPassword || newPassword.length < 8) {
    return res.status(400).json({ error: 'New password must be at least 8 characters' });
  }

  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });

  const valid = await bcrypt.compare(oldPassword, user.passwordHash);
  if (!valid) return res.status(401).json({ error: 'Current password is incorrect' });

  const passwordHash = await bcrypt.hash(newPassword, 12);
  await prisma.user.update({ where: { id: req.userId }, data: { passwordHash } });

  return res.json({ message: 'Password updated successfully' });
});

export { walletRouter as default, profileRouter };
