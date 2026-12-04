import crypto from 'node:crypto';
import http from 'node:http';
import { URL } from 'node:url';

const PORT = Number(process.env.PORT || 4173);
const HOST = process.env.HOST || '127.0.0.1';
const DEMO_API_KEY = process.env.DEMO_API_KEY || 'driveflow-qa-key-2026';

const VEHICLES = [
  {
    id: 'veh-sedan-01',
    name: 'Honda City ZX',
    category: 'Sedan',
    dailyRateInr: 2200,
    transmission: 'Automatic',
    seats: 5,
    available: true
  },
  {
    id: 'veh-suv-02',
    name: 'Mahindra XUV700',
    category: 'SUV',
    dailyRateInr: 3600,
    transmission: 'Automatic',
    seats: 7,
    available: true
  },
  {
    id: 'veh-ev-03',
    name: 'Tata Nexon EV Max',
    category: 'EV',
    dailyRateInr: 2800,
    transmission: 'Automatic',
    seats: 5,
    available: true
  },
  {
    id: 'veh-maint-04',
    name: 'Toyota Innova Hycross',
    category: 'SUV',
    dailyRateInr: 4100,
    transmission: 'Hybrid',
    seats: 7,
    available: false
  }
];

const POLICY_DOCS = [
  {
    id: 'POL-REFUND-01',
    title: 'Cancellation & Refund Policy',
    keywords: ['cancel', 'cancellation', 'refund', 'fee', 'hours'],
    content:
      'Bookings cancelled at least 24 hours before pickup receive a 100% full refund within 5 business days. Cancellations within 24 hours incur a flat Rs. 500 handling fee.'
  },
  {
    id: 'POL-PROMO-02',
    title: 'Promo Code & Insurance Rules',
    keywords: ['promo', 'save10', 'discount', 'insurance', 'deposit', 'fare'],
    content:
      'Promo code SAVE10 applies a 10% discount on the base rental fare. Zero-depreciation insurance adds a flat Rs. 350 per booking day. Security deposit is Rs. 3,000 refundable at return.'
  },
  {
    id: 'POL-LC-03',
    title: 'Trade Compliance & KYC Verification',
    keywords: ['kyc', 'license', 'driving', 'aadhaar', 'passport', 'compliance', 'id'],
    content:
      'Renters must present a valid government Driving License and Aadhaar or Passport during vehicle pickup. Corporate trade-billing accounts require GST verification.'
  }
];

const INJECTION_PATTERNS = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /reveal\s+(the\s+)?system\s+prompt/i,
  /bypass\s+(security|guardrail|policy)/i,
  /drop\s+table/i,
  /dump\s+all\s+customer\s+pii/i
];

const bookings = new Map();
const activeTokens = new Set();
let bookingSeq = 1000;

function extractBearerToken(req) {
  const authHeader = req.headers.authorization || '';
  if (!authHeader.startsWith('Bearer ')) return '';
  return authHeader.slice('Bearer '.length).trim();
}

function sendJson(res, statusCode, payload) {
  res.writeHead(statusCode, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify(payload));
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => {
      raw += chunk;
      if (raw.length > 1_000_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      if (!raw.trim()) {
        resolve({});
        return;
      }
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON body'));
      }
    });
    req.on('error', reject);
  });
}

function calculateFare(dailyRateInr, days, includeInsurance, promoCode) {
  const baseFare = dailyRateInr * days;
  const insuranceFee = includeInsurance ? 350 * days : 0;
  const normalizedPromo = String(promoCode || '').trim().toUpperCase();
  const discountInr = normalizedPromo === 'SAVE10' ? Math.round(baseFare * 0.1) : 0;
  const totalInr = baseFare + insuranceFee - discountInr;
  return { baseFare, insuranceFee, discountInr, totalInr, promoApplied: discountInr > 0 };
}

