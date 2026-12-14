import {
  CATEGORIES,
  LEVELS,
  MAX_ACTIVE_BOOKINGS,
  STARTING_CREDITS,
  TWO_HOURS_MS,
  bookSession,
  cancelSession,
  completeSession,
  createOffer,
  filterAndSortOffers,
  getMemberBalance,
  getMemberById,
  getMemberLedger,
  getMentorLeaderboard,
  getOfferAverageRating,
  getOpenSlots,
  getRecommendedOffers,
  rateSession,
} from './engine.js';
import {
  fetchInitialStateFromBackend,
  loadPrefs,
  loadState,
  postActionToBackend,
  resetDemoState,
  savePrefs,
  saveState,
} from './store.js';

let state = loadState();
let backendConnected = false;
let prefs = loadPrefs();

async function runMutation(endpoint, payload, localFn) {
  if (backendConnected) {
    try {
      return await postActionToBackend(endpoint, payload);
    } catch {
      return { ok: false, error: 'Network error communicating with backend server.' };
    }
  }
  const res = localFn();
  if (res.ok && res.state) {
    saveState(res.state);
  }
  return res;
}
let activeTab = 'marketplace';
let sessionsViewMode = 'list'; // 'list' | 'calendar'

// Marketplace filter state
const filters = {
  query: '',
  category: 'All',
  level: 'All',
  sortBy: 'rating-desc',
};

// Draft slots for Mentor Desk create-offer form
let draftSlots = [];

function pulseWallet() {
  const pill = document.getElementById('wallet-pill');
  if (!pill) return;
  pill.classList.remove('wallet-pulse');
  void pill.offsetWidth;
  pill.classList.add('wallet-pulse');
}

function launchConfetti(anchorEl) {
  const rect = anchorEl
    ? anchorEl.getBoundingClientRect()
    : { left: window.innerWidth / 2, top: window.innerHeight / 3, width: 0, height: 0 };
  const originX = rect.left + rect.width / 2;
  const originY = rect.top + rect.height / 2;
  const colors = ['#4f46e5', '#059669', '#f59e0b', '#ec4899', '#3b82f6'];

  for (let i = 0; i < 18; i += 1) {
    const dot = document.createElement('span');
    dot.className = 'confetti-dot';
    const angle = (Math.PI * 2 * i) / 18 + (Math.random() - 0.5) * 0.3;
    const distance = 45 + Math.random() * 65;
    dot.style.left = `${originX}px`;
    dot.style.top = `${originY}px`;
    dot.style.background = colors[i % colors.length];
    dot.style.setProperty('--tx', `${Math.cos(angle) * distance}px`);
    dot.style.setProperty('--ty', `${Math.sin(angle) * distance - 20}px`);
    dot.style.setProperty('--rot', `${Math.round(Math.random() * 360)}deg`);
    document.body.appendChild(dot);
    setTimeout(() => dot.remove(), 900);
  }
}

const ICONS = {
  user: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="8" r="4" fill="currentColor" fill-opacity="0.22"/><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/></svg>',
  clock: '<svg class="ui-icon" style="color:#0284c7;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" fill-opacity="0.14"/><polyline points="12 6 12 12 16 14"/></svg>',
  calendar: '<svg class="ui-icon" style="color:#10b981;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="3" fill="currentColor" fill-opacity="0.14"/><path d="M16 2v4M8 2v4M3 10h18"/></svg>',
  star: '<svg class="ui-icon" style="color:#f59e0b;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>',
  coin: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="9" fill="currentColor" fill-opacity="0.22"/><path d="M14.5 9.5a3 3 0 0 0-5 2c0 2 5 1 5 3a3 3 0 0 1-5 1.5M12 7v10"/></svg>',
  download: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="7 10 12 15 17 10"/><line x1="12" y1="15" x2="12" y2="3"/></svg>',
  wallet: '<svg class="ui-icon" style="color:#4f46e5;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M19 7V4a1 1 0 0 0-1-1H5a2 2 0 0 0 0 4h15a1 1 0 0 1 1 1v4h-3a2 2 0 0 0 0 4h3a1 1 0 0 0 1-1v-2a1 1 0 0 0-1-1"/><path d="M3 5v14a2 2 0 0 0 2 2h15a1 1 0 0 0 1-1v-4" fill="currentColor" fill-opacity="0.14"/></svg>',
  trophy: '<svg class="ui-icon" style="color:#f59e0b;" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" fill="currentColor" fill-opacity="0.22"/></svg>',
  medal: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="14" r="6" fill="currentColor" fill-opacity="0.24"/><path d="M9 3h6l-1.5 5h-3L9 3z"/></svg>',
  code: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>',
  palette: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="13.5" cy="6.5" r=".5" fill="currentColor"/><circle cx="17.5" cy="10.5" r=".5" fill="currentColor"/><circle cx="8.5" cy="7.5" r=".5" fill="currentColor"/><circle cx="6.5" cy="12.5" r=".5" fill="currentColor"/><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.93 0 1.65-.75 1.65-1.69 0-.44-.18-.84-.44-1.13-.26-.29-.44-.69-.44-1.13a1.64 1.64 0 0 1 1.67-1.67h1.99c3.05 0 5.55-2.5 5.55-5.55C21.97 6.01 17.46 2 12 2Z" fill="currentColor" fill-opacity="0.16"/></svg>',
  globe: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10" fill="currentColor" fill-opacity="0.14"/><path d="M2 12h20"/><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z"/></svg>',
  music: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3" fill="currentColor" fill-opacity="0.25"/><circle cx="18" cy="16" r="3" fill="currentColor" fill-opacity="0.25"/></svg>',
  academics: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1 0-5H20" fill="currentColor" fill-opacity="0.14"/></svg>',
  career: '<svg class="ui-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" fill="currentColor" fill-opacity="0.15"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  sparkle: '<svg class="ui-icon" style="color:#ec4899;" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4L12 2z"/></svg>',
};

const CATEGORY_META = {
  Programming: { cls: 'cat-programming', icon: 'code', cover: './assets/covers/react-hooks.jpg', short: 'Code' },
  Design: { cls: 'cat-design', icon: 'palette', cover: './assets/covers/figma-design.jpg', short: 'Design' },
  Languages: { cls: 'cat-languages', icon: 'globe', cover: './assets/covers/spanish-language.jpg', short: 'Lang' },
  Music: { cls: 'cat-music', icon: 'music', cover: './assets/covers/acoustic-guitar.jpg', short: 'Music' },
  Academics: { cls: 'cat-academics', icon: 'academics', cover: './assets/covers/calculus-math.jpg', short: 'Math' },
  'Career & Writing': { cls: 'cat-career', icon: 'career', cover: './assets/covers/resume-career.jpg', short: 'Career' },
};

const OFFER_COVERS = {
  'OFF-1': './assets/covers/react-hooks.jpg',
  'OFF-2': './assets/covers/figma-design.jpg',
  'OFF-3': './assets/covers/calculus-math.jpg',
  'OFF-4': './assets/covers/spanish-language.jpg',
  'OFF-5': './assets/covers/python-data.jpg',
  'OFF-6': './assets/covers/acoustic-guitar.jpg',
  'OFF-7': './assets/covers/git-workflow.jpg',
  'OFF-8': './assets/covers/portfolio-critique.jpg',
  'OFF-9': './assets/covers/resume-career.jpg',
  'OFF-10': './assets/covers/css-grid.jpg',
  'OFF-11': './assets/covers/essay-writing.jpg',
  'OFF-12': './assets/covers/probability-bayes.jpg',
  'OFF-13': './assets/covers/sql-database.jpg',
  'OFF-14': './assets/covers/system-design.jpg',
};

function getOfferCover(offer) {
  return OFFER_COVERS[offer.id] || getCategoryMeta(offer.category).cover;
}

function getCategoryMeta(category) {
  return (
    CATEGORY_META[category] || {
      cls: 'cat-programming',
      icon: 'academics',
      cover: './assets/covers/react-hooks.jpg',
      short: 'Skill',
    }
  );
}

