// Every business fact the site states lives here. Edit this file to change a price, phone number, or policy.
// Facts match voice-assistant/knowledge-base.md. Keep the two in sync.

export const SITE = {
  name: "The Burland",
  url: "https://theburland.com",
  tagline: "A restored 1912 gathering place in downtown St. Anthony, Idaho",
  description:
    "A restored 1912 building in downtown St. Anthony, Idaho, built for family reunions, weddings, and retreats where everyone stays under one roof. Sleeps 40+, minutes from the St. Anthony Sand Dunes.",
  phone: "208-709-1403",
  phoneE164: "+12087091403",
  email: "burlandevents@gmail.com",
  city: "St. Anthony",
  region: "ID",
  regionName: "Idaho",
  county: "Fremont County",
  geo: { lat: 43.9663, lng: -111.6824 },
  founded: 1912,
  squareFeet: "10,000+",
  floors: 3,
  sleeps: "40+",
  weddingSeats: 100,
  maxInBuilding: 130,
  social: {
    facebook: "https://facebook.com/profile.php?id=61572102965997",
    instagram: "https://instagram.com/the_burland",
    tiktok: "https://tiktok.com/@theburland",
  },
  calendarEmbed:
    "https://calendar.google.com/calendar/embed?src=burlandevents%40gmail.com&ctz=America%2FBoise&mode=MONTH&showTitle=0&showPrint=0&showTabs=0&showCalendars=0",
  // Same Apps Script the old site used. It saves to the Burland sheet and emails the owner.
  formEndpoint:
    "https://script.google.com/macros/s/AKfycbyuwAzTwUtD1CHtg94bdir8_mx8_vSagoIu07MBtsykxTwnKAa6tB4ESmmFKq_-uan4/exec",
  // Cloudflare Turnstile site key (public). Empty = no captcha shown and none sent.
  // The matching secret lives only in the Apps Script's Script Properties (TURNSTILE_SECRET).
  turnstileSiteKey: "0x4AAAAAAG8wkZjGSczGurzk",
  // Public read-only feed of busy dates (voice-assistant/calendar-apps-script): {ok, events:[{allDay,start,end,kind}]}.
  // It returns times only, never event names. If it can't be reached, or this is empty, the booking calendar
  // falls back to "we confirm by hand". The Apps Script deployment must allow access to "Anyone".
  availabilityEndpoint: process.env.NEXT_PUBLIC_AVAILABILITY_URL ??
    "https://script.google.com/macros/s/AKfycbyIDlI75smlerwJk4FdykGOJXOfAu-D7HTrBhSng3ARrMY2_8Qxroa3nJb68eRMY15Rsg/exec",
  checkIn: "3:00 p.m.",
  checkOutDefault: "11:00 a.m.",
};

// Prefix for raw asset paths when the site is served under a sub-path (preview builds).
export const asset = (p: string) => (process.env.NEXT_PUBLIC_BASE_PATH || "") + p;

export const IS_PREVIEW = process.env.NEXT_PUBLIC_SITE_ENV !== "production";

export const EVENT_TYPES = ["Family reunion", "Wedding", "Reception", "Party", "Retreat"] as const;
export const FOUND_US = ["Google", "Website", "Referral from a friend", "Facebook", "Instagram", "Flyer", "Storefront"] as const;

// Named spaces from the rental agreement form.
export const SPACES = [
  "Aspen Ballroom",
  "Game room",
  "Bear Den",
  "Loft",
  "Whitetail Room",
  "Movie/Play room",
  "Buffalo Herd",
  "Wolf Den",
  "Moose Crossing",
  "Fishing Pond",
] as const;

export const RATES = {
  off: { weeknight: 800, weekend: 1000, holiday: 1300 },
  peak: { weeknight: 1200, weekend: 1500 },
  hourly: { first: 200, additional: 75 },
  minNights: { offWeekend: 1, offHoliday: 2, peak: 2 },
  // Owner, 2026-12-17: the peak 2-night minimum drops to 1 night within this many days of arrival,
  // and for a single open night between two bookings (gap night).
  peakLastMinuteDays: 14, // Owner, 2026-12-17: no minimum on off-season weekends
  // Nights in these date ranges (inclusive) have no minimum stay. Owner, 2026-12-04: no minimum in April 2027.
  noMinimum: [{ from: "2027-04-01", to: "2027-04-30", label: "April 2027" }],
  peakMonths: [5, 6, 7, 8, 9],
  maxNights: 14,
};

export const ADDONS = {
  decor: {
    none: { label: "No decor package", price: 0, formValue: "None" },
    // Owner, 2026-12-30: three tiers. The basic and deluxe keys and form values stay the same (saved drafts and
    // the contract script read them); deluxe is now shown as Standard.
    basic: { label: "Base decor package", price: 200, formValue: "Decoration rental" },
    deluxe: { label: "Standard decor package", price: 500, formValue: "Decoration rental plus setup by staff" },
    premium: { label: "Premium decor package", price: 1000, formValue: "Premium decor package, full setup and teardown" },
  },
  whiteTablecloth: 10,
  alcohol: 200,
};

export const POLICY = {
  bookingPercent: 0.5,
  balanceDaysBefore: 90,
  securityDeposit: 1000,
  cleaningFee: 250,
  // Rental agreement of Dec 20, 2026: $150 when only the Ballroom, Game Room, Loft and Bear Den are rented.
  cleaningFeeMainRooms: 150,
  depositRefundDays: 10,
};

export const CARD_ON_FILE_NOTE = "Prefer not to leave a cash deposit? You can keep a credit card on file instead, and the cleaning fee is added to your total.";

export const HOURLY_CLEANING_NOTE = "For hourly daytime rentals, the cleaning fee is waived or greatly reduced if everything is left clean.";

export const PACKAGES = [
  {
    key: "basic" as const,
    name: "Base",
    price: 200,
    blurb: "You style it. We supply it.",
    items: [
      "Black tablecloths and centerpieces from our current collection",
      "Octagon backdrop, decor signs, and cake table",
      "Microphone and projector",
      "You set up and take down",
    ],
  },
  {
    key: "deluxe" as const,
    name: "Standard",
    price: 500,
    blurb: "We handle the basics. You add the finishing touches.",
    items: [
      "Everything in Base",
      "Basic setup of tables, tablecloths, and decorations",
      "Basic teardown after your event",
    ],
  },
  {
    key: "premium" as const,
    name: "Premium",
    price: 1000,
    blurb: "Enjoy the night, then walk out the door.",
    items: [
      "Everything in Standard",
      "Two planning consultations before your wedding",
      "Full styling and setup",
      "Full teardown of decor, tables, and linens",
      "We wash the dishes",
      "You gather your own things and take out the trash",
    ],
  },
];

export const PACKAGES_NOTE = "With Base and Standard, just gather our decor in one spot at the end of the night and we'll put it away. White tablecloths are $10 each. Lost or damaged items are billed at replacement cost. General venue cleaning is not part of any decor package.";

export const NAV = [
  { href: "/reunions", label: "Reunions" },
  { href: "/weddings", label: "Weddings" },
  { href: "/pricing", label: "Pricing" },
  { href: "/availability", label: "Availability" },
  { href: "/gallery", label: "Gallery" },
  { href: "/floor-plan", label: "Floor Plan" },
  { href: "/basecamp", label: "Basecamp" },
  { href: "/plan", label: "Planning Tools" },
];

export const fmtUSD = (n: number) =>
  "$" + Math.round(n).toLocaleString("en-US");
