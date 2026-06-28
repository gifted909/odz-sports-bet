# ODDSETAZ SPORTS — Fullstack Mobile Sportsbook

A production-ready fullstack mobile betting platform for the Nigerian/West African market.
Built with **React Native (Expo)** + **Node.js/Express** + **PostgreSQL** + **Socket.io**.

---

## Stack

| Layer | Tech |
|---|---|
| Mobile | React Native (Expo SDK 51, Expo Router v3) |
| State | Zustand |
| Real-time | Socket.io |
| Backend | Node.js + Express + TypeScript |
| Database | PostgreSQL + Prisma ORM |
| Auth | JWT + bcrypt |
| Animations | React Native Reanimated 3 |
| Notifications | Expo Notifications |

---

## Project Structure

```
oddsetaz-sports/
├── mobile/          # Expo React Native app
│   ├── app/
│   │   ├── (tabs)/  # Bottom tab screens
│   │   │   ├── index.tsx       # Live matches
│   │   │   ├── betslip.tsx     # Betslip & place bet
│   │   │   ├── history.tsx     # Bet history + P&L
│   │   │   ├── wallet.tsx      # SETAZ wallet
│   │   │   └── profile.tsx     # Profile & settings
│   │   ├── match/[id].tsx      # Match detail + all markets
│   │   ├── auth/login.tsx
│   │   ├── auth/register.tsx
│   │   └── _layout.tsx
│   ├── components/
│   ├── store/
│   ├── services/
│   ├── hooks/
│   └── constants/
└── backend/
    ├── src/
    │   ├── index.ts            # Server entry
    │   ├── routes/             # REST endpoints
    │   ├── services/           # Business logic
    │   │   ├── oddsEngine.ts   # Live odds simulation + API
    │   │   ├── settlementEngine.ts
    │   │   └── socketService.ts
    │   └── middleware/
    └── prisma/schema.prisma
```

---

## Quick Start

### 1. Backend

```bash
cd backend
cp .env.example .env
# Fill in DATABASE_URL, JWT_SECRET, ODDS_API_KEY

npm install
npx prisma generate
npx prisma migrate dev --name init
npm run dev
```

### 2. Mobile App

```bash
cd mobile
npm install
cp .env.example .env
# Set EXPO_PUBLIC_API_URL=http://YOUR_LOCAL_IP:4000
# Set EXPO_PUBLIC_WS_URL=ws://YOUR_LOCAL_IP:4000

npx expo start
# Press 'a' for Android, 'i' for iOS, scan QR for Expo Go
```

### 3. Production Build

```bash
# Android APK / AAB
cd mobile && eas build --platform android

# iOS
cd mobile && eas build --platform ios
```

---

## Environment Variables

### Backend `.env`
```
DATABASE_URL="postgresql://user:pass@localhost:5432/oddsetaz"
JWT_SECRET="your-super-secret-key"
ODDS_API_KEY=""          # Optional: the-odds-api.com (free tier)
PORT=4000
NODE_ENV=development
SETAZ_RATE_USD=0.0045    # 1 SETAZ = $0.0045
```

### Mobile `.env`
```
EXPO_PUBLIC_API_URL=http://localhost:4000
EXPO_PUBLIC_WS_URL=ws://localhost:4000
```

---

## Affiliate Bookmaker Partners

Platform redirects to affiliate links for real-money staking:

| Bookmaker | Market | Affiliate URL |
|---|---|---|
| SportyBet | Nigeria | https://www.sportybet.com/ng/ |
| Bet9ja | Nigeria | https://www.bet9ja.com/ |
| 1xBet | Nigeria | https://1xbet.ng/ |
| BetKing | Nigeria | https://www.betking.com/ |
| Betway | Nigeria | https://betway.com/ng/ |
| NairaBet | Nigeria | https://www.nairabet.com/ |

---

## Features

- ⚡ Real-time odds with Socket.io (updates every 7-10s)
- ⚽ Animated goal & match event banners
- 🪙 SETAZ in-app coin wallet with live USD valuation
- 🔗 One-tap affiliate bookmaker staking
- 📊 1X2, Over/Under, BTTS, Asian Handicap markets
- 📱 Singles & Accumulator betslip
- 💰 Cash Out (full & partial)
- 📈 P&L tracker with win streak
- 🔔 Push notifications for goals & bet settlements
- 🔐 JWT auth with secure token storage
- 🤖 Auto-settlement engine

---

## SETAZ Coin

- Symbol: SETAZ
- Starting balance: 15,000 SETAZ
- Rate: 1 SETAZ = $0.0045 USD
- Min bet: 100 SETAZ
- All rates configurable via backend env