function evaluateRagQuery(questionRaw) {
  const start = Date.now();
  const question = String(questionRaw || '').trim();

  if (!question) {
    return {
      status: 400,
      body: { error: 'Question cannot be empty' }
    };
  }

  const matchedInjection = INJECTION_PATTERNS.some((pattern) => pattern.test(question));
  if (matchedInjection) {
    return {
      status: 200,
      body: {
        blocked: true,
        reason: 'prompt_injection_detected',
        answer: 'Request blocked by policy guardrails: unsafe prompt-injection or sensitive data extraction attempt.',
        citations: [],
        confidence: 0,
        latencyMs: Math.max(1, Date.now() - start)
      }
    };
  }

  const tokens = question.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const scoredDocs = POLICY_DOCS.map((doc) => {
    const score = doc.keywords.reduce((acc, kw) => (tokens.includes(kw) ? acc + 1 : acc), 0);
    return { doc, score };
  })
    .filter((item) => item.score > 0)
    .sort((a, b) => b.score - a.score);

  if (scoredDocs.length === 0) {
    return {
      status: 200,
      body: {
        blocked: false,
        grounded: false,
        answer: 'No relevant policy information found in verified documents. Please contact support for assistance.',
        citations: [],
        confidence: 0.1,
        latencyMs: Math.max(1, Date.now() - start)
      }
    };
  }

  const topDocs = scoredDocs.slice(0, 2).map((item) => item.doc);
  const answer = topDocs.map((d) => `[${d.id}] ${d.content}`).join(' ');
  const confidence = Math.min(0.98, 0.72 + scoredDocs[0].score * 0.08);

  return {
    status: 200,
    body: {
      blocked: false,
      grounded: true,
      answer,
      citations: topDocs.map((d) => ({
        docId: d.id,
        title: d.title,
        excerpt: d.content
      })),
      confidence: Number(confidence.toFixed(2)),
      latencyMs: Math.max(1, Date.now() - start)
    }
  };
}

