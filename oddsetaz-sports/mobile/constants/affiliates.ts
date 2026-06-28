export interface Affiliate {
  id: string;
  name: string;
  shortName: string;
  url: string;
  logoColor: string;
  textColor: string;
  region: string;
  popular?: boolean;
}

export const AFFILIATES: Affiliate[] = [
  {
    id: 'sportybet',
    name: 'SportyBet',
    shortName: 'Sporty',
    url: 'https://www.sportybet.com/ng/',
    logoColor: '#1a5276',
    textColor: '#fff',
    region: 'Nigeria',
    popular: true,
  },
  {
    id: 'bet9ja',
    name: 'Bet9ja',
    shortName: 'Bet9ja',
    url: 'https://www.bet9ja.com/',
    logoColor: '#27ae60',
    textColor: '#fff',
    region: 'Nigeria',
    popular: true,
  },
  {
    id: '1xbet',
    name: '1xBet',
    shortName: '1xBet',
    url: 'https://1xbet.ng/',
    logoColor: '#2471a3',
    textColor: '#fff',
    region: 'Nigeria',
  },
  {
    id: 'betking',
    name: 'BetKing',
    shortName: 'BetKing',
    url: 'https://www.betking.com/',
    logoColor: '#c0392b',
    textColor: '#fff',
    region: 'Nigeria',
  },
  {
    id: 'betway',
    name: 'Betway',
    shortName: 'Betway',
    url: 'https://betway.com/ng/',
    logoColor: '#239b56',
    textColor: '#fff',
    region: 'Nigeria',
  },
  {
    id: 'nairabet',
    name: 'NairaBet',
    shortName: 'Naira',
    url: 'https://www.nairabet.com/',
    logoColor: '#784212',
    textColor: '#fff',
    region: 'Nigeria',
  },
];

export const SETAZ_CONFIG = {
  symbol: 'SETAZ',
  icon: '🪙',
  rateUSD: 0.0045,           // 1 SETAZ = $0.0045
  minBet: 100,               // Minimum bet in SETAZ
  maxBet: 500000,
  startingBalance: 15000,
  displayDecimals: 0,
};
