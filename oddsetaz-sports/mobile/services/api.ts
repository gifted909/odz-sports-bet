import axios from 'axios';
import * as SecureStore from 'expo-secure-store';
import type { Match, Bet, User, WalletTransaction } from '../constants/types';

const BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? 'http://localhost:4000';

const api = axios.create({
  baseURL: `${BASE_URL}/api`,
  timeout: 15000,
  headers: { 'Content-Type': 'application/json' },
});

// Attach JWT on every request
api.interceptors.request.use(async (config) => {
  const token = await SecureStore.getItemAsync('auth_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Handle 401 globally
api.interceptors.response.use(
  (res) => res,
  async (err) => {
    if (err.response?.status === 401) {
      await SecureStore.deleteItemAsync('auth_token');
      // You can dispatch a logout event here if needed
    }
    return Promise.reject(err);
  }
);

// ── Auth ──────────────────────────────────────────────────────────────────────

export const authApi = {
  register: (data: { username: string; email: string; password: string; phone?: string }) =>
    api.post<{ user: User; token: string }>('/auth/register', data),

  login: (data: { email: string; password: string }) =>
    api.post<{ user: User; token: string }>('/auth/login', data),

  me: () => api.get<User>('/auth/me'),

  refreshToken: () => api.post<{ token: string }>('/auth/refresh'),
};

// ── Matches ───────────────────────────────────────────────────────────────────

export const matchesApi = {
  getAll: (league?: string) =>
    api.get<Match[]>('/matches', { params: { league } }),

  getById: (id: string) =>
    api.get<Match>(`/matches/${id}`),

  getLive: () =>
    api.get<Match[]>('/matches/live'),
};

// ── Bets ──────────────────────────────────────────────────────────────────────

export interface PlaceBetPayload {
  picks: Array<{ matchId: string; marketKey: string; odd: number }>;
  stake: number;
  mode: 'single' | 'acca';
  book: string;
}

export const betsApi = {
  place: (payload: PlaceBetPayload) =>
    api.post<{ bet: Bet; newBalance: number }>('/bets/place', payload),

  getHistory: (params?: { status?: string; page?: number; limit?: number }) =>
    api.get<{ bets: Bet[]; total: number; page: number }>('/bets/history', { params }),

  getRunning: () =>
    api.get<Bet[]>('/bets/running'),

  cashOut: (betId: string, amount: number) =>
    api.post<{ newBalance: number }>(`/bets/${betId}/cashout`, { amount }),

  getPnl: (period?: 'day' | 'week' | 'month' | 'all') =>
    api.get<{ pnl: number; roi: number; won: number; lost: number; daily: number[] }>('/bets/pnl', { params: { period } }),
};

// ── Wallet ────────────────────────────────────────────────────────────────────

export const walletApi = {
  getBalance: () =>
    api.get<{ balance: number; rateUSD: number }>('/wallet/balance'),

  getTransactions: (page = 1) =>
    api.get<{ transactions: WalletTransaction[]; total: number }>('/wallet/transactions', { params: { page } }),

  topUp: (amount: number, method: string) =>
    api.post<{ newBalance: number; transaction: WalletTransaction }>('/wallet/topup', { amount, method }),

  withdraw: (amount: number, method: string, details: string) =>
    api.post<{ newBalance: number }>('/wallet/withdraw', { amount, method, details }),
};

// ── Profile ───────────────────────────────────────────────────────────────────

export const profileApi = {
  update: (data: Partial<User>) =>
    api.patch<User>('/profile', data),

  changePassword: (oldPassword: string, newPassword: string) =>
    api.post('/profile/change-password', { oldPassword, newPassword }),

  uploadAvatar: (formData: FormData) =>
    api.post<{ avatar: string }>('/profile/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    }),
};

export default api;
