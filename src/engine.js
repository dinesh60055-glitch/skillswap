export const STARTING_CREDITS = 10;
export const MAX_ACTIVE_BOOKINGS = 3;
export const TWO_HOURS_MS = 2 * 60 * 60 * 1000;
export const LEVELS = ['Beginner', 'Intermediate', 'Advanced'];
export const DURATIONS = [30, 60];
export const CATEGORIES = [
  'Programming',
  'Design',
  'Languages',
  'Music',
  'Academics',
  'Career & Writing',
];

function cloneState(state) {
  return structuredClone(state);
}

export function getMemberById(state, memberId) {
  return state.members.find((m) => m.id === memberId) || null;
}

export function getMemberBalance(state, memberId) {
  const ledgerSum = state.ledger
    .filter((entry) => entry.memberId === memberId)
    .reduce((sum, entry) => sum + entry.amount, 0);
  return STARTING_CREDITS + ledgerSum;
}

export function getMemberLedger(state, memberId) {
  return state.ledger
    .filter((entry) => entry.memberId === memberId)
    .slice()
    .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());
}

export function getOfferAverageRating(offer) {
  if (!offer.ratings || offer.ratings.length === 0) return 0;
  const total = offer.ratings.reduce((sum, r) => sum + r.score, 0);
  return Math.round((total / offer.ratings.length) * 10) / 10;
}

export function getOpenSlots(offer, now = Date.now()) {
  return offer.slots
    .filter((slot) => slot.bookedByBookingId === null && new Date(slot.startTime).getTime() > now)
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());
}

export function filterAndSortOffers(
  state,
  { query = '', category = 'All', level = 'All', sortBy = 'rating-desc' } = {},
  now = Date.now()
) {
  const q = query.trim().toLowerCase();

  const filtered = state.offers.filter((offer) => {
    if (category !== 'All' && offer.category !== category) return false;
    if (level !== 'All' && offer.level !== level) return false;
    if (q) {
      const mentor = getMemberById(state, offer.mentorId);
      const mentorName = (mentor ? mentor.name : offer.mentorName || '').toLowerCase();
      const titleMatch = offer.title.toLowerCase().includes(q);
      const mentorMatch = mentorName.includes(q);
      if (!titleMatch && !mentorMatch) return false;
    }
    return true;
  });

  return filtered.slice().sort((a, b) => {
    if (sortBy === 'cost-asc') {
      return a.creditCost - b.creditCost || getOfferAverageRating(b) - getOfferAverageRating(a);
    }
    if (sortBy === 'cost-desc') {
      return b.creditCost - a.creditCost || getOfferAverageRating(b) - getOfferAverageRating(a);
    }
    if (sortBy === 'slots-desc') {
      return getOpenSlots(b, now).length - getOpenSlots(a, now).length;
    }
    // default: rating-desc
    const ratingDiff = getOfferAverageRating(b) - getOfferAverageRating(a);
    if (ratingDiff !== 0) return ratingDiff;
    return (b.ratings?.length || 0) - (a.ratings?.length || 0);
  });
}

