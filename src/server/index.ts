import express from 'express';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const app = express();
const PORT = process.env.PORT || 3000;

// Serve static site (dist folder from Vite build)
const staticPath = process.env.NODE_ENV === 'production'
  ? path.resolve(__dirname, '../../dist')
  : path.resolve(__dirname, '../../');

app.use(express.static(staticPath));

// Region-specific emission factors (illustrative fallback)
const FACTORS: Record<string, any> = {
  default: {
    transport: { walk: 0, transit: 0.04, ev: 0.12, car: 0.21 },
    foodPerMeatOrDairyMeal: 0.9,
    energyPerHour: 0.2,
    wastePerItem: 0.13,
    dailyReference: 8,
  },
  IN: {
    transport: { walk: 0, transit: 0.03, ev: 0.1, car: 0.19 },
    foodPerMeatOrDairyMeal: 0.8,
    energyPerHour: 0.18,
    wastePerItem: 0.12,
    dailyReference: 7,
  },
  US: {
    transport: { walk: 0, transit: 0.05, ev: 0.12, car: 0.24 },
    foodPerMeatOrDairyMeal: 1.1,
    energyPerHour: 0.25,
    wastePerItem: 0.15,
    dailyReference: 9,
  },
};

const FOOD_WASTE_FACTORS: Record<string, any> = {
  default: { foodPerMeatOrDairyMeal: 1.0, wastePerItem: 0.13 },
  US: { foodPerMeatOrDairyMeal: 1.25, wastePerItem: 0.18 },
  IN: { foodPerMeatOrDairyMeal: 0.8, wastePerItem: 0.11 },
  GB: { foodPerMeatOrDairyMeal: 1.05, wastePerItem: 0.15 },
  DE: { foodPerMeatOrDairyMeal: 1.1, wastePerItem: 0.14 },
};

const EM_API_KEY = process.env.EM_API_KEY || '';
const EM_API_URL = process.env.EM_API_URL || 'https://api.emissions.dev/v1';

const CACHE: Record<string, { ts: number; data: any }> = {};
const CACHE_TTL_MS = 1000 * 60 * 60 * 6; // 6 hours

const TRAVEL_ROUTES: Record<string, { origin: string; destination: string }> = {
  US: { origin: 'New York', destination: 'Boston' },
  IN: { origin: 'New Delhi', destination: 'Mumbai' },
  GB: { origin: 'London', destination: 'Edinburgh' },
  default: { origin: 'Berlin', destination: 'Munich' },
};

function getTravelRoute(region: string) {
  return TRAVEL_ROUTES[region] || TRAVEL_ROUTES.default;
}

async function fetchEmissionsDevElectricityFactor(country: string) {
  const url = new URL(`${EM_API_URL}/electricity/emissions`);
  url.searchParams.set('country', country);
  url.searchParams.set('kwh', '1');

  const resp = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${EM_API_KEY}` },
  });
  if (!resp.ok) throw new Error(`electricity provider status ${resp.status}`);

  const json: any = await resp.json();
  const co2e = Number(
    json.co2e ?? json.data?.attributes?.emissions?.co2e ?? json.data?.attributes?.co2e
  );
  return Number.isFinite(co2e) ? co2e : null;
}

async function fetchEmissionsDevTravelFactor(country: string, transportMode: string) {
  const route = getTravelRoute(country);
  const url = new URL(`${EM_API_URL}/travel/emissions`);
  url.searchParams.set('origin_country', country);
  url.searchParams.set('origin_location', route.origin);
  url.searchParams.set('destination_country', country);
  url.searchParams.set('destination_location', route.destination);
  url.searchParams.set('transport_mode', transportMode);
  url.searchParams.set('passengers', '1');

  const resp = await fetch(url.toString(), {
    headers: { Authorization: `Bearer ${EM_API_KEY}` },
  });
  if (!resp.ok) throw new Error(`travel provider status ${resp.status}`);

  const json: any = await resp.json();
  const co2e = Number(
    json.data?.attributes?.emissions?.co2e ?? json.co2e ?? json.data?.attributes?.co2e
  );
  const distance = Number(
    json.data?.attributes?.route?.total_distance_km ?? json.distance_km ?? json.data?.attributes?.route?.distance_km
  );
  if (!Number.isFinite(co2e) || !Number.isFinite(distance) || distance <= 0) return null;
  return co2e / distance;
}

async function fetchFactorsFromProvider(region: string) {
  if (!EM_API_KEY) return null;

  const country = (region || 'US').toUpperCase();
  const cacheKey = `emissions.dev:${country}`;
  const now = Date.now();
  const cached = CACHE[cacheKey];

  if (cached && now - cached.ts < CACHE_TTL_MS) {
    return cached.data;
  }

  try {
    const [energyPerHour, carFactor, transitFactor] = await Promise.all([
      fetchEmissionsDevElectricityFactor(country).catch(() => null),
      fetchEmissionsDevTravelFactor(country, 'car').catch(() => null),
      fetchEmissionsDevTravelFactor(country, 'bus').catch(() => null),
    ]);

    const { foodPerMeatOrDairyMeal, wastePerItem } =
      FOOD_WASTE_FACTORS[country] || FOOD_WASTE_FACTORS.default;

    const data = {
      transport: {
        walk: 0,
        transit: transitFactor ?? FACTORS.default.transport.transit,
        ev: Math.min((carFactor ?? FACTORS.default.transport.car) * 0.4, 0.12),
        car: carFactor ?? FACTORS.default.transport.car,
      },
      foodPerMeatOrDairyMeal,
      energyPerHour: energyPerHour ?? FACTORS.default.energyPerHour,
      wastePerItem,
      dailyReference: FACTORS.default.dailyReference,
    };

    CACHE[cacheKey] = { ts: now, data };
    return data;
  } catch (err) {
    console.warn('Failed to load emissions.dev factors:', (err as Error).message);
    return null;
  }
}

// API Routes
app.get('/api/factors', async (req, res) => {
  const region = (req.query.region as string || '').toUpperCase();

  // Try external provider first when configured
  if (EM_API_KEY) {
    const providerData = await fetchFactorsFromProvider(region);
    if (providerData) {
      return res.json({
        region: region || 'default',
        factors: providerData,
        source: 'emissions.dev + dataset',
      });
    }
  }

  const data = FACTORS[region] || FACTORS.default;
  res.json({
    region: region || 'default',
    factors: data,
    source: 'fallback',
  });
});

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// SPA fallback: serve index.html for unmatched routes
app.get('*', (req, res) => {
  res.sendFile(path.join(staticPath, 'index.html'));
});

app.listen(PORT, () => {
  console.log(`CarbonWise server running at http://localhost:${PORT}`);
  if (EM_API_KEY && EM_API_URL) {
    console.log('✓ External emissions provider configured (emissions.dev)');
  } else {
    console.log('ℹ No external emissions provider configured — using local fallback factors');
  }
  console.log(`✓ Static assets served from: ${staticPath}`);
});
