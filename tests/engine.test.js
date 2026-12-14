import test from 'node:test';
import assert from 'node:assert/strict';
import { createSeedState } from '../src/seed.js';
import {
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  filterAndSortOffers,
  getMemberBalance,
  getOfferAverageRating,
  getOpenSlots,
  rateSession,
} from '../src/engine.js';

const BASE_NOW = new Date('2026-12-14T10:00:00.000Z').getTime();
const HOUR = 60 * 60 * 1000;

test('Seed state has at least 12 offers and balanced initial wallets', () => {
  const state = createSeedState(BASE_NOW);
  assert.ok(state.offers.length >= 12);
  assert.equal(getMemberBalance(state, 'MEM-1'), 10);
  assert.equal(getMemberBalance(state, 'MEM-3'), 8); // 10 - 2 from pre-seeded BK-1000
});

test('Book a 3-credit session with 10 credits updates balance and ledger', () => {
  const state = createSeedState(BASE_NOW);
  // MEM-1 (10 credits) books OFF-3 (Rohan Verma, 3 credits)
  const offer = state.offers.find((o) => o.id === 'OFF-3');
  const slot = getOpenSlots(offer, BASE_NOW)[0];

  const res = bookSession(state, { learnerId: 'MEM-1', offerId: offer.id, slotId: slot.id }, BASE_NOW);
  assert.equal(res.ok, true);
  assert.match(res.booking.id, /^BK-/);
  assert.equal(getMemberBalance(res.state, 'MEM-1'), 7);

  const ledger = res.state.ledger.filter((l) => l.memberId === 'MEM-1');
  assert.equal(ledger.length, 1);
  assert.equal(ledger[0].type, 'booking');
  assert.equal(ledger[0].amount, -3);
  assert.equal(ledger[0].bookingId, res.booking.id);
});

test('Block booking when not enough credits (5-credit session with 4 credits)', () => {
  let state = createSeedState(BASE_NOW);
  // MEM-1 spends 6 credits first (3 + 3) -> 4 credits left
  const off3 = state.offers.find((o) => o.id === 'OFF-3');
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-3', slotId: off3.slots[0].id }, BASE_NOW).state;
  const off12 = state.offers.find((o) => o.id === 'OFF-12');
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-12', slotId: off12.slots[0].id }, BASE_NOW).state;
  assert.equal(getMemberBalance(state, 'MEM-1'), 4);

  const off8 = state.offers.find((o) => o.id === 'OFF-8'); // 5 credits
  const res = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-8', slotId: off8.slots[0].id }, BASE_NOW);
  assert.equal(res.ok, false);
  assert.match(res.error, /Not enough credits/i);
});

test('Block booking own offer', () => {
  const state = createSeedState(BASE_NOW);
  const off1 = state.offers.find((o) => o.id === 'OFF-1'); // mentorId = MEM-1
  const res = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-1', slotId: off1.slots[0].id }, BASE_NOW);
  assert.equal(res.ok, false);
  assert.match(res.error, /own skill offer/i);
});

test('Block booking slot already taken or in the past', () => {
  let state = createSeedState(BASE_NOW);
  const off3 = state.offers.find((o) => o.id === 'OFF-3');
  const slotId = off3.slots[0].id;
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-3', slotId }, BASE_NOW).state;

  // MEM-2 tries to book the same slot
  const takenRes = bookSession(state, { learnerId: 'MEM-2', offerId: 'OFF-3', slotId }, BASE_NOW);
  assert.equal(takenRes.ok, false);
  assert.match(takenRes.error, /already taken/i);

  // Past slot (OFF-2-S0 is -45m)
  const pastRes = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-2', slotId: 'OFF-2-S0' }, BASE_NOW);
  assert.equal(pastRes.ok, false);
});

test('Block booking when learner already has 3 active bookings', () => {
  let state = createSeedState(BASE_NOW);
  // MEM-1 books 3 cheap 1-credit / 2-credit non-overlapping sessions
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-4', slotId: 'OFF-4-S1' }, BASE_NOW).state; // 1 cr
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-6', slotId: 'OFF-6-S1' }, BASE_NOW).state; // 2 cr
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-11', slotId: 'OFF-11-S1' }, BASE_NOW).state; // 2 cr

  const fourth = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-13', slotId: 'OFF-13-S1' }, BASE_NOW);
  assert.equal(fourth.ok, false);
  assert.match(fourth.error, /3 active bookings/i);
});

test('Block booking two sessions at overlapping times', () => {
  let state = createSeedState(BASE_NOW);
  // OFF-3-S1 is +4h (60m) and OFF-10-S1 is +4h (60m)
  state = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-3', slotId: 'OFF-3-S1' }, BASE_NOW).state;
  const overlapRes = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-10', slotId: 'OFF-10-S1' }, BASE_NOW);
  assert.equal(overlapRes.ok, false);
  assert.match(overlapRes.error, /overlap/i);
});