export function bookSession(state, { learnerId, offerId, slotId }, now = Date.now()) {
  const learner = getMemberById(state, learnerId);
  if (!learner) {
    return { ok: false, error: 'Selected member does not exist.' };
  }

  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) {
    return { ok: false, error: 'Skill offer not found.' };
  }

  // Block 5: Cannot book own offer
  if (offer.mentorId === learnerId) {
    return { ok: false, error: 'You cannot book your own skill offer.' };
  }

  const slot = offer.slots.find((s) => s.id === slotId);
  if (!slot) {
    return { ok: false, error: 'Selected time slot not found.' };
  }

  // Block 2: Slot already taken or in the past
  if (slot.bookedByBookingId !== null) {
    return { ok: false, error: 'Slot unavailable: this time slot is already taken.' };
  }

  const slotStartMs = new Date(slot.startTime).getTime();
  if (Number.isNaN(slotStartMs) || slotStartMs <= now) {
    return { ok: false, error: 'Slot unavailable: this time slot is in the past.' };
  }

  // Block 3: Maximum 3 active bookings per learner
  const activeLearnerBookings = state.bookings.filter(
    (b) => b.learnerId === learnerId && b.status === 'Booked'
  );
  if (activeLearnerBookings.length >= MAX_ACTIVE_BOOKINGS) {
    return {
      ok: false,
      error: `Booking limit reached: you already have ${MAX_ACTIVE_BOOKINGS} active bookings.`,
    };
  }

  // Block 4: Overlapping session time
  const slotEndMs = slotStartMs + offer.duration * 60 * 1000;
  const overlapping = activeLearnerBookings.find((b) => {
    const bStartMs = new Date(b.startTime).getTime();
    const bEndMs = bStartMs + b.duration * 60 * 1000;
    return bStartMs < slotEndMs && slotStartMs < bEndMs;
  });
  if (overlapping) {
    return {
      ok: false,
      error: `Time overlap: conflicts with your existing booking "${overlapping.skillTitle}" (${overlapping.id}).`,
    };
  }

  // Block 1: Not enough credits
  const balance = getMemberBalance(state, learnerId);
  if (balance < offer.creditCost) {
    return {
      ok: false,
      error: `Not enough credits: this session costs ${offer.creditCost} credits, but your balance is ${balance}.`,
    };
  }

  const mentor = getMemberById(state, offer.mentorId);
  const mentorName = mentor ? mentor.name : offer.mentorName;

  const nextState = cloneState(state);
  const bookingId = `BK-${nextState.nextBookingNum}`;
  nextState.nextBookingNum += 1;

  const txId = `TX-${nextState.nextTxNum}`;
  nextState.nextTxNum += 1;

  const booking = {
    id: bookingId,
    offerId: offer.id,
    slotId: slot.id,
    skillTitle: offer.title,
    category: offer.category,
    mentorId: offer.mentorId,
    mentorName,
    learnerId,
    learnerName: learner.name,
    startTime: slot.startTime,
    duration: offer.duration,
    creditCost: offer.creditCost,
    status: 'Booked',
    bookedAt: new Date(now).toISOString(),
    cancelledAt: null,
    completedAt: null,
    refundAmount: null,
    rating: null,
  };

  nextState.bookings.push(booking);

  const nextOffer = nextState.offers.find((o) => o.id === offerId);
  const nextSlot = nextOffer.slots.find((s) => s.id === slotId);
  nextSlot.bookedByBookingId = bookingId;

  nextState.ledger.push({
    id: txId,
    memberId: learnerId,
    type: 'booking',
    amount: -offer.creditCost,
    bookingId,
    skillTitle: offer.title,
    timestamp: new Date(now).toISOString(),
    note: `Booked with ${mentorName}`,
  });

  return { ok: true, state: nextState, booking };
}

export function cancelSession(state, { learnerId, bookingId }, now = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }
  if (booking.learnerId !== learnerId) {
    return { ok: false, error: 'You can only cancel your own bookings.' };
  }
  if (booking.status !== 'Booked') {
    return {
      ok: false,
      error: `Cannot cancel: session is already ${booking.status}.`,
    };
  }

  const startMs = new Date(booking.startTime).getTime();
  const msUntilStart = startMs - now;
  const isFullRefund = msUntilStart >= TWO_HOURS_MS;
  const refundAmount = isFullRefund
    ? booking.creditCost
    : Math.floor(booking.creditCost * 0.5);

  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId);
  nextBooking.status = 'Cancelled';
  nextBooking.cancelledAt = new Date(now).toISOString();
  nextBooking.refundAmount = refundAmount;

  // Release the slot
  const nextOffer = nextState.offers.find((o) => o.id === booking.offerId);
  if (nextOffer) {
    const nextSlot = nextOffer.slots.find((s) => s.id === booking.slotId);
    if (nextSlot && nextSlot.bookedByBookingId === bookingId) {
      nextSlot.bookedByBookingId = null;
    }
  }

  const txId = `TX-${nextState.nextTxNum}`;
  nextState.nextTxNum += 1;

  nextState.ledger.push({
    id: txId,
    memberId: learnerId,
    type: 'refund',
    amount: refundAmount,
    bookingId,
    skillTitle: booking.skillTitle,
    timestamp: new Date(now).toISOString(),
    note: isFullRefund
      ? 'Full refund (>= 2h before start)'
      : '50% refund (< 2h before start, rounded down)',
  });

  return { ok: true, state: nextState, refundAmount, isFullRefund };
}