function getLevelPillClass(level) {
  if (level === 'Beginner') return 'pill-beginner';
  if (level === 'Intermediate') return 'pill-intermediate';
  return 'pill-advanced';
}

function uiIcon(name) {
  return ICONS[name] || '';
}

function userChip(name, strong = true) {
  const member = state.members.find((m) => m.name === name);
  const bg = member?.avatarColor || '#4f46e5';
  return `<span class="user-chip"><span class="user-chip-icon" style="background:${bg};color:#ffffff;">${ICONS.user}</span>${
    strong ? `<strong>${escapeHtml(name)}</strong>` : escapeHtml(name)
  }</span>`;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatDateTime(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function formatDateOnly(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

function toLocalDatetimeInputValue(ms) {
  const d = new Date(ms);
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function showToast(type, message) {
  const container = document.getElementById('toast-container');
  const el = document.createElement('div');
  el.className = `alert ${type === 'error' ? 'alert-error' : 'alert-success'}`;
  el.innerHTML = `
    <span>${escapeHtml(message)}</span>
    <button type="button" class="btn btn-ghost btn-sm" aria-label="Dismiss">✕</button>
  `;
  el.querySelector('button').addEventListener('click', () => el.remove());
  container.prepend(el);
  setTimeout(() => {
    if (el.isConnected) el.remove();
  }, 7000);
}

function applyTheme() {
  document.documentElement.setAttribute('data-theme', prefs.theme);
  document.documentElement.setAttribute('data-palette', prefs.palette || 'ocean');
  const btn = document.getElementById('theme-toggle');
  if (btn) btn.textContent = prefs.theme === 'dark' ? '☀️' : '🌙';
  document.querySelectorAll('.swatch-btn').forEach((sw) => {
    sw.classList.toggle('active', sw.dataset.palette === (prefs.palette || 'ocean'));
  });
}

function renderHeader() {
  const memberSelect = document.getElementById('member-select');
  memberSelect.innerHTML = state.members
    .map((m) => {
      const bal = getMemberBalance(state, m.id);
      return `<option value="${escapeHtml(m.id)}" ${m.id === prefs.currentMemberId ? 'selected' : ''}>
        ${escapeHtml(m.name)} (${bal} cr)
      </option>`;
    })
    .join('');

  const activeMember = getMemberById(state, prefs.currentMemberId);
  const avatarEl = document.getElementById('member-avatar');
  if (avatarEl && activeMember) {
    avatarEl.style.background = activeMember.avatarColor || 'var(--primary)';
    avatarEl.title = activeMember.name;
  }

  const balance = getMemberBalance(state, prefs.currentMemberId);
  document.getElementById('header-balance').textContent = `${balance} credit${balance === 1 ? '' : 's'}`;
  document.getElementById('roll-number-text').textContent = prefs.rollNumber;

  // Update tab badges
  const now = Date.now();
  const activeLearnerCount = state.bookings.filter(
    (b) => b.learnerId === prefs.currentMemberId && b.status === 'Booked'
  ).length;
  const mentorBookedCount = state.bookings.filter(
    (b) => b.mentorId === prefs.currentMemberId && b.status === 'Booked'
  ).length;

  document.getElementById('badge-marketplace').textContent = String(state.offers.length);
  document.getElementById('badge-wallet').textContent = `${balance} cr`;
  document.getElementById('badge-sessions').textContent = `${activeLearnerCount}/${MAX_ACTIVE_BOOKINGS}`;
  document.getElementById('badge-mentor').textContent = String(mentorBookedCount);

  document.querySelectorAll('.nav-tab, .rail-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === activeTab);
  });

  const railSessionsDot = document.getElementById('rail-badge-sessions');
  if (railSessionsDot) railSessionsDot.classList.toggle('hidden', activeLearnerCount === 0);
  const railMentorDot = document.getElementById('rail-badge-mentor');
  if (railMentorDot) railMentorDot.classList.toggle('hidden', mentorBookedCount === 0);

  // Update open slots badge helper
  void now;
}

function renderOfferCard(offer, now, idx = 0) {
  const openSlots = getOpenSlots(offer, now);
  const isOwn = offer.mentorId === prefs.currentMemberId;
  const isFull = openSlots.length === 0;
  const avg = getOfferAverageRating(offer);
  const ratingText = offer.ratings.length > 0 ? `${avg.toFixed(1)} (${offer.ratings.length})` : 'New (no ratings)';

  let actionHtml = '';
  if (isOwn) {
    actionHtml = `<button type="button" class="btn btn-outline btn-sm" disabled title="You cannot book your own offer">Your Offer</button>`;
  } else if (isFull) {
    actionHtml = `<button type="button" class="btn btn-outline btn-sm" disabled>Fully Booked</button>`;
  } else {
    actionHtml = `<button type="button" class="btn btn-primary btn-sm book-offer-btn" data-offer-id="${escapeHtml(offer.id)}">Book Session</button>`;
  }

  const cat = getCategoryMeta(offer.category);
  const coverUrl = getOfferCover(offer);
  const numTag = `#${String(idx + 1).padStart(2, '0')}`;

  return `
    <article class="card offer-card ${cat.cls}">
      <div class="offer-cover-wrap">
        <img class="offer-cover-img" src="${escapeHtml(coverUrl)}" alt="${escapeHtml(offer.title)} cover" loading="lazy" />
        <div class="offer-cover-overlay"></div>
        <div class="offer-cover-badges">
          <div class="pill-row">
            <span class="pill pill-cat">${uiIcon(cat.icon)} ${escapeHtml(offer.category)}</span>
            <span class="pill ${getLevelPillClass(offer.level)}">${escapeHtml(offer.level)}</span>
            ${isFull ? '<span class="pill pill-danger" style="background:rgba(254,242,242,0.95);color:#b91c1c;">Fully Booked</span>' : ''}
          </div>
          <span class="cost-badge">${uiIcon('coin')} ${offer.creditCost} credit${offer.creditCost === 1 ? '' : 's'}</span>
        </div>
        <span class="offer-index-tag">${numTag}</span>
      </div>
      <h3 class="offer-title">${escapeHtml(offer.title)}</h3>
      <p class="offer-desc">${escapeHtml(offer.description || '')}</p>
      <div class="offer-meta">
        <div class="inline-meta">${userChip(offer.mentorName)}</div>
        <div class="inline-meta">${uiIcon('clock')} <strong>${offer.duration} min</strong></div>
        <div class="inline-meta">${uiIcon('star')} <strong>${escapeHtml(ratingText)}</strong></div>
        <div class="inline-meta">${uiIcon('calendar')} <strong>${openSlots.length} open</strong></div>
      </div>
      <div class="offer-footer">
        <span class="pill">${isOwn ? 'You are the mentor' : isFull ? '0 slots left' : `Next: ${formatDateOnly(openSlots[0].startTime)}`}</span>
        ${actionHtml}
      </div>
    </article>
  `;
}

function renderMarketplace(root) {
  const now = Date.now();
  const filtered = filterAndSortOffers(state, filters, now);
  const recommended = getRecommendedOffers(state, prefs.currentMemberId, now);
  const balance = getMemberBalance(state, prefs.currentMemberId);
  const activeLearnerCount = state.bookings.filter(
    (b) => b.learnerId === prefs.currentMemberId && b.status === 'Booked'
  ).length;
  const totalOpenSlots = state.offers.reduce((sum, o) => sum + getOpenSlots(o, now).length, 0);

  const categoryPulse = CATEGORIES.map((catName) => {
    const meta = getCategoryMeta(catName);
    const catOffers = state.offers.filter((o) => o.category === catName);
    const openCount = catOffers.reduce((s, o) => s + getOpenSlots(o, now).length, 0);
    const pct = Math.min(92, Math.max(22, openCount * 11));
    const dots = Math.min(8, Math.max(1, openCount));
    return { catName, meta, openCount, pct, dots };
  });

  const heroBannerHtml = `
    <section class="dribbble-hero" aria-label="SkillSwap Hero">
      <div>
        <div class="hero-eyebrow">${uiIcon('sparkle')} Peer Skill Exchange · Zero Money</div>
        <h2 class="hero-headline">
          Learn real skills &amp; pay with <span class="highlight">Time Credits</span>
        </h2>
        <p class="hero-copy">
          Teach what you know for an hour, earn time credits, and book 1-on-1 peer sessions in coding, design, languages, music, and math.
        </p>
        <div class="hero-cta-row">
          <button type="button" id="hero-explore-btn" class="btn btn-lime">Explore ${state.offers.length} Skills →</button>
          <button type="button" id="hero-mentor-btn" class="btn btn-outline">Open Mentor Desk</button>
        </div>
      </div>
      <div class="hero-visual-panel">
        <div class="hero-stamp" aria-hidden="true">SKILLSWAP<br/>10 CREDITS<br/>PEER HUB</div>
        <div class="swap-pair">
          <div class="swap-mini-card">
            <img src="./assets/covers/react-hooks.jpg" alt="Learn Coding" />
            <div class="swap-mini-overlay">
              <span class="swap-mini-tag" style="color:#93c5fd;">Learn</span>
              <span class="swap-mini-name">React &amp; Python</span>
            </div>
          </div>
          <div class="swap-arrow-badge" aria-hidden="true">⇄</div>
          <div class="swap-mini-card">
            <img src="./assets/covers/figma-design.jpg" alt="Teach Design" />
            <div class="swap-mini-overlay">
              <span class="swap-mini-tag" style="color:#38bdf8;">Teach</span>
              <span class="swap-mini-name">Figma &amp; Guitar</span>
            </div>
          </div>
        </div>
      </div>
    </section>

    <div class="marquee-strip" aria-hidden="true">
      <div class="marquee-track">
        <span>PROGRAMMING</span><span>•</span>
        <span>FIGMA &amp; DESIGN</span><span>•</span>
        <span>SPANISH</span><span>•</span>
        <span>ACOUSTIC GUITAR</span><span>•</span>
        <span>CALCULUS &amp; BAYES</span><span>•</span>
        <span>10 STARTING CREDITS</span><span>•</span>
        <span>2-HOUR CANCEL RULE</span><span>•</span>
        <span>PROGRAMMING</span><span>•</span>
        <span>FIGMA &amp; DESIGN</span><span>•</span>
        <span>SPANISH</span><span>•</span>
        <span>ACOUSTIC GUITAR</span><span>•</span>
        <span>CALCULUS &amp; BAYES</span><span>•</span>
        <span>10 STARTING CREDITS</span><span>•</span>
        <span>2-HOUR CANCEL RULE</span>
      </div>
    </div>
  `;

  const overviewHtml = `
    ${heroBannerHtml}
    <div class="section-header" style="margin-bottom:12px;">
      <div>
        <h2 class="section-title" style="font-size:1.5rem;">Overview &amp; Skill Marketplace</h2>
        <p class="section-subtitle">Teach one hour, learn one hour — every time credit accounted for.</p>
      </div>
      <span class="pill pill-primary">Showing ${filtered.length} of ${state.offers.length} offers</span>
    </div>

    <div class="quick-pills-row" aria-label="Quick Category Filters">
      <button type="button" class="quick-pill-btn ${filters.category === 'All' ? 'active' : ''}" data-quick-cat="All">All Skills</button>
      ${CATEGORIES.map((c) => {
        const meta = getCategoryMeta(c);
        return `<button type="button" class="quick-pill-btn ${filters.category === c ? 'active' : ''}" data-quick-cat="${escapeHtml(c)}">
          ${uiIcon(meta.icon)} ${escapeHtml(c)}
        </button>`;
      }).join('')}
    </div>

    <section class="overview-bento" aria-label="Platform Overview">
      <div class="bento-hero">
        <div class="bento-hero-top">
          <span style="font-weight:700;">Time-Credit Balance</span>
          <span class="bento-tag">Active: ${activeLearnerCount}/${MAX_ACTIVE_BOOKINGS}</span>
        </div>
        <div>
          <div class="bento-big-num">${balance} <span style="font-size:1.1rem;font-weight:600;opacity:0.85;">credits</span></div>
          <div style="font-size:0.78rem;opacity:0.82;margin-top:4px;">10 starting credits · Ledger verified</div>
        </div>
        <div class="slider-bars" aria-hidden="true">
          ${categoryPulse
            .map(
              (cp) => `
            <div class="slider-col">
              <div class="slider-track">
                <div class="slider-fill" style="height:${cp.pct}%;"></div>
              </div>
              <span class="slider-lbl">${escapeHtml(cp.meta.short)}</span>
            </div>
          `
            )
            .join('')}
        </div>
      </div>

      <div class="bento-swap">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <strong style="font-size:0.95rem;">Swap Skills · Unlock Potential</strong>
          <span class="pill pill-primary">30 / 60 min</span>
        </div>
        <div class="swap-pair">
          <div class="swap-mini-card">
            <img src="./assets/covers/react-hooks.jpg" alt="Learn Coding" />
            <div class="swap-mini-overlay">
              <span class="swap-mini-tag" style="color:#93c5fd;">Learn</span>
              <span class="swap-mini-name">Coding &amp; Data</span>
            </div>
          </div>
          <div class="swap-arrow-badge" aria-hidden="true">⇄</div>
          <div class="swap-mini-card">
            <img src="./assets/covers/figma-design.jpg" alt="Teach Design" />
            <div class="swap-mini-overlay">
              <span class="swap-mini-tag" style="color:#f9a8d4;">Teach</span>
              <span class="swap-mini-name">Design &amp; Music</span>
            </div>
          </div>
        </div>
        <div class="how-steps">
          <div class="how-step"><strong>1. Pick Member</strong>Test learner &amp; mentor</div>
          <div class="how-step"><strong>2. Book Slot</strong>Instant credit lock</div>
          <div class="how-step"><strong>3. Teach &amp; Earn</strong>Complete to credit</div>
        </div>
      </div>

      <div class="bento-dark">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:0.86rem;color:#94a3b8;font-weight:600;">Open Time Slots</span>
          <span class="live-pill">Live</span>
        </div>
        <div>
          <div class="bento-big-num">${totalOpenSlots}</div>
          <div style="font-size:0.78rem;color:#94a3b8;margin-top:3px;">Across ${state.offers.length} peer offers</div>
        </div>
        <div class="pulse-list">
          ${categoryPulse
            .map(
              (cp) => `
            <button type="button" class="pulse-row" data-quick-cat="${escapeHtml(cp.catName)}">
              <span>${escapeHtml(cp.catName)}</span>
              <span class="pulse-dots" aria-hidden="true">
                ${Array.from({ length: cp.dots }, () => '<span class="pulse-dot"></span>').join('')}
              </span>
              <span style="font-weight:700;color:#ffffff;">${cp.openCount}</span>
            </button>
          `
            )
            .join('')}
        </div>
      </div>
    </section>
  `;

  const recHtml =
    recommended.length > 0
      ? `
      <section class="rec-strip" aria-label="Recommended for you">
        <h3 class="rec-title">${uiIcon('sparkle')} Recommended for You</h3>
        <div class="rec-grid">
          ${recommended
            .map((o) => {
              const cat = getCategoryMeta(o.category);
              return `
            <div class="rec-item ${cat.cls}" style="border-left:3px solid var(--cat-color);">
              <div style="display:flex;align-items:center;gap:10px;min-width:0;">
                <img class="rec-thumb" src="${escapeHtml(getOfferCover(o))}" alt="${escapeHtml(o.category)}" />
                <div style="min-width:0;">
                  <div style="font-weight:700;font-size:0.88rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(o.title)}</div>
                  <div style="font-size:0.78rem;color:var(--text-muted);display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
                    <span>${o.creditCost} cr</span>
                    ${userChip(o.mentorName, false)}
                  </div>
                </div>
              </div>
              <button type="button" class="btn btn-primary btn-sm book-offer-btn" data-offer-id="${escapeHtml(o.id)}">Book</button>
            </div>
          `;
            })
            .join('')}
        </div>
      </section>
    `
      : '';

  root.innerHTML = `
    ${overviewHtml}
    ${recHtml}

    <div class="filters-bar">
      <div class="filter-field">
        <label for="search-input">Search skill or mentor</label>
        <input id="search-input" type="search" class="text-input" placeholder="e.g. React, Maya, Spanish..." value="${escapeHtml(filters.query)}" />
      </div>
      <div class="filter-field">
        <label for="category-filter">Category</label>
        <select id="category-filter" class="select-input">
          <option value="All" ${filters.category === 'All' ? 'selected' : ''}>All Categories</option>
          ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}" ${filters.category === c ? 'selected' : ''}>${escapeHtml(c)}</option>`).join('')}
        </select>
      </div>
      <div class="filter-field">
        <label for="level-filter">Level</label>
        <select id="level-filter" class="select-input">
          <option value="All" ${filters.level === 'All' ? 'selected' : ''}>All Levels</option>
          ${LEVELS.map((l) => `<option value="${escapeHtml(l)}" ${filters.level === l ? 'selected' : ''}>${escapeHtml(l)}</option>`).join('')}
        </select>
      </div>
      <div class="filter-field">
        <label for="sort-select">Sort By</label>
        <select id="sort-select" class="select-input">
          <option value="rating-desc" ${filters.sortBy === 'rating-desc' ? 'selected' : ''}>Rating: High to Low</option>
          <option value="cost-asc" ${filters.sortBy === 'cost-asc' ? 'selected' : ''}>Credit Cost: Low to High</option>
          <option value="cost-desc" ${filters.sortBy === 'cost-desc' ? 'selected' : ''}>Credit Cost: High to Low</option>
          <option value="slots-desc" ${filters.sortBy === 'slots-desc' ? 'selected' : ''}>Most Open Slots</option>
        </select>
      </div>
    </div>

    ${
      filtered.length === 0
        ? `<div class="empty-state">
            <p><strong>No skill offers match your search or filters.</strong></p>
            <button type="button" id="clear-filters-btn" class="btn btn-outline btn-sm">Clear Filters</button>
          </div>`
        : `<div class="offers-grid">${filtered.map((o, idx) => renderOfferCard(o, now, idx)).join('')}</div>`
    }

    <section class="faq-section" aria-label="Platform Rules and FAQs">
      <div>
        <h2 class="section-title" style="font-size:1.7rem;">FAQs &amp; Rules</h2>
        <p class="section-subtitle">How SkillSwap keeps every booking fair and every time credit reconciled.</p>
      </div>
      <div class="faq-list">
        <div class="faq-item open">
          <button type="button" class="faq-trigger">
            <span>How do starting credits &amp; the ledger work?</span>
            <span class="faq-chevron">⌄</span>
          </button>
          <div class="faq-panel">Every member starts with <strong>10 credits</strong>. Every booking, refund, and mentor earning is recorded in the Credit Wallet ledger so <code>10 + sum(ledger)</code> always equals your live balance.</div>
        </div>
        <div class="faq-item">
          <button type="button" class="faq-trigger">
            <span>What are the 5 booking validations?</span>
            <span class="faq-chevron">⌄</span>
          </button>
          <div class="faq-panel">SkillSwap blocks a booking if: (1) you lack enough credits, (2) the slot is already taken or in the past, (3) you already have 3 active bookings, (4) the slot overlaps another active booking, or (5) it is your own offer.</div>
        </div>
        <div class="faq-item">
          <button type="button" class="faq-trigger">
            <span>How does the 2-hour cancellation refund work?</span>
            <span class="faq-chevron">⌄</span>
          </button>
          <div class="faq-panel">Cancelling a <strong>Booked</strong> session at least 2 hours before start gives a <strong>100% full refund</strong>. Cancelling less than 2 hours before start gives a <strong>50% refund (rounded down)</strong>, and immediately frees the slot for others.</div>
        </div>
        <div class="faq-item">
          <button type="button" class="faq-trigger">
            <span>When do mentors receive credits?</span>
            <span class="faq-chevron">⌄</span>
          </button>
          <div class="faq-panel">Credits are deducted from the learner on booking, but only reach the mentor once the mentor marks the session <strong>Completed</strong> in the Mentor Desk after its scheduled start time.</div>
        </div>
      </div>
    </section>
  `;

  document.getElementById('search-input').addEventListener('input', (e) => {
    filters.query = e.target.value;
    const pos = e.target.selectionStart;
    renderMarketplace(root);
    const nextInput = document.getElementById('search-input');
    nextInput.focus();
    nextInput.setSelectionRange(pos, pos);
  });

  document.getElementById('category-filter').addEventListener('change', (e) => {
    filters.category = e.target.value;
    renderMarketplace(root);
  });

  document.getElementById('level-filter').addEventListener('change', (e) => {
    filters.level = e.target.value;
    renderMarketplace(root);
  });

  document.getElementById('sort-select').addEventListener('change', (e) => {
    filters.sortBy = e.target.value;
    renderMarketplace(root);
  });

  const clearBtn = document.getElementById('clear-filters-btn');
  if (clearBtn) {
    clearBtn.addEventListener('click', () => {
      filters.query = '';
      filters.category = 'All';
      filters.level = 'All';
      filters.sortBy = 'rating-desc';
      renderMarketplace(root);
    });
  }

  root.querySelectorAll('.book-offer-btn').forEach((btn) => {
    btn.addEventListener('click', () => openBookingModal(btn.dataset.offerId));
  });

  root.querySelectorAll('[data-quick-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      filters.category = btn.dataset.quickCat;
      renderMarketplace(root);
    });
  });

  const exploreBtn = document.getElementById('hero-explore-btn');
  if (exploreBtn) {
    exploreBtn.addEventListener('click', () => {
      document.getElementById('search-input')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      document.getElementById('search-input')?.focus();
    });
  }

  const mentorCtaBtn = document.getElementById('hero-mentor-btn');
  if (mentorCtaBtn) {
    mentorCtaBtn.addEventListener('click', () => {
      activeTab = 'mentor';
      renderApp(true);
    });
  }

  root.querySelectorAll('.faq-trigger').forEach((btn) => {
    btn.addEventListener('click', () => {
      btn.closest('.faq-item').classList.toggle('open');
    });
  });
}

function openBookingModal(offerId) {
  const offer = state.offers.find((o) => o.id === offerId);
  if (!offer) return;

  const modal = document.getElementById('booking-modal');
  const body = document.getElementById('booking-modal-body');
  const now = Date.now();
  const activeMember = getMemberById(state, prefs.currentMemberId);
  const avatarEl = document.getElementById('member-avatar');
  if (avatarEl && activeMember) {
    avatarEl.style.background = activeMember.avatarColor || 'var(--primary)';
    avatarEl.title = activeMember.name;
  }

  const balance = getMemberBalance(state, prefs.currentMemberId);
  const sortedSlots = offer.slots
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const firstOpen = sortedSlots.find(
    (s) => s.bookedByBookingId === null && new Date(s.startTime).getTime() > now
  );

  body.innerHTML = `
    <div>
      <div class="pill-row" style="margin-bottom:6px;">
        <span class="pill pill-primary">${escapeHtml(offer.category)}</span>
        <span class="pill">${escapeHtml(offer.level)}</span>
        <span class="pill">${offer.duration} min</span>
      </div>
      <h3 style="margin:0 0 6px;">${escapeHtml(offer.title)}</h3>
      <p style="margin:0;color:var(--text-muted);font-size:0.88rem;display:flex;align-items:center;gap:6px;">Mentor: ${userChip(offer.mentorName)}</p>
    </div>

    <div style="display:flex;justify-content:space-between;background:var(--surface-alt);padding:10px 12px;border-radius:8px;font-size:0.88rem;">
      <span>Session Cost: <strong>${offer.creditCost} credits</strong></span>
      <span>Your Balance: <strong>${balance} credits</strong></span>
    </div>

    <div id="booking-modal-error"></div>

    <form id="confirm-booking-form" class="form-stack">
      <div class="form-field">
        <label>Select an Available Time Slot</label>
        ${sortedSlots
          .map((slot) => {
            const slotMs = new Date(slot.startTime).getTime();
            const isPast = slotMs <= now;
            const isTaken = slot.bookedByBookingId !== null;
            const isDisabled = isPast || isTaken;
            const within2h = !isDisabled && slotMs - now < TWO_HOURS_MS;
            const tag = isTaken
              ? '<span class="pill pill-danger">Taken</span>'
              : isPast
              ? '<span class="pill">Past</span>'
              : within2h
              ? '<span class="pill pill-warning">&lt; 2h away (50% cancel rule)</span>'
              : '<span class="pill pill-success">Open</span>';

            return `
            <label class="slot-option ${isDisabled ? 'disabled' : ''}">
              <span style="display:flex;align-items:center;gap:8px;">
                <input type="radio" name="slotId" value="${escapeHtml(slot.id)}" ${
                  firstOpen && firstOpen.id === slot.id ? 'checked' : ''
                } ${isDisabled ? 'disabled' : ''} />
                <span>${formatDateTime(slot.startTime)}</span>
              </span>
              ${tag}
            </label>
          `;
          })
          .join('')}
      </div>

      <div style="display:flex;justify-content:flex-end;gap:8px;margin-top:6px;">
        <button type="button" class="btn btn-outline" id="cancel-modal-btn">Cancel</button>
        <button type="submit" class="btn btn-primary" ${!firstOpen ? 'disabled' : ''}>Confirm Booking (-${offer.creditCost} cr)</button>
      </div>
    </form>
  `;

  modal.classList.remove('hidden');

  document.getElementById('cancel-modal-btn').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  document.getElementById('confirm-booking-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const selected = body.querySelector('input[name="slotId"]:checked');
    const slotId = selected ? selected.value : '';
    const payload = { learnerId: prefs.currentMemberId, offerId: offer.id, slotId };
    const res = await runMutation('/api/bookings', payload, () =>
      bookSession(state, payload, Date.now())
    );

    if (!res.ok) {
      document.getElementById('booking-modal-error').innerHTML = `
        <div class="alert alert-error">${escapeHtml(res.error)}</div>
      `;
      showToast('error', res.error);
      return;
    }

    state = res.state;
    renderApp();
    pulseWallet();
    launchConfetti(document.getElementById('wallet-pill'));
    showToast(
      'success',
      `Booking confirmed! ID: ${res.booking.id} · ${res.booking.skillTitle} (-${res.booking.creditCost} credits).`
    );

    body.innerHTML = `
      <div class="alert alert-success">
        <div>
          <strong>Booking Confirmed!</strong><br/>
          Booking ID: <strong>${escapeHtml(res.booking.id)}</strong>
        </div>
      </div>
      <p style="margin:0;font-size:0.9rem;">
        <strong>${escapeHtml(res.booking.skillTitle)}</strong> with ${escapeHtml(res.booking.mentorName)}<br/>
        Scheduled: ${formatDateTime(res.booking.startTime)}<br/>
        Credits deducted: <strong>-${res.booking.creditCost}</strong> · New balance: <strong>${getMemberBalance(state, prefs.currentMemberId)} credits</strong>
      </p>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" id="go-sessions-btn">View in My Sessions</button>
        <button type="button" class="btn btn-primary" id="done-booking-btn">Done</button>
      </div>
    `;

    document.getElementById('done-booking-btn').addEventListener('click', () => {
      modal.classList.add('hidden');
    });
    document.getElementById('go-sessions-btn').addEventListener('click', () => {
      modal.classList.add('hidden');
      activeTab = 'sessions';
      renderApp();
    });
  });
}

function renderWallet(root) {
  const member = getMemberById(state, prefs.currentMemberId);
  const ledger = getMemberLedger(state, prefs.currentMemberId);
  const balance = getMemberBalance(state, prefs.currentMemberId);
  const ledgerSum = ledger.reduce((s, e) => s + e.amount, 0);
  const totalSpent = ledger
    .filter((e) => e.type === 'booking')
    .reduce((s, e) => s + Math.abs(e.amount), 0);
  const totalRefunded = ledger
    .filter((e) => e.type === 'refund')
    .reduce((s, e) => s + e.amount, 0);
  const totalEarned = ledger
    .filter((e) => e.type === 'earning')
    .reduce((s, e) => s + e.amount, 0);

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title inline-meta">${uiIcon('wallet')} Credit Wallet — ${userChip(member.name)}</h2>
        <p class="section-subtitle">Complete time-credit transaction history. Balance always reconciles with the ledger.</p>
      </div>
      <button type="button" id="export-csv-btn" class="btn btn-outline btn-sm" ${ledger.length === 0 ? 'disabled' : ''}>
        ${uiIcon('download')} Export Ledger CSV
      </button>
    </div>

    <div class="stats-grid">
      <div class="stat-card stat-card-indigo">
        <div class="stat-label">Current Balance</div>
        <div class="stat-value" style="color:var(--primary);">${balance} credits</div>
      </div>
      <div class="stat-card stat-card-sky">
        <div class="stat-label">Starting Credits</div>
        <div class="stat-value" style="color:#0284c7;">${STARTING_CREDITS}</div>
      </div>
      <div class="stat-card stat-card-amber">
        <div class="stat-label">Spent / Refunded</div>
        <div class="stat-value">-${totalSpent} / +${totalRefunded}</div>
      </div>
      <div class="stat-card stat-card-emerald">
        <div class="stat-label">Earned Teaching</div>
        <div class="stat-value" style="color:var(--success);">+${totalEarned}</div>
      </div>
    </div>

    <div class="reconcile-banner">
      <span>✓ Ledger Reconciled: Starting (${STARTING_CREDITS}) + Ledger Sum (${ledgerSum >= 0 ? '+' : ''}${ledgerSum}) = <strong>${balance} credits</strong></span>
      <span>${ledger.length} transaction${ledger.length === 1 ? '' : 's'}</span>
    </div>

    ${
      ledger.length === 0
        ? `<div class="empty-state">
            <p><strong>No transactions yet.</strong></p>
            <p>Book a session in the Marketplace or complete a mentored session to see ledger entries here.</p>
          </div>`
        : `
        <div class="table-wrap">
          <table class="data-table">
            <thead>
              <tr>
                <th>Date</th>
                <th>Type</th>
                <th>Session</th>
                <th>Details</th>
                <th>Amount</th>
              </tr>
            </thead>
            <tbody>
              ${ledger
                .map(
                  (entry) => `
                <tr>
                  <td>${formatDateTime(entry.timestamp)}</td>
                  <td><span class="pill ${
                    entry.type === 'earning'
                      ? 'pill-success'
                      : entry.type === 'refund'
                      ? 'pill-warning'
                      : 'pill-primary'
                  }">${escapeHtml(entry.type)}</span></td>
                  <td><strong>${escapeHtml(entry.bookingId)}</strong> · ${escapeHtml(entry.skillTitle)}</td>
                  <td>${escapeHtml(entry.note || '')}</td>
                  <td class="${entry.amount >= 0 ? 'amount-pos' : 'amount-neg'}">
                    ${entry.amount > 0 ? '+' : ''}${entry.amount} cr
                  </td>
                </tr>
              `
                )
                .join('')}
            </tbody>
          </table>
        </div>
      `
    }
  `;

  const csvBtn = document.getElementById('export-csv-btn');
  if (csvBtn) {
    csvBtn.addEventListener('click', () => {
      const rows = [
        ['ID', 'Date', 'Type', 'BookingID', 'Skill', 'Note', 'Amount'],
        ...ledger.map((e) => [
          e.id,
          e.timestamp,
          e.type,
          e.bookingId,
          `"${String(e.skillTitle).replace(/"/g, '""')}"`,
          `"${String(e.note || '').replace(/"/g, '""')}"`,
          e.amount,
        ]),
      ];
      const csv = rows.map((r) => r.join(',')).join('\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `skillswap-ledger-${member.name.toLowerCase().replace(/\s+/g, '-')}.csv`;
      a.click();
      URL.revokeObjectURL(url);
      showToast('success', 'Ledger exported as CSV.');
    });
  }
}

function openRatingModal(bookingId) {
  const booking = state.bookings.find((b) => b.id === bookingId);
  if (!booking) return;

  const modal = document.getElementById('rating-modal');
  const body = document.getElementById('rating-modal-body');
  let selectedScore = 5;

  body.innerHTML = `
    <p style="margin:0;font-size:0.9rem;">
      Rate <strong>${escapeHtml(booking.skillTitle)}</strong> with ${escapeHtml(booking.mentorName)} (${escapeHtml(booking.id)})
    </p>
    <div id="rating-modal-error"></div>
    <form id="rating-form" class="form-stack">
      <div class="form-field">
        <label>Your Rating (1 to 5)</label>
        <div class="star-picker" id="star-picker">
          ${[1, 2, 3, 4, 5]
            .map(
              (n) => `<button type="button" class="star-btn ${n <= selectedScore ? 'active' : ''}" data-score="${n}">★</button>`
            )
            .join('')}
        </div>
      </div>
      <div class="form-field">
        <label for="rating-comment">Comment (optional)</label>
        <textarea id="rating-comment" class="textarea-input" rows="2" placeholder="How was the session?"></textarea>
      </div>
      <div style="display:flex;justify-content:flex-end;gap:8px;">
        <button type="button" class="btn btn-outline" id="cancel-rating-btn">Cancel</button>
        <button type="submit" class="btn btn-primary">Submit Rating</button>
      </div>
    </form>
  `;

  modal.classList.remove('hidden');

  const updateStars = () => {
    body.querySelectorAll('.star-btn').forEach((btn) => {
      btn.classList.toggle('active', Number(btn.dataset.score) <= selectedScore);
    });
  };

  body.querySelectorAll('.star-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      selectedScore = Number(btn.dataset.score);
      updateStars();
    });
  });

  document.getElementById('cancel-rating-btn').addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  document.getElementById('rating-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const comment = document.getElementById('rating-comment').value;
    const payload = { learnerId: prefs.currentMemberId, bookingId, score: selectedScore, comment };
    const res = await runMutation(
      `/api/bookings/${encodeURIComponent(bookingId)}/rate`,
      payload,
      () => rateSession(state, payload, Date.now())
    );
    if (!res.ok) {
      document.getElementById('rating-modal-error').innerHTML = `<div class="alert alert-error">${escapeHtml(res.error)}</div>`;
      showToast('error', res.error);
      return;
    }
    state = res.state;
    modal.classList.add('hidden');
    renderApp();
    launchConfetti(document.getElementById('wallet-pill'));
    showToast('success', `Rated ${selectedScore}/5! Offer average rating updated.`);
  });
}

