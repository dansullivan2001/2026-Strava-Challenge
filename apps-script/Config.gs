/**
 * Non-secret settings. Secrets (Strava client ID/secret, invite key, redirect URI)
 * live in Script Properties, never here. See README.md.
 */

// Challenge year. Keep 2026 until the New Year email (midnight, 1 January 2027) has gone, then see README.md.
const YEAR = 2026;

const CONFIG = {
  YEAR: YEAR,
  // Each athlete's target is the year in km (2027 -> 2,027 km).
  // Group target = number of registered athletes x this.
  INDIVIDUAL_TARGET_KM: YEAR,

  // Optional group stretch goal per year, shown once the group target is reached.
  STRETCH_TARGETS_KM: { 2026: 11000 },

  CHALLENGE_NAME: YEAR + 'km Challenge',
  DASHBOARD_URL: 'https://dansullivan2001.github.io/2026-Strava-Challenge/',

  // Only these types count. Keep identical to INCL_TYPES in index.html (a test checks).
  INCLUDED_TYPES: [
    // Strava's qualifying list
    'alpineski','backcountryski','canoeing','crossfit','ebikeride','elliptical','soccer','golf',
    'handcycle','iceskate','inlineskate','kayaking','kitesurf','nordicski','ride','rollerski',
    'rowing','run','sail','skateboard','snowboard','snowshoe','standuppaddling','surfing','swim',
    'velomobile','virtualride','virtualrun','wheelchair','windsurf','workout',
    // Strava sub-types that count under their parent type
    'trailrun','mountainbikeride','gravelride','emountainbikeride',
    // Not on Strava's published list, but Strava's totals match the sheet only when it counts
    'tennis',
  ],

  // Excluded from the main count; only used for the unofficial "biggest walker" award.
  // Keep identical to WALK_TYPES in index.html (a test checks).
  WALKING_TYPES: ['walk', 'hike'],

  ACTIVITIES_SHEET: 'Activities',
  CHALLENGE_SHEET: 'Challenge',

  // 'activity:read' excludes activities set to "Only You"; 'activity:read_all' would include them.
  STRAVA_SCOPE: 'activity:read',

  // Daily sync looks back this far (the invite backfill goes back to 1 January).
  SYNC_WINDOW_DAYS: 30,

  // Route landmarks are defined for a 10,130 km route and scaled so the
  // finish line always equals the current group target.
  ROUTE_BASE_KM: 10130,
  LANDMARKS: [
    { km: 0,     name: 'the North Pole',      emoji: '🧊' },
    { km: 555,   name: 'the Arctic Ocean',    emoji: '🌊' },
    { km: 1221,  name: 'Svalbard',            emoji: '🏔️' },
    { km: 2220,  name: 'Tromsø',              emoji: '🌌' },
    { km: 3330,  name: 'Oslo',                emoji: '🇳🇴' },
    { km: 4329,  name: 'London',              emoji: '🏙️' },
    { km: 4662,  name: 'Paris',               emoji: '🗼' },
    { km: 5106,  name: 'the Swiss Alps',      emoji: '⛰️' },
    { km: 5439,  name: 'Rome',                emoji: '🏛️' },
    { km: 5883,  name: 'Athens',              emoji: '🏺' },
    { km: 6660,  name: 'Cairo',               emoji: '🐪' },
    { km: 7215,  name: 'Khartoum',            emoji: '🏜️' },
    { km: 8325,  name: 'the Sahel',           emoji: '🌵' },
    { km: 9435,  name: 'the Gulf of Guinea',  emoji: '🌊' },
    { km: 9990,  name: 'the Equator',         emoji: '🌍' },
    { km: 10130, name: 'the finish line',     emoji: '🎉' },
  ],
};