export function completeSession(state, { mentorId, bookingId }, now = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }
  if (booking.mentorId !== mentorId) {
    return { ok: false, error: 'Only the mentor of this offer can complete the session.' };
  }
  if (booking.status === 'Cancelled') {
    return { ok: false, error: 'Cannot complete a Cancelled session.' };
  }
  if (booking.status === 'Completed') {
    return { ok: false, error: 'This session is already marked as Completed.' };
  }

  const startMs = new Date(booking.startTime).getTime();
  if (now < startMs) {
    return {
      ok: false,
      error: 'Cannot complete yet: a session can only be marked Completed after its start time.',
    };
  }

  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId);
  nextBooking.status = 'Completed';
  nextBooking.completedAt = new Date(now).toISOString();

  const txId = `TX-${nextState.nextTxNum}`;
  nextState.nextTxNum += 1;

  nextState.ledger.push({
    id: txId,
    memberId: mentorId,
    type: 'earning',
    amount: booking.creditCost,
    bookingId,
    skillTitle: booking.skillTitle,
    timestamp: new Date(now).toISOString(),
    note: `Earned from ${booking.learnerName}`,
  });

  return { ok: true, state: nextState };
}

export function rateSession(state, { learnerId, bookingId, score, comment = '' }, now = Date.now()) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) {
    return { ok: false, error: 'Booking not found.' };
  }
  if (booking.learnerId !== learnerId) {
    return { ok: false, error: 'You can only rate your own sessions.' };
  }
  if (booking.status !== 'Completed') {
    return { ok: false, error: 'You can only rate a Completed session.' };
  }
  if (booking.rating !== null) {
    return { ok: false, error: 'You have already rated this session.' };
  }

  const numericScore = Number(score);
  if (!Number.isInteger(numericScore) || numericScore < 1 || numericScore > 5) {
    return { ok: false, error: 'Rating must be a whole number between 1 and 5.' };
  }

  const nextState = cloneState(state);
  const nextBooking = nextState.bookings.find((b) => b.id === bookingId);
  nextBooking.rating = numericScore;

  const nextOffer = nextState.offers.find((o) => o.id === booking.offerId);
  if (nextOffer) {
    nextOffer.ratings.push({
      bookingId,
      learnerId,
      score: numericScore,
      comment: String(comment).trim(),
      createdAt: new Date(now).toISOString(),
    });
  }

  return { ok: true, state: nextState };
}