function renderMySessions(root) {
  const now = Date.now();
  const myBookings = state.bookings
    .filter((b) => b.learnerId === prefs.currentMemberId)
    .slice()
    .sort((a, b) => new Date(b.startTime).getTime() - new Date(a.startTime).getTime());

  const activeCount = myBookings.filter((b) => b.status === 'Booked').length;

  let contentHtml = '';
  if (myBookings.length === 0) {
    contentHtml = `
      <div class="empty-state">
        <p><strong>You haven't booked any sessions yet.</strong></p>
        <button type="button" id="browse-marketplace-btn" class="btn btn-primary btn-sm">Browse Marketplace</button>
      </div>
    `;
  } else if (sessionsViewMode === 'calendar') {
    const upcoming = myBookings
      .filter((b) => b.status === 'Booked')
      .slice()
      .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

    if (upcoming.length === 0) {
      contentHtml = `<div class="empty-state"><p>No upcoming Booked sessions for the calendar view.</p></div>`;
    } else {
      const grouped = new Map();
      for (const b of upcoming) {
        const dayKey = formatDateOnly(b.startTime);
        if (!grouped.has(dayKey)) grouped.set(dayKey, []);
        grouped.get(dayKey).push(b);
      }
      contentHtml = `
        <div class="calendar-grid">
          ${Array.from(grouped.entries())
            .map(
              ([day, items]) => `
            <div class="calendar-day-card">
              <div class="calendar-day-header">${escapeHtml(day)}</div>
              ${items
                .map(
                  (b) => `
                <div class="calendar-event">
                  <div style="font-weight:700;">${escapeHtml(b.skillTitle)}</div>
                  <div style="color:var(--text-muted);font-size:0.78rem;display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-top:3px;">
                    <span>${uiIcon('clock')} ${new Date(b.startTime).toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' })} · ${b.duration}m</span>
                    ${userChip(b.mentorName, false)}
                  </div>
                </div>
              `
                )
                .join('')}
            </div>
          `
            )
            .join('')}
        </div>
      `;
    }
  } else {
    contentHtml = `
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Booking ID</th>
              <th>Skill</th>
              <th>Mentor</th>
              <th>Scheduled Time</th>
              <th>Credits</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            ${myBookings
              .map((b) => {
                const msUntil = new Date(b.startTime).getTime() - now;
                const isFull = msUntil >= TWO_HOURS_MS;
                const estRefund = isFull ? b.creditCost : Math.floor(b.creditCost * 0.5);
                const statusClass =
                  b.status === 'Completed'
                    ? 'pill-success'
                    : b.status === 'Cancelled'
                    ? 'pill-danger'
                    : 'pill-primary';

                let actionHtml = '';
                if (b.status === 'Booked') {
                  actionHtml = `
                    <button type="button" class="btn btn-danger btn-sm cancel-session-btn" data-booking-id="${escapeHtml(b.id)}">
                      Cancel (${isFull ? '100%' : '50%'}: +${estRefund} cr)
                    </button>
                  `;
                } else if (b.status === 'Completed') {
                  actionHtml =
                    b.rating === null
                      ? `<button type="button" class="btn btn-primary btn-sm rate-session-btn" data-booking-id="${escapeHtml(b.id)}">Rate 1–5★</button>`
                      : `<span class="pill pill-warning">Rated ★ ${b.rating}/5</span>`;
                } else {
                  actionHtml = `<span class="pill">Refunded ${b.refundAmount ?? 0} cr</span>`;
                }

                return `
                  <tr>
                    <td><strong>${escapeHtml(b.id)}</strong></td>
                    <td>${escapeHtml(b.skillTitle)}</td>
                    <td>${userChip(b.mentorName, false)}</td>
                    <td><span class="inline-meta">${uiIcon('clock')} ${formatDateTime(b.startTime)} (${b.duration}m)</span></td>
                    <td>${b.creditCost} cr</td>
                    <td><span class="pill ${statusClass}">${escapeHtml(b.status)}</span></td>
                    <td>${actionHtml}</td>
                  </tr>
                `;
              })
              .join('')}
          </tbody>
        </table>
      </div>
    `;
  }

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">My Sessions</h2>
        <p class="section-subtitle">
          Active bookings: <strong>${activeCount}/${MAX_ACTIVE_BOOKINGS}</strong> · Cancel &ge; 2h before start for 100% refund, &lt; 2h for 50% rounded down.
        </p>
      </div>
      <div style="display:flex;gap:6px;">
        <button type="button" id="view-list-btn" class="btn btn-sm ${sessionsViewMode === 'list' ? 'btn-primary' : 'btn-outline'}">List View</button>
        <button type="button" id="view-cal-btn" class="btn btn-sm ${sessionsViewMode === 'calendar' ? 'btn-primary' : 'btn-outline'}">Calendar View</button>
      </div>
    </div>

    ${contentHtml}
  `;

  document.getElementById('view-list-btn').addEventListener('click', () => {
    sessionsViewMode = 'list';
    renderMySessions(root);
  });
  document.getElementById('view-cal-btn').addEventListener('click', () => {
    sessionsViewMode = 'calendar';
    renderMySessions(root);
  });

  const browseBtn = document.getElementById('browse-marketplace-btn');
  if (browseBtn) {
    browseBtn.addEventListener('click', () => {
      activeTab = 'marketplace';
      renderApp();
    });
  }

  root.querySelectorAll('.cancel-session-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const bookingId = btn.dataset.bookingId;
      const payload = { learnerId: prefs.currentMemberId, bookingId };
      const res = await runMutation(
        `/api/bookings/${encodeURIComponent(bookingId)}/cancel`,
        payload,
        () => cancelSession(state, payload, Date.now())
      );
      if (!res.ok) {
        showToast('error', res.error);
        return;
      }
      state = res.state;
      renderApp();
      pulseWallet();
      showToast(
        'success',
        `Session cancelled. ${res.isFullRefund ? 'Full' : '50% (rounded down)'} refund of +${res.refundAmount} credit(s) added to wallet, and slot reopened.`
      );
    });
  });

  root.querySelectorAll('.rate-session-btn').forEach((btn) => {
    btn.addEventListener('click', () => openRatingModal(btn.dataset.bookingId));
  });
}

function renderMentorDesk(root) {
  const now = Date.now();
  const mentorBookings = state.bookings
    .filter((b) => b.mentorId === prefs.currentMemberId)
    .slice()
    .sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime());

  const myOffers = state.offers.filter((o) => o.mentorId === prefs.currentMemberId);

  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title">Mentor Desk</h2>
        <p class="section-subtitle">Create new skill offers and mark booked sessions Completed after their start time to earn credits.</p>
      </div>
    </div>

    <div class="mentor-layout">
      <section class="card">
        <h3 style="margin:0;">Create New Offer</h3>
        <div id="create-offer-error"></div>
        <form id="create-offer-form" class="form-stack">
          <div class="form-field">
            <label for="offer-title-input">Skill Title</label>
            <input id="offer-title-input" type="text" class="text-input" placeholder="e.g. Docker for Beginners" />
          </div>

          <div class="form-row-2">
            <div class="form-field">
              <label for="offer-category-input">Category</label>
              <select id="offer-category-input" class="select-input">
                ${CATEGORIES.map((c) => `<option value="${escapeHtml(c)}">${escapeHtml(c)}</option>`).join('')}
              </select>
            </div>
            <div class="form-field">
              <label for="offer-level-input">Level</label>
              <select id="offer-level-input" class="select-input">
                ${LEVELS.map((l) => `<option value="${escapeHtml(l)}">${escapeHtml(l)}</option>`).join('')}
              </select>
            </div>
          </div>

          <div class="form-row-2">
            <div class="form-field">
              <label for="offer-duration-input">Duration</label>
              <select id="offer-duration-input" class="select-input">
                <option value="30">30 minutes</option>
                <option value="60">60 minutes</option>
              </select>
            </div>
            <div class="form-field">
              <label for="offer-cost-input">Credit Cost (1–5)</label>
              <input id="offer-cost-input" type="number" min="1" max="5" value="2" class="text-input" />
            </div>
          </div>

          <div class="form-field">
            <label for="slot-datetime-input">Add Time Slots (at least 1 future slot)</label>
            <div style="display:flex;gap:6px;">
              <input id="slot-datetime-input" type="datetime-local" class="text-input" style="flex:1;" value="${toLocalDatetimeInputValue(now + 4 * 60 * 60 * 1000)}" />
              <button type="button" id="add-slot-btn" class="btn btn-outline btn-sm">+ Add</button>
            </div>
            <div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:4px;">
              <button type="button" class="btn btn-ghost btn-sm quick-slot-btn" data-hours="3">+3h</button>
              <button type="button" class="btn btn-ghost btn-sm quick-slot-btn" data-hours="24">+1 day</button>
              <button type="button" class="btn btn-ghost btn-sm quick-slot-btn" data-hours="48">+2 days</button>
            </div>
            <div id="draft-slots-list" class="slot-chip-list">
              ${
                draftSlots.length === 0
                  ? '<span style="font-size:0.8rem;color:var(--text-muted);">No slots added yet.</span>'
                  : draftSlots
                      .map(
                        (s, idx) => `
                  <div class="slot-chip">
                    <span>${formatDateTime(s)}</span>
                    <button type="button" class="btn btn-ghost btn-sm remove-draft-slot" data-idx="${idx}">✕</button>
                  </div>
                `
                      )
                      .join('')
              }
            </div>
          </div>

          <button type="submit" class="btn btn-primary">Publish Skill Offer</button>
        </form>
      </section>

      <div class="form-stack">
        <section class="card">
          <h3 style="margin:0;">Bookings on My Offers (${mentorBookings.length})</h3>
          ${
            mentorBookings.length === 0
              ? `<div class="empty-state" style="padding:24px;">No learners have booked your offers yet.</div>`
              : `
              <div class="table-wrap" style="box-shadow:none;">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Booking</th>
                      <th>Learner</th>
                      <th>Start Time</th>
                      <th>Credits</th>
                      <th>Status</th>
                      <th>Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${mentorBookings
                      .map((b) => {
                        const started = now >= new Date(b.startTime).getTime();
                        const statusClass =
                          b.status === 'Completed'
                            ? 'pill-success'
                            : b.status === 'Cancelled'
                            ? 'pill-danger'
                            : 'pill-primary';

                        let actionHtml = '';
                        if (b.status === 'Booked') {
                          actionHtml = `
                            <button type="button" class="btn btn-sm ${started ? 'btn-success' : 'btn-outline'} complete-session-btn" data-booking-id="${escapeHtml(b.id)}">
                              ${started ? 'Mark Completed' : 'Before Start Time'}
                            </button>
                          `;
                        } else if (b.status === 'Completed') {
                          actionHtml = `<span class="pill pill-success">+${b.creditCost} cr earned</span>`;
                        } else {
                          actionHtml = `<span class="pill">Cancelled</span>`;
                        }

                        return `
                          <tr>
                            <td><strong>${escapeHtml(b.id)}</strong><br/><span style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(b.skillTitle)}</span></td>
                            <td>${userChip(b.learnerName, false)}</td>
                            <td><span class="inline-meta">${uiIcon('clock')} ${formatDateTime(b.startTime)}</span></td>
                            <td>${b.creditCost} cr</td>
                            <td><span class="pill ${statusClass}">${escapeHtml(b.status)}</span></td>
                            <td>${actionHtml}</td>
                          </tr>
                        `;
                      })
                      .join('')}
                  </tbody>
                </table>
              </div>
            `
          }
        </section>

        <section class="card">
          <h3 style="margin:0;">My Listed Offers (${myOffers.length})</h3>
          ${
            myOffers.length === 0
              ? `<div class="empty-state" style="padding:20px;">You haven't created any offers yet.</div>`
              : `
              <div style="display:flex;flex-direction:column;gap:8px;">
                ${myOffers
                  .map(
                    (o) => `
                  <div style="display:flex;justify-content:space-between;align-items:center;padding:10px 12px;background:var(--surface-alt);border-radius:8px;gap:10px;flex-wrap:wrap;">
                    <div>
                      <strong>${escapeHtml(o.title)}</strong>
                      <div style="font-size:0.8rem;color:var(--text-muted);">${escapeHtml(o.category)} · ${escapeHtml(o.level)} · ${o.duration}m · ${o.creditCost} cr</div>
                    </div>
                    <span class="pill pill-primary">${getOpenSlots(o, now).length} open / ${o.slots.length} total slots</span>
                  </div>
                `
                  )
                  .join('')}
              </div>
            `
          }
        </section>
      </div>
    </div>
  `;

  const renderDraftSlotsOnly = () => {
    const list = document.getElementById('draft-slots-list');
    list.innerHTML =
      draftSlots.length === 0
        ? '<span style="font-size:0.8rem;color:var(--text-muted);">No slots added yet.</span>'
        : draftSlots
            .map(
              (s, idx) => `
          <div class="slot-chip">
            <span>${formatDateTime(s)}</span>
            <button type="button" class="btn btn-ghost btn-sm remove-draft-slot" data-idx="${idx}">✕</button>
          </div>
        `
            )
            .join('');
    list.querySelectorAll('.remove-draft-slot').forEach((btn) => {
      btn.addEventListener('click', () => {
        draftSlots.splice(Number(btn.dataset.idx), 1);
        renderDraftSlotsOnly();
      });
    });
  };

  renderDraftSlotsOnly();

  document.getElementById('add-slot-btn').addEventListener('click', () => {
    const val = document.getElementById('slot-datetime-input').value;
    if (!val) return;
    const ms = new Date(val).getTime();
    if (Number.isNaN(ms) || ms <= Date.now()) {
      showToast('error', 'Slot must be a valid future date and time.');
      return;
    }
    const iso = new Date(ms).toISOString();
    if (!draftSlots.includes(iso)) {
      draftSlots.push(iso);
      renderDraftSlotsOnly();
    }
  });

  root.querySelectorAll('.quick-slot-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const hours = Number(btn.dataset.hours);
      const iso = new Date(Date.now() + hours * 60 * 60 * 1000).toISOString();
      if (!draftSlots.includes(iso)) {
        draftSlots.push(iso);
        renderDraftSlotsOnly();
      }
    });
  });

  document.getElementById('create-offer-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      mentorId: prefs.currentMemberId,
      title: document.getElementById('offer-title-input').value,
      category: document.getElementById('offer-category-input').value,
      level: document.getElementById('offer-level-input').value,
      duration: document.getElementById('offer-duration-input').value,
      creditCost: document.getElementById('offer-cost-input').value,
      slotTimes: draftSlots,
    };
    const res = await runMutation('/api/offers', payload, () =>
      createOffer(state, payload, Date.now())
    );

    if (!res.ok) {
      document.getElementById('create-offer-error').innerHTML = `<div class="alert alert-error">${escapeHtml(res.error)}</div>`;
      showToast('error', res.error);
      return;
    }

    state = res.state;
    draftSlots = [];
    renderApp();
    launchConfetti(document.querySelector('button[type="submit"].btn-primary'));
    showToast('success', `Published "${res.offer.title}" (${res.offer.slots.length} slot(s)).`);
  });

  root.querySelectorAll('.complete-session-btn').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const bookingId = btn.dataset.bookingId;
      const payload = { mentorId: prefs.currentMemberId, bookingId };
      const res = await runMutation(
        `/api/bookings/${encodeURIComponent(bookingId)}/complete`,
        payload,
        () => completeSession(state, payload, Date.now())
      );
      if (!res.ok) {
        showToast('error', res.error);
        return;
      }
      state = res.state;
      renderApp();
      pulseWallet();
      launchConfetti(document.getElementById('wallet-pill'));
      showToast('success', `Session ${bookingId} marked Completed! Credits added to your wallet.`);
    });
  });
}

function renderLeaderboard(root) {
  const rows = getMentorLeaderboard(state);
  root.innerHTML = `
    <div class="section-header">
      <div>
        <h2 class="section-title inline-meta">${uiIcon('trophy')} Top Mentors Leaderboard</h2>
        <p class="section-subtitle">Ranked by completed peer teaching sessions and average learner rating.</p>
      </div>
    </div>

    <div class="table-wrap">
      <table class="data-table">
        <thead>
          <tr>
            <th>Rank</th>
            <th>Mentor</th>
            <th>Department / Major</th>
            <th>Completed Sessions</th>
            <th>Listed Offers</th>
            <th>Avg Rating</th>
          </tr>
        </thead>
        <tbody>
          ${rows
            .map(
              (r, idx) => `
            <tr>
              <td>${
                idx < 3
                  ? `<span class="rank-medal rank-${idx + 1}">${uiIcon('medal')} #${idx + 1}</span>`
                  : `<strong>#${idx + 1}</strong>`
              }</td>
              <td>${userChip(r.name)} ${r.memberId === prefs.currentMemberId ? '<span class="pill pill-primary">You</span>' : ''}</td>
              <td>${escapeHtml(r.major)}</td>
              <td><span class="pill pill-success">${r.completedCount}</span></td>
              <td>${r.offersCount}</td>
              <td>${r.avgRating > 0 ? `<span class="inline-meta">${uiIcon('star')} ${r.avgRating.toFixed(1)}</span>` : '—'}</td>
            </tr>
          `
            )
            .join('')}
        </tbody>
      </table>
    </div>
  `;
}

