export const DEFAULT_ROLL_NUMBER = '2601040080';

const HOUR_MS = 60 * 60 * 1000;
const MIN_MS = 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

function isoOffset(baseMs, offsetMs) {
  return new Date(baseMs + offsetMs).toISOString();
}

export function createSeedState(now = Date.now()) {
  const members = [
    { id: 'MEM-1', name: 'Dinesh Kumar', major: 'Computer Science', avatarColor: '#4f46e5' },
    { id: 'MEM-2', name: 'Maya Patel', major: 'Product Design', avatarColor: '#0d9488' },
    { id: 'MEM-3', name: 'Rohan Verma', major: 'Economics & Math', avatarColor: '#d97706' },
    { id: 'MEM-4', name: 'Sneha Nair', major: 'Music & Linguistics', avatarColor: '#db2777' },
    { id: 'MEM-5', name: 'Kabir Mehta', major: 'Data Science', avatarColor: '#2563eb' },
  ];

  const offers = [
    {
      id: 'OFF-1',
      mentorId: 'MEM-1',
      mentorName: 'Dinesh Kumar',
      title: 'React Hooks & State Patterns',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      description: 'Master useEffect, custom hooks, and clean component state architecture.',
      ratings: [
        { bookingId: 'SEED-1', learnerId: 'MEM-2', score: 5, comment: 'Super clear examples!', createdAt: isoOffset(now, -3 * DAY_MS) },
        { bookingId: 'SEED-2', learnerId: 'MEM-5', score: 4, comment: 'Great debugging tips.', createdAt: isoOffset(now, -2 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-1-S1', startTime: isoOffset(now, 75 * MIN_MS), bookedByBookingId: null },
        { id: 'OFF-1-S2', startTime: isoOffset(now, 5 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-1-S3', startTime: isoOffset(now, 1 * DAY_MS + 3 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-1-S4', startTime: isoOffset(now, 3 * DAY_MS + 2 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-2',
      mentorId: 'MEM-2',
      mentorName: 'Maya Patel',
      title: 'Figma Auto-Layout & Components',
      category: 'Design',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      description: 'Build responsive UI cards and reusable design systems in 30 minutes.',
      ratings: [
        { bookingId: 'SEED-3', learnerId: 'MEM-1', score: 5, comment: 'Made auto-layout click!', createdAt: isoOffset(now, -4 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-2-S0', startTime: isoOffset(now, -45 * MIN_MS), bookedByBookingId: 'BK-1000' },
        { id: 'OFF-2-S1', startTime: isoOffset(now, 90 * MIN_MS), bookedByBookingId: null },
        { id: 'OFF-2-S2', startTime: isoOffset(now, 6 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-2-S3', startTime: isoOffset(now, 2 * DAY_MS + 4 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-3',
      mentorId: 'MEM-3',
      mentorName: 'Rohan Verma',
      title: 'Calculus II: Integration Tricks',
      category: 'Academics',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      description: 'Integration by parts, trig substitution, and exam problem walkthroughs.',
      ratings: [
        { bookingId: 'SEED-4', learnerId: 'MEM-4', score: 4, comment: 'Very patient mentor.', createdAt: isoOffset(now, -5 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-3-S1', startTime: isoOffset(now, 4 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-3-S2', startTime: isoOffset(now, 1 * DAY_MS + 6 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-3-S3', startTime: isoOffset(now, 4 * DAY_MS + 1 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-4',
      mentorId: 'MEM-4',
      mentorName: 'Sneha Nair',
      title: 'Conversational Spanish Basics',
      category: 'Languages',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      description: 'Everyday greetings, ordering food, and pronunciation practice.',
      ratings: [
        { bookingId: 'SEED-5', learnerId: 'MEM-2', score: 5, comment: 'Fun and engaging!', createdAt: isoOffset(now, -2 * DAY_MS) },
        { bookingId: 'SEED-6', learnerId: 'MEM-1', score: 5, comment: 'Learned so much in 30m.', createdAt: isoOffset(now, -1 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-4-S1', startTime: isoOffset(now, 80 * MIN_MS), bookedByBookingId: null },
        { id: 'OFF-4-S2', startTime: isoOffset(now, 8 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-4-S3', startTime: isoOffset(now, 2 * DAY_MS + 2 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-5',
      mentorId: 'MEM-5',
      mentorName: 'Kabir Mehta',
      title: 'Python Pandas Data Wrangling',
      category: 'Programming',
      level: 'Intermediate',
      duration: 60,
      creditCost: 4,
      description: 'Clean messy CSVs, group-by aggregations, and merge datasets fast.',
      ratings: [
        { bookingId: 'SEED-7', learnerId: 'MEM-3', score: 4, comment: 'Practical notebook workflow.', createdAt: isoOffset(now, -3 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-5-S1', startTime: isoOffset(now, 5 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-5-S2', startTime: isoOffset(now, 2 * DAY_MS + 5 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-5-S3', startTime: isoOffset(now, 5 * DAY_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-6',
      mentorId: 'MEM-4',
      mentorName: 'Sneha Nair',
      title: 'Acoustic Guitar Fingerpicking',
      category: 'Music',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      description: 'Learn steady thumb bass and 3 classic folk fingerpicking patterns.',
      ratings: [
        { bookingId: 'SEED-8', learnerId: 'MEM-5', score: 5, comment: 'Easy to follow!', createdAt: isoOffset(now, -4 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-6-S1', startTime: isoOffset(now, 3 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-6-S2', startTime: isoOffset(now, 3 * DAY_MS + 4 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-7',
      mentorId: 'MEM-1',
      mentorName: 'Dinesh Kumar',
      title: 'Git Branching & Merge Conflicts',
      category: 'Programming',
      level: 'Beginner',
      duration: 30,
      creditCost: 1,
      description: 'Stop fearing rebase and resolve merge conflicts with confidence.',
      ratings: [
        { bookingId: 'SEED-9', learnerId: 'MEM-4', score: 4, comment: 'Saved my group project.', createdAt: isoOffset(now, -2 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-7-S1', startTime: isoOffset(now, 7 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-7-S2', startTime: isoOffset(now, 1 * DAY_MS + 5 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-7-S3', startTime: isoOffset(now, 4 * DAY_MS + 3 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-8',
      mentorId: 'MEM-2',
      mentorName: 'Maya Patel',
      title: 'Portfolio Case Study Critique',
      category: 'Design',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      description: '1-on-1 teardown of your UX case study narrative, visuals, and metrics.',
      ratings: [
        { bookingId: 'SEED-10', learnerId: 'MEM-1', score: 5, comment: 'Actionable feedback!', createdAt: isoOffset(now, -6 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-8-S1', startTime: isoOffset(now, 1 * DAY_MS + 2 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-8-S2', startTime: isoOffset(now, 3 * DAY_MS + 6 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-9',
      mentorId: 'MEM-3',
      mentorName: 'Rohan Verma',
      title: 'Resume & Cold Email Review',
      category: 'Career & Writing',
      level: 'Beginner',
      duration: 30,
      creditCost: 2,
      description: 'Sharpen your internship resume bullets and outreach templates.',
      ratings: [
        { bookingId: 'SEED-11', learnerId: 'MEM-5', score: 4, comment: 'Got 2 interviews after!', createdAt: isoOffset(now, -5 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-9-S1', startTime: isoOffset(now, 95 * MIN_MS), bookedByBookingId: null },
        { id: 'OFF-9-S2', startTime: isoOffset(now, 2 * DAY_MS + 1 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-10',
      mentorId: 'MEM-5',
      mentorName: 'Kabir Mehta',
      title: 'SQL Joins & Window Functions',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      creditCost: 4,
      description: 'Write analytical SQL queries using RANK, LAG, and CTEs.',
      ratings: [
        { bookingId: 'SEED-12', learnerId: 'MEM-1', score: 5, comment: 'Crystal clear explanations.', createdAt: isoOffset(now, -3 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-10-S1', startTime: isoOffset(now, 4 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-10-S2', startTime: isoOffset(now, 2 * DAY_MS + 7 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-10-S3', startTime: isoOffset(now, 6 * DAY_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-11',
      mentorId: 'MEM-4',
      mentorName: 'Sneha Nair',
      title: 'Technical Essay Editing',
      category: 'Career & Writing',
      level: 'Intermediate',
      duration: 30,
      creditCost: 2,
      description: 'Tighten structure, clarity, and flow for blog posts or statements of purpose.',
      ratings: [
        { bookingId: 'SEED-13', learnerId: 'MEM-3', score: 4, comment: 'Great line edits.', createdAt: isoOffset(now, -2 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-11-S1', startTime: isoOffset(now, 10 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-11-S2', startTime: isoOffset(now, 4 * DAY_MS + 5 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-12',
      mentorId: 'MEM-3',
      mentorName: 'Rohan Verma',
      title: 'Probability & Bayes Theorem',
      category: 'Academics',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      description: 'Intuition and problem-solving for conditional probability and distributions.',
      ratings: [
        { bookingId: 'SEED-14', learnerId: 'MEM-2', score: 5, comment: 'Best explanation ever.', createdAt: isoOffset(now, -1 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-12-S1', startTime: isoOffset(now, 1 * DAY_MS + 4 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-12-S2', startTime: isoOffset(now, 5 * DAY_MS + 2 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-13',
      mentorId: 'MEM-2',
      mentorName: 'Maya Patel',
      title: 'CSS Grid & Responsive Layouts',
      category: 'Design',
      level: 'Intermediate',
      duration: 60,
      creditCost: 3,
      description: 'Build mobile-first dashboards with CSS Grid and Flexbox.',
      ratings: [
        { bookingId: 'SEED-15', learnerId: 'MEM-4', score: 4, comment: 'Very practical.', createdAt: isoOffset(now, -4 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-13-S1', startTime: isoOffset(now, 6 * HOUR_MS), bookedByBookingId: null },
        { id: 'OFF-13-S2', startTime: isoOffset(now, 3 * DAY_MS + 1 * HOUR_MS), bookedByBookingId: null },
      ],
    },
    {
      id: 'OFF-14',
      mentorId: 'MEM-5',
      mentorName: 'Kabir Mehta',
      title: 'System Design Mock Interview',
      category: 'Programming',
      level: 'Advanced',
      duration: 60,
      creditCost: 5,
      description: 'Practice scaling a real-time service with caching, queues, and sharding.',
      ratings: [
        { bookingId: 'SEED-16', learnerId: 'MEM-1', score: 5, comment: 'Tough but fair!', createdAt: isoOffset(now, -2 * DAY_MS) },
      ],
      slots: [
        { id: 'OFF-14-S1', startTime: isoOffset(now, 2 * DAY_MS + 3 * HOUR_MS), bookedByBookingId: 'SEED-BK-1' },
      ],
    },
  ];

  const bookings = [
    {
      id: 'BK-1000',
      offerId: 'OFF-2',
      slotId: 'OFF-2-S0',
      skillTitle: 'Figma Auto-Layout & Components',
      category: 'Design',
      mentorId: 'MEM-2',
      mentorName: 'Maya Patel',
      learnerId: 'MEM-3',
      learnerName: 'Rohan Verma',
      startTime: isoOffset(now, -45 * MIN_MS),
      duration: 30,
      creditCost: 2,
      status: 'Booked',
      bookedAt: isoOffset(now, -1 * DAY_MS),
      cancelledAt: null,
      completedAt: null,
      refundAmount: null,
      rating: null,
    },
  ];

  const ledger = [
    {
      id: 'TX-1000',
      memberId: 'MEM-3',
      type: 'booking',
      amount: -2,
      bookingId: 'BK-1000',
      skillTitle: 'Figma Auto-Layout & Components',
      timestamp: isoOffset(now, -1 * DAY_MS),
      note: 'Booked with Maya Patel',
    },
  ];

  return {
    members,
    offers,
    bookings,
    ledger,
    nextBookingNum: 1001,
    nextTxNum: 1001,
    nextOfferNum: 15,
  };
}