export function createOffer(
  state,
  { mentorId, title, category, level, duration, creditCost, slotTimes },
  now = Date.now()
) {
  const mentor = getMemberById(state, mentorId);
  if (!mentor) {
    return { ok: false, error: 'Mentor member not found.' };
  }

  const cleanTitle = String(title || '').trim();
  if (cleanTitle.length < 3) {
    return { ok: false, error: 'Offer title must be at least 3 characters long.' };
  }

  const cleanCategory = String(category || '').trim();
  if (!cleanCategory) {
    return { ok: false, error: 'Please select a category.' };
  }

  if (!LEVELS.includes(level)) {
    return { ok: false, error: 'Level must be Beginner, Intermediate, or Advanced.' };
  }

  const numDuration = Number(duration);
  if (!DURATIONS.includes(numDuration)) {
    return { ok: false, error: 'Duration must be 30 or 60 minutes.' };
  }

  const numCost = Number(creditCost);
  if (!Number.isInteger(numCost) || numCost < 1 || numCost > 5) {
    return { ok: false, error: 'Credit cost must be an integer between 1 and 5.' };
  }

  if (!Array.isArray(slotTimes) || slotTimes.length === 0) {
    return { ok: false, error: 'Please add at least one time slot.' };
  }

  const parsedSlots = [];
  const seenTimes = new Set();
  for (let i = 0; i < slotTimes.length; i += 1) {
    const raw = slotTimes[i];
    const ms = new Date(raw).getTime();
    if (Number.isNaN(ms)) {
      return { ok: false, error: 'One of the time slots has an invalid date/time.' };
    }
    if (ms <= now) {
      return { ok: false, error: 'All time slots for a new offer must be in the future.' };
    }
    const iso = new Date(ms).toISOString();
    if (seenTimes.has(iso)) {
      return { ok: false, error: 'Duplicate time slots are not allowed.' };
    }
    seenTimes.add(iso);
    parsedSlots.push(iso);
  }

  const nextState = cloneState(state);
  const offerId = `OFF-${nextState.nextOfferNum}`;
  nextState.nextOfferNum += 1;

  const offer = {
    id: offerId,
    mentorId,
    mentorName: mentor.name,
    title: cleanTitle,
    category: cleanCategory,
    level,
    duration: numDuration,
    creditCost: numCost,
    description: `Peer-led ${numDuration}-minute ${level.toLowerCase()} session on ${cleanTitle}.`,
    ratings: [],
    slots: parsedSlots
      .sort((a, b) => new Date(a).getTime() - new Date(b).getTime())
      .map((iso, idx) => ({
        id: `${offerId}-S${idx + 1}`,
        startTime: iso,
        bookedByBookingId: null,
      })),
  };

  nextState.offers.unshift(offer);
  return { ok: true, state: nextState, offer };
}

export function getRecommendedOffers(state, memberId, now = Date.now()) {
  const memberBookings = state.bookings.filter((b) => b.learnerId === memberId);
  const categoryCounts = new Map();
  for (const b of memberBookings) {
    categoryCounts.set(b.category, (categoryCounts.get(b.category) || 0) + 1);
  }
  const bookedOfferIds = new Set(memberBookings.map((b) => b.offerId));

  const candidates = state.offers.filter(
    (offer) =>
      offer.mentorId !== memberId &&
      !bookedOfferIds.has(offer.id) &&
      getOpenSlots(offer, now).length > 0
  );

  if (categoryCounts.size === 0) {
    return candidates
      .slice()
      .sort((a, b) => getOfferAverageRating(b) - getOfferAverageRating(a))
      .slice(0, 3);
  }

  return candidates
    .slice()
    .sort((a, b) => {
      const catScoreA = categoryCounts.get(a.category) || 0;
      const catScoreB = categoryCounts.get(b.category) || 0;
      if (catScoreB !== catScoreA) return catScoreB - catScoreA;
      return getOfferAverageRating(b) - getOfferAverageRating(a);
    })
    .slice(0, 3);
}

export function getMentorLeaderboard(state) {
  const completedByMentor = new Map();
  for (const b of state.bookings) {
    if (b.status === 'Completed') {
      completedByMentor.set(b.mentorId, (completedByMentor.get(b.mentorId) || 0) + 1);
    }
  }
  return state.members
    .map((m) => {
      const mentorOffers = state.offers.filter((o) => o.mentorId === m.id);
      const allRatings = mentorOffers.flatMap((o) => o.ratings || []);
      const avgRating =
        allRatings.length > 0
          ? Math.round((allRatings.reduce((s, r) => s + r.score, 0) / allRatings.length) * 10) / 10
          : 0;
      return {
        memberId: m.id,
        name: m.name,
        major: m.major,
        completedCount: completedByMentor.get(m.id) || 0,
        offersCount: mentorOffers.length,
        avgRating,
      };
    })
    .sort((a, b) => b.completedCount - a.completedCount || b.avgRating - a.avgRating);
}