function renderApp(animate = false) {
  applyTheme();
  renderHeader();
  const root = document.getElementById('view-root');
  if (animate) {
    root.classList.remove('view-animate');
    void root.offsetWidth;
    root.classList.add('view-animate');
  }
  if (activeTab === 'marketplace') renderMarketplace(root);
  else if (activeTab === 'wallet') renderWallet(root);
  else if (activeTab === 'sessions') renderMySessions(root);
  else if (activeTab === 'mentor') renderMentorDesk(root);
  else if (activeTab === 'leaderboard') renderLeaderboard(root);
}

// Global click ripple effect on interactive controls
document.addEventListener('click', (e) => {
  const target = e.target.closest('.btn, .nav-tab, .wallet-pill, .star-btn');
  if (!target || target.disabled) return;
  const rect = target.getBoundingClientRect();
  const size = Math.max(rect.width, rect.height);
  const ripple = document.createElement('span');
  ripple.className = 'click-ripple';
  ripple.style.width = `${size}px`;
  ripple.style.height = `${size}px`;
  ripple.style.left = `${e.clientX - rect.left - size / 2}px`;
  ripple.style.top = `${e.clientY - rect.top - size / 2}px`;
  target.appendChild(ripple);
  setTimeout(() => ripple.remove(), 550);
});