test('Cancellation 2-hour rule: >= 2h full refund, < 2h 50% rounded down, and slot reopens', () => {
  let state = createSeedState(BASE_NOW);
  // Book OFF-3-S1 (+4h, cost 3) -> 4h > 2h -> full refund of 3
  const b1 = bookSession(state, { learnerId: 'MEM-1', offerId: 'OFF-3', slotId: 'OFF-3-S1' }, BASE_NOW);
  state = b1.state;
  assert.equal(getMemberBalance(state, 'MEM-1'), 7);

  const c1 = cancelSession(state, { learnerId: 'MEM-1', bookingId: b1.booking.id }, BASE_NOW);
  assert.equal(c1.ok, true);
  assert.equal(c1.refundAmount, 3);
  assert.equal(c1.isFullRefund, true);
  state = c1.state;
  assert.equal(getMemberBalance(state, 'MEM-1'), 10);
  // Slot reopened
  const off3 = state.offers.find((o) => o.id === 'OFF-3');
  assert.equal(off3.slots.find((s) => s.id === 'OFF-3-S1').bookedByBookingId, null);

  // Now book a 3-credit session 1 hour before start -> 50% of 3 rounded down = 1
  const created = createOffer(
    state,
    {
      mentorId: 'MEM-2',
      title: 'Quick Sketching',
      category: 'Design',
      level: 'Beginner',
      duration: 30,
      creditCost: 3,
      slotTimes: [new Date(BASE_NOW + 1 * HOUR).toISOString()],
    },
    BASE_NOW
  );
  state = created.state;
  const b2 = bookSession(
    state,
    { learnerId: 'MEM-1', offerId: created.offer.id, slotId: created.offer.slots[0].id },
    BASE_NOW
  );
  state = b2.state;
  assert.equal(getMemberBalance(state, 'MEM-1'), 7);

  const c2 = cancelSession(state, { learnerId: 'MEM-1', bookingId: b2.booking.id }, BASE_NOW);
  assert.equal(c2.ok, true);
  assert.equal(c2.refundAmount, 1);
  assert.equal(c2.isFullRefund, false);
  assert.equal(getMemberBalance(c2.state, 'MEM-1'), 8);
});

test('Mentor completion rules: blocked before start, allowed after start, blocked if cancelled', () => {
  let state = createSeedState(BASE_NOW);
  // BK-1000 is pre-seeded at -45m for mentor MEM-2 (Maya), cost 2
  const beforeRes = completeSession(state, { mentorId: 'MEM-2', bookingId: 'BK-1000' }, BASE_NOW - 60 * HOUR);
  assert.equal(beforeRes.ok, false);
  assert.match(beforeRes.error, /after its start time/i);

  const afterRes = completeSession(state, { mentorId: 'MEM-2', bookingId: 'BK-1000' }, BASE_NOW);
  assert.equal(afterRes.ok, true);
  state = afterRes.state;
  assert.equal(getMemberBalance(state, 'MEM-2'), 12); // 10 + 2

  // Cannot cancel a Completed session
  const cancelCompleted = cancelSession(state, { learnerId: 'MEM-3', bookingId: 'BK-1000' }, BASE_NOW);
  assert.equal(cancelCompleted.ok, false);
});

test('Rating a completed session works once and updates offer average rating', () => {
  let state = createSeedState(BASE_NOW);
  state = completeSession(state, { mentorId: 'MEM-2', bookingId: 'BK-1000' }, BASE_NOW).state;

  const r1 = rateSession(state, { learnerId: 'MEM-3', bookingId: 'BK-1000', score: 3, comment: 'Good' }, BASE_NOW);
  assert.equal(r1.ok, true);
  state = r1.state;
  const off2 = state.offers.find((o) => o.id === 'OFF-2');
  // OFF-2 had 1 rating of 5, plus new rating of 3 => average 4.0
  assert.equal(getOfferAverageRating(off2), 4);

  const r2 = rateSession(state, { learnerId: 'MEM-3', bookingId: 'BK-1000', score: 5 }, BASE_NOW);
  assert.equal(r2.ok, false);
  assert.match(r2.error, /already rated/i);
});

test('Create offer rejects empty slots or invalid entries', () => {
  const state = createSeedState(BASE_NOW);
  const noSlots = createOffer(
    state,
    {
      mentorId: 'MEM-1',
      title: 'Test Skill',
      category: 'Programming',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      slotTimes: [],
    },
    BASE_NOW
  );
  assert.equal(noSlots.ok, false);
  assert.match(noSlots.error, /at least one time slot/i);
});

test('Marketplace search, filters and sorting work together', () => {
  const state = createSeedState(BASE_NOW);
  const results = filterAndSortOffers(
    state,
    { query: 'a', category: 'Programming', level: 'Advanced', sortBy: 'cost-asc' },
    BASE_NOW
  );
  assert.ok(results.length >= 2);
  assert.ok(results.every((o) => o.category === 'Programming' && o.level === 'Advanced'));
  for (let i = 1; i < results.length; i += 1) {
    assert.ok(results[i - 1].creditCost <= results[i].creditCost);
  }
});
