import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { Readable } from 'node:stream';
import { createAppServer } from '../server.js';
import { getMemberBalance, getOpenSlots } from '../src/engine.js';

function invokeServer(server, method, url, body = null) {
  return new Promise((resolve, reject) => {
    const payload = body !== null ? JSON.stringify(body) : '';
    const req = Readable.from(payload ? [Buffer.from(payload, 'utf8')] : []);
    req.method = method;
    req.url = url;
    req.headers = body !== null ? { 'content-type': 'application/json' } : {};

    let statusCode = 200;
    const headers = {};
    const chunks = [];
    const res = {
      writeHead(code, hdrs = {}) {
        statusCode = code;
        Object.assign(headers, hdrs);
      },
      setHeader(k, v) {
        headers[k.toLowerCase()] = v;
      },
      write(chunk) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
      },
      end(chunk) {
        if (chunk) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
        const text = Buffer.concat(chunks).toString('utf8');
        let json = null;
        try {
          json = JSON.parse(text);
        } catch {
          json = null;
        }
        resolve({ status: statusCode, headers, text, json });
      },
      on() {},
      once() {},
      emit() {},
    };

    try {
      server.emit('request', req, res);
    } catch (err) {
      reject(err);
    }
  });
}

test('Backend API handles full lifecycle and persists to disk', async () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'skillswap-test-'));
  const dbPath = path.join(tmpDir, 'db.json');
  const server = createAppServer({ dbPath });

  try {
    // 1. Initial GET /api/state
    const stateRes = await invokeServer(server, 'GET', '/api/state');
    assert.equal(stateRes.status, 200);
    assert.equal(stateRes.json.ok, true);
    assert.ok(stateRes.json.state.offers.length >= 12);
    assert.equal(fs.existsSync(dbPath), true);

    // 2. Book a valid session
    const off3 = stateRes.json.state.offers.find((o) => o.id === 'OFF-3');
    const slot = getOpenSlots(off3, Date.now())[0];
    const bookRes = await invokeServer(server, 'POST', '/api/bookings', {
      learnerId: 'MEM-1',
      offerId: 'OFF-3',
      slotId: slot.id,
    });
    assert.equal(bookRes.status, 201);
    assert.equal(bookRes.json.ok, true);
    assert.equal(getMemberBalance(bookRes.json.state, 'MEM-1'), 7);

    // 3. Server rejects booking own offer with 400
    const off1 = stateRes.json.state.offers.find((o) => o.id === 'OFF-1');
    const ownRes = await invokeServer(server, 'POST', '/api/bookings', {
      learnerId: 'MEM-1',
      offerId: 'OFF-1',
      slotId: off1.slots[0].id,
    });
    assert.equal(ownRes.status, 400);
    assert.equal(ownRes.json.ok, false);
    assert.match(ownRes.json.error, /own skill offer/i);

    // 4. Cancel the booking
    const cancelRes = await invokeServer(
      server,
      'POST',
      `/api/bookings/${bookRes.json.booking.id}/cancel`,
      { learnerId: 'MEM-1' }
    );
    assert.equal(cancelRes.status, 200);
    assert.equal(cancelRes.json.ok, true);
    assert.equal(getMemberBalance(cancelRes.json.state, 'MEM-1'), 10);

    // 5. Complete pre-seeded BK-1000 as mentor MEM-2, then rate as MEM-3
    const compRes = await invokeServer(server, 'POST', '/api/bookings/BK-1000/complete', {
      mentorId: 'MEM-2',
    });
    assert.equal(compRes.status, 200);
    assert.equal(getMemberBalance(compRes.json.state, 'MEM-2'), 12);

    const rateRes = await invokeServer(server, 'POST', '/api/bookings/BK-1000/rate', {
      learnerId: 'MEM-3',
      score: 5,
      comment: 'Great!',
    });
    assert.equal(rateRes.status, 200);

    // 6. Create offer validation & success
    const badOfferRes = await invokeServer(server, 'POST', '/api/offers', {
      mentorId: 'MEM-1',
      title: 'No Slots Offer',
      category: 'Programming',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slotTimes: [],
    });
    assert.equal(badOfferRes.status, 400);

    const goodOfferRes = await invokeServer(server, 'POST', '/api/offers', {
      mentorId: 'MEM-1',
      title: 'Node HTTP APIs',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      slotTimes: [new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()],
    });
    assert.equal(goodOfferRes.status, 201);

    // 7. Disallow direct static access to /data/db.json
    const secretRes = await invokeServer(server, 'GET', '/data/db.json');
    assert.equal(secretRes.status, 403);

    // 8. Reset restores initial state
    const resetRes = await invokeServer(server, 'POST', '/api/reset', {});
    assert.equal(resetRes.status, 200);
    assert.equal(getMemberBalance(resetRes.json.state, 'MEM-2'), 10);
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