// Global event listeners
document.getElementById('member-select').addEventListener('change', (e) => {
  prefs.currentMemberId = e.target.value;
  savePrefs(prefs);
  draftSlots = [];
  renderApp();
});

document.getElementById('wallet-pill').addEventListener('click', () => {
  activeTab = 'wallet';
  renderApp();
});

document.getElementById('theme-toggle').addEventListener('click', () => {
  prefs.theme = prefs.theme === 'dark' ? 'light' : 'dark';
  savePrefs(prefs);
  applyTheme();
});

document.querySelectorAll('.swatch-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    prefs.palette = btn.dataset.palette;
    savePrefs(prefs);
    applyTheme();
  });
});

document.getElementById('reset-demo-btn').addEventListener('click', async () => {
  const res = await runMutation('/api/reset', {}, () => ({
    ok: true,
    state: resetDemoState(),
  }));
  if (!res.ok) {
    showToast('error', res.error || 'Could not reset demo.');
    return;
  }
  state = res.state;
  draftSlots = [];
  renderApp();
  showToast('success', 'Demo data has been reset to starting state.');
});

document.querySelectorAll('.nav-tab, .rail-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    activeTab = btn.dataset.tab;
    renderApp(true);
  });
});

document.getElementById('close-booking-modal').addEventListener('click', () => {
  document.getElementById('booking-modal').classList.add('hidden');
});

document.getElementById('close-rating-modal').addEventListener('click', () => {
  document.getElementById('rating-modal').classList.add('hidden');
});

async function bootstrap() {
  renderApp();
  const remote = await fetchInitialStateFromBackend();
  if (remote.ok) {
    backendConnected = true;
    state = remote.state;
    const modeLabel = document.getElementById('storage-mode-label');
    if (modeLabel) {
      modeLabel.textContent = 'SkillSwap — Server-validated API connected (data/db.json).';
    }
    renderApp();
  }
}

bootstrap();
