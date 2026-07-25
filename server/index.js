import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDB } from './db.js';
import authRouter from './routes/auth.js';
import entriesRouter from './routes/entries.js';

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3001;

// ─── Middleware ──────────────────────────────────────────────────────────────
app.use(cors({
  origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  credentials: true,
}));

app.use(express.json());

// ─── Auth & Entries Routes ───────────────────────────────────────────────────
app.use('/auth', authRouter);
app.use('/api/entries', entriesRouter);

// ─── Emission Factors (no auth required) ────────────────────────────────────

const FACTORS = {
  default: {
    transport: { walk: 0, transit: 0.04, ev: 0.12, car: 0.21 },
    foodPerMeatOrDairyMeal: 0.9,
    energyPerHour: 0.2,
    wastePerItem: 0.13,
    dailyReference: 8
  },
  IN: {
    transport: { walk: 0, transit: 0.03, ev: 0.10, car: 0.19 },
    foodPerMeatOrDairyMeal: 0.8,
    energyPerHour: 0.18,
    wastePerItem: 0.12,
    dailyReference: 7
  },
  US: {
    transport: { walk: 0, transit: 0.05, ev: 0.12, car: 0.24 },
    foodPerMeatOrDairyMeal: 1.1,
    energyPerHour: 0.25,
    wastePerItem: 0.15,
    dailyReference: 9
  }
};

const FOOD_WASTE_FACTORS = {
  default: { foodPerMeatOrDairyMeal: 1.0, wastePerItem: 0.13 },
  US: { foodPerMeatOrDairyMeal: 1.25, wastePerItem: 0.18 },
  IN: { foodPerMeatOrDairyMeal: 0.80, wastePerItem: 0.11 },
  GB: { foodPerMeatOrDairyMeal: 1.05, wastePerItem: 0.15 },
  DE: { foodPerMeatOrDairyMeal: 1.10, wastePerItem: 0.14 }
};

const EM_API_KEY = process.env.EM_API_KEY || '';
const EM_API_URL = process.env.EM_API_URL || 'https://api.emissions.dev/v1';
const CACHE = {};
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

const TRAVEL_ROUTES = {
  US: { origin: 'New York', destination: 'Boston' },
  IN: { origin: 'New Delhi', destination: 'Mumbai' },
  GB: { origin: 'London', destination: 'Edinburgh' },
  default: { origin: 'Berlin', destination: 'Munich' }
};

function getTravelRoute(region) {
  return TRAVEL_ROUTES[region] || TRAVEL_ROUTES.default;
}

async function fetchEmissionsDevElectricityFactor(country) {
  const url = new URL(`${EM_API_URL}/electricity/emissions`);
  url.searchParams.set('country', country);
  url.searchParams.set('kwh', '1');
  const resp = await fetch(url.toString(), { headers: { Authorization: `Bearer ${EM_API_KEY}` } });
  if (!resp.ok) throw new Error(`electricity provider status ${resp.status}`);
  const json = await resp.json();
  const co2e = Number(json.co2e ?? json.data?.attributes?.emissions?.co2e ?? json.data?.attributes?.co2e);
  return Number.isFinite(co2e) ? co2e : null;
}

async function fetchEmissionsDevTravelFactor(country, transportMode) {
  const route = getTravelRoute(country);
  const url = new URL(`${EM_API_URL}/travel/emissions`);
  url.searchParams.set('origin_country', country);
  url.searchParams.set('origin_location', route.origin);
  url.searchParams.set('destination_country', country);
  url.searchParams.set('destination_location', route.destination);
  url.searchParams.set('transport_mode', transportMode);
  url.searchParams.set('passengers', '1');
  const resp = await fetch(url.toString(), { headers: { Authorization: `Bearer ${EM_API_KEY}` } });
  if (!resp.ok) throw new Error(`travel provider status ${resp.status}`);
  const json = await resp.json();
  const co2e = Number(json.data?.attributes?.emissions?.co2e ?? json.co2e ?? json.data?.attributes?.co2e);
  const distance = Number(json.data?.attributes?.route?.total_distance_km ?? json.distance_km ?? json.data?.attributes?.route?.distance_km);
  if (!Number.isFinite(co2e) || !Number.isFinite(distance) || distance <= 0) return null;
  return co2e / distance;
}

async function fetchFactorsFromProvider(region) {
  if (!EM_API_KEY) return null;
  const country = (region || 'US').toUpperCase();
  const cacheKey = `emissions.dev:${country}`;
  const now = Date.now();
  const cached = CACHE[cacheKey];
  if (cached && now - cached.ts < CACHE_TTL_MS) return cached.data;

  try {
    const [energyPerHour, carFactor, transitFactor] = await Promise.all([
      fetchEmissionsDevElectricityFactor(country).catch(() => null),
      fetchEmissionsDevTravelFactor(country, 'car').catch(() => null),
      fetchEmissionsDevTravelFactor(country, 'bus').catch(() => null)
    ]);

    const { foodPerMeatOrDairyMeal, wastePerItem } = FOOD_WASTE_FACTORS[country] || FOOD_WASTE_FACTORS.default;
    const data = {
      transport: {
        walk: 0,
        transit: transitFactor ?? FACTORS.default.transport.transit,
        ev: Math.min((carFactor ?? FACTORS.default.transport.car) * 0.4, 0.12),
        car: carFactor ?? FACTORS.default.transport.car
      },
      foodPerMeatOrDairyMeal,
      energyPerHour: energyPerHour ?? FACTORS.default.energyPerHour,
      wastePerItem,
      dailyReference: FACTORS.default.dailyReference
    };

    CACHE[cacheKey] = { ts: now, data };
    return data;
  } catch (err) {
    console.warn('Failed to load emissions.dev factors:', err.message);
    return null;
  }
}

app.get('/api/factors', async (req, res) => {
  const region = (req.query.region || '').toUpperCase();
  if (EM_API_KEY) {
    const providerData = await fetchFactorsFromProvider(region);
    if (providerData) return res.json({ region: region || 'default', factors: providerData, source: 'emissions.dev + dataset' });
  }
  const data = FACTORS[region] || FACTORS.default;
  res.json({ region: region || 'default', factors: data, source: 'fallback' });
});

// ─── Serve static frontend (production) ─────────────────────────────────────
if (process.env.NODE_ENV === 'production') {
  const distPath = path.resolve(__dirname, '../dist');
  app.use(express.static(distPath));
  app.get('*', (_req, res) => res.sendFile(path.join(distPath, 'index.html')));
}

// ─── Health check ────────────────────────────────────────────────────────────
app.get('/health', (_req, res) => res.json({ status: 'ok', timestamp: new Date().toISOString() }));

// ─── Start ───────────────────────────────────────────────────────────────────
async function start() {
  try {
    await initDB();
    app.listen(PORT, () => {
      console.log(`🚀 CarbonWise server running at http://localhost:${PORT}`);
      console.log(`   Auth:    /auth/register  /auth/login  /auth/me`);
      console.log(`   Entries: /api/entries  (GET / POST / DELETE)`);
      console.log(`   Actions: /api/actions  (GET / POST)`);
      console.log(`   Factors: /api/factors  (GET, no auth)`);
    });
  } catch (err) {
    console.error('❌ Failed to start server:', err.message);
    process.exit(1);
  }
}

start();
