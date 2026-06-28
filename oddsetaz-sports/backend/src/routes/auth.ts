import { Router, Request, Response } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { z } from 'zod';
import { prisma } from '../index';
import { authMiddleware, AuthRequest } from '../middleware/auth';

const router = Router();
const JWT_SECRET = process.env.JWT_SECRET ?? 'oddsetaz-secret';
const JWT_EXPIRES = '30d';

function signToken(userId: string, email: string, username: string) {
  return jwt.sign({ userId, email, username }, JWT_SECRET, { expiresIn: JWT_EXPIRES });
}

function safeUser(user: any) {
  const { passwordHash, ...rest } = user;
  return rest;
}

// ── Register ──────────────────────────────────────────────────────────────────

const RegisterSchema = z.object({
  username: z.string().min(3).max(20).regex(/^[a-zA-Z0-9_]+$/, 'Username: letters, numbers, underscores only'),
  email: z.string().email(),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  phone: z.string().optional(),
});

router.post('/register', async (req: Request, res: Response) => {
  const parse = RegisterSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: parse.error.errors[0].message });

  const { username, email, password, phone } = parse.data;

  const existing = await prisma.user.findFirst({ where: { OR: [{ email }, { username }] } });
  if (existing) return res.status(409).json({ error: existing.email === email ? 'Email already in use' : 'Username taken' });

  const passwordHash = await bcrypt.hash(password, 12);
  const user = await prisma.user.create({
    data: { username, email, passwordHash, phone, balance: 15000 },
  });

  // Log initial bonus transaction
  await prisma.walletTx.create({
    data: {
      userId: user.id,
      type: 'bonus',
      amount: 15000,
      balanceAfter: 15000,
      description: 'Welcome bonus — 15,000 SETAZ',
    },
  });

  const token = signToken(user.id, user.email, user.username);
  return res.status(201).json({ user: safeUser(user), token });
});

// ── Login ─────────────────────────────────────────────────────────────────────

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string(),
});

router.post('/login', async (req: Request, res: Response) => {
  const parse = LoginSchema.safeParse(req.body);
  if (!parse.success) return res.status(400).json({ error: 'Invalid credentials format' });

  const { email, password } = parse.data;
  const user = await prisma.user.findUnique({ where: { email } });
  if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid email or password' });

  const valid = await bcrypt.compare(password, user.passwordHash);
  if (!valid) return res.status(401).json({ error: 'Invalid email or password' });

  const token = signToken(user.id, user.email, user.username);
  return res.json({ user: safeUser(user), token });
});

// ── Me ────────────────────────────────────────────────────────────────────────

router.get('/me', authMiddleware, async (req: AuthRequest, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  return res.json(safeUser(user));
});

// ── Refresh Token ─────────────────────────────────────────────────────────────

router.post('/refresh', authMiddleware, async (req: AuthRequest, res: Response) => {
  const user = await prisma.user.findUnique({ where: { id: req.userId } });
  if (!user) return res.status(404).json({ error: 'User not found' });
  const token = signToken(user.id, user.email, user.username);
  return res.json({ token });
});

export default router;