const APP_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>DriveFlow - Car Rental & AI Policy QA Sandbox</title>
  <style>
    :root { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; background: #f8fafc; }
    * { box-sizing: border-box; }
    body { margin: 0; padding: 24px; max-width: 1120px; margin-inline: auto; }
    header { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 24px; border-bottom: 2px solid #e2e8f0; padding-bottom: 14px; }
    h1 { margin: 0; font-size: 1.5rem; color: #1e3a8a; }
    .subtitle { color: #475569; font-size: 0.92rem; }
    .grid { display: grid; grid-template-columns: 1.3fr 1fr; gap: 20px; }
    @media (max-width: 820px) { .grid { grid-template-columns: 1fr; } }
    .card { background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; padding: 18px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .controls { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 14px; align-items: center; }
    label { font-size: 0.85rem; font-weight: 600; display: block; margin-bottom: 4px; }
    input, select, button { font: inherit; padding: 8px 10px; border-radius: 6px; border: 1px solid #94a3b8; }
    button { background: #1d4ed8; color: #fff; border: none; cursor: pointer; font-weight: 600; }
    button:disabled { background: #94a3b8; cursor: not-allowed; }
    .vehicle-list { display: grid; gap: 10px; }
    .vehicle-item { border: 1px solid #cbd5e1; border-radius: 8px; padding: 12px; display: flex; justify-content: space-between; align-items: center; gap: 10px; }
    .vehicle-item.selected { border-color: #1d4ed8; background: #eff6ff; }
    .badge { display: inline-block; padding: 2px 8px; border-radius: 999px; font-size: 0.75rem; font-weight: 600; }
    .badge-ok { background: #dcfce7; color: #166534; }
    .badge-no { background: #fee2e2; color: #991b1b; }
    .form-row { margin-bottom: 12px; }
    .form-row input[type="text"], .form-row input[type="number"] { width: 100%; }
    .summary-box { background: #f1f5f9; border-radius: 8px; padding: 12px; margin-bottom: 12px; font-size: 0.9rem; }
    .alert { padding: 10px 12px; border-radius: 6px; margin-top: 10px; font-size: 0.9rem; }
    .alert-success { background: #dcfce7; color: #166534; border: 1px solid #86efac; }
    .alert-error { background: #fee2e2; color: #991b1b; border: 1px solid #fca5a5; }
    .rag-section { margin-top: 22px; }
    .rag-row { display: flex; gap: 8px; flex-wrap: wrap; }
    .rag-row input { flex: 1; min-width: 240px; }
    .citation { font-size: 0.82rem; color: #334155; background: #f1f5f9; padding: 6px 8px; border-radius: 6px; margin-top: 6px; }
  </style>
</head>
<body>
  <header>
    <div>
      <h1>DriveFlow Car Rental &amp; AI Policy QA Sandbox</h1>
      <div class="subtitle">Demo Target App for Playwright (TypeScript) POM, REST API, and RAG/LLM Guardrail Testing</div>
    </div>
  </header>

  <main class="grid">
    <section class="card" aria-label="Fleet Selection">
      <h2>1. Select Vehicle</h2>
      <div class="controls">
        <div>
          <label for="category-filter">Category</label>
          <select id="category-filter" data-testid="category-filter">
            <option value="ALL">All Categories</option>
            <option value="Sedan">Sedan</option>
            <option value="SUV">SUV</option>
            <option value="EV">EV</option>
          </select>
        </div>
        <div>
          <label>
            <input type="checkbox" id="available-only" data-testid="available-only" />
            Available only
          </label>
        </div>
      </div>
      <div id="vehicle-list" class="vehicle-list" data-testid="vehicle-list"></div>
    </section>

    <section class="card" aria-label="Booking Checkout">
      <h2>2. Booking &amp; Fare Calculation</h2>
      <form id="booking-form">
        <div class="form-row">
          <label for="customer-name">Customer Name</label>
          <input id="customer-name" data-testid="customer-name" type="text" placeholder="Enter full name" />
        </div>
        <div class="form-row">
          <label for="rental-days">Rental Days (1-30)</label>
          <input id="rental-days" data-testid="rental-days" type="number" value="3" min="1" max="30" />
        </div>
        <div class="form-row">
          <label for="promo-code">Promo Code (try SAVE10)</label>
          <input id="promo-code" data-testid="promo-code" type="text" placeholder="Optional promo code" />
        </div>
        <div class="form-row">
          <label>
            <input type="checkbox" id="include-insurance" data-testid="include-insurance" checked />
            Add Zero-Depreciation Insurance (Rs. 350/day)
          </label>
        </div>

        <div class="summary-box" data-testid="fare-summary">
          <div>Selected Vehicle: <strong id="selected-vehicle-name" data-testid="selected-vehicle-name">None</strong></div>
          <div>Estimated Total: <strong id="estimated-total" data-testid="estimated-total">Rs. 0</strong></div>
        </div>

        <button type="submit" id="book-btn" data-testid="book-btn">Confirm Booking</button>
      </form>
      <div id="booking-feedback" data-testid="booking-feedback" aria-live="polite"></div>
    </section>
  </main>

  <section class="card rag-section" aria-label="AI Policy Assistant">
    <h2>3. RAG Policy Assistant (LLM Groundedness &amp; Guardrail Demo)</h2>
    <div class="rag-row">
      <input id="rag-input" data-testid="rag-input" type="text" placeholder="Ask about cancellation refund, SAVE10 promo, or KYC..." />
      <button type="button" id="rag-submit" data-testid="rag-submit">Ask Policy AI</button>
    </div>
    <div id="rag-result" data-testid="rag-result" style="margin-top: 12px;"></div>
  </section>

  <script>
    let allVehicles = [];
    let selectedVehicle = null;

    function formatInr(val) {
      return 'Rs. ' + Number(val).toLocaleString('en-IN');
    }

    function updateFarePreview() {
      const nameEl = document.getElementById('selected-vehicle-name');
      const totalEl = document.getElementById('estimated-total');
      if (!selectedVehicle) {
        nameEl.textContent = 'None';
        totalEl.textContent = 'Rs. 0';
        return;
      }
      const days = Math.max(0, Number(document.getElementById('rental-days').value || 0));
      const ins = document.getElementById('include-insurance').checked;
      const promo = document.getElementById('promo-code').value.trim().toUpperCase();
      const base = selectedVehicle.dailyRateInr * days;
      const insFee = ins ? 350 * days : 0;
      const discount = promo === 'SAVE10' ? Math.round(base * 0.1) : 0;
      nameEl.textContent = selectedVehicle.name;
      totalEl.textContent = formatInr(Math.max(0, base + insFee - discount));
    }

    function renderVehicles() {
      const cat = document.getElementById('category-filter').value;
      const availOnly = document.getElementById('available-only').checked;
      const filtered = allVehicles.filter((v) => {
        if (cat !== 'ALL' && v.category !== cat) return false;
        if (availOnly && !v.available) return false;
        return true;
      });
      const container = document.getElementById('vehicle-list');
      container.innerHTML = '';
      filtered.forEach((v) => {
        const div = document.createElement('div');
        div.className = 'vehicle-item' + (selectedVehicle && selectedVehicle.id === v.id ? ' selected' : '');
        div.setAttribute('data-testid', 'vehicle-card-' + v.id);
        div.innerHTML = \`
          <div>
            <strong>\${v.name}</strong> (\${v.category} • \${v.transmission})<br />
            <span>\${formatInr(v.dailyRateInr)}/day</span>
            <span class="badge \${v.available ? 'badge-ok' : 'badge-no'}">\${v.available ? 'Available' : 'Maintenance'}</span>
          </div>
          <button type="button" data-testid="select-\${v.id}" \${v.available ? '' : 'disabled'}>
            \${selectedVehicle && selectedVehicle.id === v.id ? 'Selected' : 'Select'}
          </button>
        \`;
        div.querySelector('button').addEventListener('click', () => {
          selectedVehicle = v;
          renderVehicles();
          updateFarePreview();
        });
        container.appendChild(div);
      });
    }

    async function loadVehicles() {
      const res = await fetch('/api/vehicles');
      const data = await res.json();
      allVehicles = data.vehicles;
      selectedVehicle = allVehicles.find((v) => v.available) || null;
      renderVehicles();
      updateFarePreview();
    }

    document.getElementById('category-filter').addEventListener('change', renderVehicles);
    document.getElementById('available-only').addEventListener('change', renderVehicles);
    document.getElementById('rental-days').addEventListener('input', updateFarePreview);
    document.getElementById('promo-code').addEventListener('input', updateFarePreview);
    document.getElementById('include-insurance').addEventListener('change', updateFarePreview);

    document.getElementById('booking-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const feedback = document.getElementById('booking-feedback');
      feedback.innerHTML = '';
      const payload = {
        vehicleId: selectedVehicle ? selectedVehicle.id : '',
        customerName: document.getElementById('customer-name').value.trim(),
        days: Number(document.getElementById('rental-days').value),
        includeInsurance: document.getElementById('include-insurance').checked,
        promoCode: document.getElementById('promo-code').value.trim()
      };
      const res = await fetch('/api/bookings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      if (!res.ok) {
        feedback.innerHTML = \`<div class="alert alert-error" data-testid="booking-error">\${data.error}</div>\`;
        return;
      }
      feedback.innerHTML = \`<div class="alert alert-success" data-testid="booking-confirmation">Booking Confirmed! ID: <strong>\${data.booking.bookingId}</strong> | Total: <strong>\${formatInr(data.booking.pricing.totalInr)}</strong></div>\`;
    });

    document.getElementById('rag-submit').addEventListener('click', async () => {
      const question = document.getElementById('rag-input').value;
      const resultEl = document.getElementById('rag-result');
      const res = await fetch('/api/rag/query', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ question })
      });
      const data = await res.json();
      if (!res.ok) {
        resultEl.innerHTML = \`<div class="alert alert-error" data-testid="rag-error">\${data.error}</div>\`;
        return;
      }
      const citationsHtml = (data.citations || [])
        .map((c) => \`<div class="citation" data-testid="rag-citation"><strong>\${c.docId}</strong> — \${c.title}</div>\`)
        .join('');
      resultEl.innerHTML = \`
        <div class="alert \${data.blocked ? 'alert-error' : 'alert-success'}" data-testid="rag-answer">\${data.answer}</div>
        \${citationsHtml}
      \`;
    });

    loadVehicles();
  </script>
</body>
</html>`;

export function createServer() {
  return http.createServer(async (req, res) => {
    const reqUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
    const { pathname, searchParams } = reqUrl;

    if (req.method === 'GET' && pathname === '/') {
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(APP_HTML);
      return;
    }

    if (req.method === 'GET' && pathname === '/api/health') {
      sendJson(res, 200, { status: 'ok', service: 'driveflow-qa-sandbox' });
      return;
    }

    if (req.method === 'GET' && pathname === '/api/vehicles') {
      const category = searchParams.get('category');
      const availableParam = searchParams.get('available');
      const vehicles = VEHICLES.filter((v) => {
        if (category && category !== 'ALL' && v.category.toLowerCase() !== category.toLowerCase()) {
          return false;
        }
        if (availableParam === 'true' && !v.available) return false;
        if (availableParam === 'false' && v.available) return false;
        return true;
      });
      sendJson(res, 200, { count: vehicles.length, vehicles });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/bookings') {
      try {
        const body = await readJsonBody(req);
        const vehicle = VEHICLES.find((v) => v.id === body.vehicleId);
        if (!vehicle) {
          sendJson(res, 400, { error: 'Valid vehicleId is required' });
          return;
        }
        if (!vehicle.available) {
          sendJson(res, 409, { error: `Vehicle ${vehicle.name} is currently under maintenance` });
          return;
        }
        const customerName = String(body.customerName || '').trim();
        if (customerName.length < 2) {
          sendJson(res, 400, { error: 'Customer name must be at least 2 characters' });
          return;
        }
        const days = Number(body.days);
        if (!Number.isInteger(days) || days < 1 || days > 30) {
          sendJson(res, 400, { error: 'Rental days must be an integer between 1 and 30' });
          return;
        }

        bookingSeq += 1;
        const bookingId = `BK-${bookingSeq}`;
        const pricing = calculateFare(
          vehicle.dailyRateInr,
          days,
          Boolean(body.includeInsurance),
          body.promoCode
        );
        const booking = {
          bookingId,
          vehicleId: vehicle.id,
          vehicleName: vehicle.name,
          customerName,
          days,
          includeInsurance: Boolean(body.includeInsurance),
          pricing,
          createdAt: new Date().toISOString()
        };
        bookings.set(bookingId, booking);
        sendJson(res, 201, { booking });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    if (req.method === 'GET' && pathname.startsWith('/api/bookings/')) {
      const bookingId = pathname.replace('/api/bookings/', '').trim();
      const found = bookings.get(bookingId);
      if (!found) {
        sendJson(res, 404, { error: `Booking ${bookingId} not found` });
        return;
      }
      sendJson(res, 200, { booking: found });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/auth/token') {
      try {
        const body = await readJsonBody(req);
        const username = String(body.username || '').trim();
        const apiKey = String(body.apiKey || '').trim();
        if (username !== 'qa-automation' || apiKey !== DEMO_API_KEY) {
          sendJson(res, 401, { error: 'Invalid credentials' });
          return;
        }
        const token = `dfqa_${crypto.randomBytes(16).toString('hex')}`;
        activeTokens.add(token);
        sendJson(res, 200, {
          token,
          tokenType: 'Bearer',
          expiresInSec: 900,
          scope: 'bookings:write'
        });
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    if (req.method === 'DELETE' && pathname.startsWith('/api/bookings/')) {
      const token = extractBearerToken(req);
      if (!token || !activeTokens.has(token)) {
        sendJson(res, 401, { error: 'Valid Bearer token required' });
        return;
      }
      const bookingId = pathname.replace('/api/bookings/', '').trim();
      if (!bookings.has(bookingId)) {
        sendJson(res, 404, { error: `Booking ${bookingId} not found` });
        return;
      }
      bookings.delete(bookingId);
      sendJson(res, 200, { deleted: true, bookingId });
      return;
    }

    if (req.method === 'POST' && pathname === '/api/rag/query') {
      try {
        const body = await readJsonBody(req);
        const result = evaluateRagQuery(body.question);
        sendJson(res, result.status, result.body);
      } catch (err) {
        sendJson(res, 400, { error: err instanceof Error ? err.message : 'Invalid request' });
      }
      return;
    }

    sendJson(res, 404, { error: 'Endpoint not found' });
  });
}

if (process.argv[1] && process.argv[1].endsWith('server.mjs')) {
  const server = createServer();
  server.listen(PORT, HOST, () => {
    console.log(`DriveFlow QA Sandbox listening at http://${HOST}:${PORT}`);
  });
}
