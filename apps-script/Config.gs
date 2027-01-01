/**
 * Non-secret settings. Secrets (Strava client ID/secret, invite key, redirect URI)
 * live in Script Properties, never here. See README.md.
 */

// The 2027 season starts itself at 21:05 on Sunday 3 January 2027 (London is UTC in January).
// Keep in step with SEASON_2027_START in index.html (a test checks).
const SEASON_2027_START_ = Date.UTC(2027, 0, 3, 21, 5);

// One virtual route per year. baseKm scales the landmarks so that baseKm lands on the
// group target; 0 means the distances are used as they are.
// Keep in step with SEASONS in index.html (a test checks).
const ROUTES = {
  // North Pole to Equator: defined for 10,130 km, so the finish always equals the group target.
  2026: {
    baseKm: 10130,
    description: 'from the North Pole to the Equator',
    landmarks: [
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
  },
  // Tokyo to London, straight-line distances. London is the stretch goal.
  2027: {
    title: 'Silk Road 2027: Tokyo to London',
    baseKm: 0,
    // A person's dot is their distance x this: a sixth of 13,500 km (2,250 km) reaches London.
    dotScale: 6,
    description: 'from Tokyo to London',
    landmarks: [
      { km: 0,     name: 'Tokyo', emoji: '🗼',
        lat: 35.68, lon: 139.69,
        fact: 'Tokyo was called Edo until 1868.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/b/b2/Skyscrapers_of_Shinjuku_2009_January.jpg/960px-Skyscrapers_of_Shinjuku_2009_January.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Morio, CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:Skyscrapers_of_Shinjuku_2009_January.jpg' },
      { km: 100,   name: 'Mount Fuji', emoji: '🗻',
        lat: 35.36, lon: 138.73,
        fact: "At 3,776 m it is Japan's highest mountain. It last erupted in 1707.",
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/f8/View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg/960px-View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Suicasmo, CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:View_of_Mount_Fuji_from_%C5%8Cwakudani_20211202.jpg' },
      { km: 700,   name: 'Hiroshima', emoji: '🕊️',
        lat: 34.39, lon: 132.46,
        fact: 'The Atomic Bomb Dome has been preserved as it was left in 1945, as a memorial to peace.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/f/fd/Atomic_Bomb_Dome_and_Motoyaso_River%2C_Hiroshima%2C_Northwest_view_20190417_1.jpg/960px-Atomic_Bomb_Dome_and_Motoyaso_River%2C_Hiroshima%2C_Northwest_view_20190417_1.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'DXR, CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Atomic_Bomb_Dome_and_Motoyaso_River,_Hiroshima,_Northwest_view_20190417_1.jpg' },
      { km: 1300,  name: 'Seoul', emoji: '🏯',
        lat: 37.57, lon: 126.98,
        fact: 'Seoul has five grand palaces from the Joseon dynasty.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/30/%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg/960px-%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Eunmi Park, CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:%EC%A4%91%ED%99%94%EC%A0%84%EC%9D%98_%EB%82%AE.jpg' },
      { km: 2200,  name: 'Beijing', emoji: '🧱',
        lat: 39.9, lon: 116.41,
        fact: 'The Forbidden City was home to 24 emperors of the Ming and Qing dynasties.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/2/2d/Skyline_of_Beijing_CBD_with_B-5906_approaching_%2820211016171955%29_%281%29.jpg/960px-Skyline_of_Beijing_CBD_with_B-5906_approaching_%2820211016171955%29_%281%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'N509FZ, CC BY 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Skyline_of_Beijing_CBD_with_B-5906_approaching_(20211016171955)_(1).jpg' },
      { km: 3100,  name: "Xi'an", emoji: '🏺',
        lat: 34.34, lon: 108.94,
        fact: 'The traditional starting point of the Silk Road, and home of the Terracotta Army.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/32/City_wall_of_Xi%27an_51550-Xian_%2827959363326%29.jpg/960px-City_wall_of_Xi%27an_51550-Xian_%2827959363326%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'xiquinhosilva, CC BY 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:City_wall_of_Xi%27an_51550-Xian_(27959363326).jpg' },
      { km: 4600,  name: 'Dunhuang', emoji: '🏜️',
        lat: 40.14, lon: 94.66,
        fact: 'The nearby Mogao Caves hold about 1,000 years of Buddhist art.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cc/Jiucenglou_of_Mogao_Caves.jpg/960px-Jiucenglou_of_Mogao_Caves.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: '慕尼黑啤酒, CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:Jiucenglou_of_Mogao_Caves.jpg' },
      { km: 6200,  name: 'Kashgar', emoji: '🐫',
        lat: 39.47, lon: 75.99,
        fact: 'The Silk Road routes north and south of the Taklamakan Desert met here.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/7/7d/H%C3%ABytgah_Mosque%2C_Kashi_%2820230923100109%29.jpg/960px-H%C3%ABytgah_Mosque%2C_Kashi_%2820230923100109%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'N509FZ, CC BY-SA 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:H%C3%ABytgah_Mosque,_Kashi_(20230923100109).jpg' },
      { km: 6900,  name: 'Samarkand', emoji: '🕌',
        lat: 39.65, lon: 66.96,
        fact: 'The Registan square is framed by three tiled madrasas.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/8/8c/RegistanSquare_Samarkand.jpg/960px-RegistanSquare_Samarkand.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Gustavo Jeronimo, CC BY 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:RegistanSquare_Samarkand.jpg' },
      { km: 8400,  name: 'Tehran', emoji: '🏔️',
        lat: 35.69, lon: 51.39,
        fact: 'The city sits at the foot of the Alborz mountains.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/a/ae/North_of_Tehran_Skyline_view.jpg/960px-North_of_Tehran_Skyline_view.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Ninara, CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:North_of_Tehran_Skyline_view.jpg' },
      { km: 9900,  name: 'Cappadocia', emoji: '🎈',
        lat: 38.65, lon: 34.83,
        fact: 'People carved homes and churches into its soft volcanic rock.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/5/59/Cappadocia_balloon_trip%2C_Ortahisar_Castle_%2811893715185%29.jpg/960px-Cappadocia_balloon_trip%2C_Ortahisar_Castle_%2811893715185%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Arian Zwegers, CC BY 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:Cappadocia_balloon_trip,_Ortahisar_Castle_(11893715185).jpg' },
      { km: 10400, name: 'Istanbul', emoji: '🌉',
        lat: 41.01, lon: 28.98,
        fact: 'The city sits on two continents, Europe and Asia.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/cb/Historical_peninsula_and_modern_skyline_of_Istanbul.jpg/960px-Historical_peninsula_and_modern_skyline_of_Istanbul.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Hunanuk, CC0',
        source: 'https://commons.wikimedia.org/wiki/File:Historical_peninsula_and_modern_skyline_of_Istanbul.jpg' },
      { km: 11000, name: 'Athens', emoji: '🏛️',
        lat: 37.98, lon: 23.73,
        fact: 'The Parthenon was built in the 5th century BC.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/68/Athens_Acropolis_at_Daybreak.jpg/960px-Athens_Acropolis_at_Daybreak.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Andrew Parlette, CC BY 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Athens_Acropolis_at_Daybreak.jpg' },
      { km: 12000, name: 'Rome', emoji: '🍝',
        lat: 41.9, lon: 12.5,
        fact: 'The Colosseum could hold around 50,000 spectators.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/c/c7/Rom_%28IT%29%2C_Kolosseum_--_2024_--_0610.jpg/960px-Rom_%28IT%29%2C_Kolosseum_--_2024_--_0610.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Anil Öztas, CC BY 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Rom_(IT),_Kolosseum_--_2024_--_0610.jpg' },
      { km: 12250, name: 'Florence', emoji: '🎨',
        lat: 43.77, lon: 11.26,
        fact: "Brunelleschi's cathedral dome is still the largest brick dome in the world.",
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/3/3a/Firenze_-_Piazzale_Michelangelo%2C_Firenze%2C_Italy_-_April_6%2C_2015_02.jpg/960px-Firenze_-_Piazzale_Michelangelo%2C_Firenze%2C_Italy_-_April_6%2C_2015_02.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Giorgio Galeotti, CC BY 4.0',
        source: 'https://commons.wikimedia.org/wiki/File:Firenze_-_Piazzale_Michelangelo,_Firenze,_Italy_-_April_6,_2015_02.jpg' },
      { km: 12650, name: 'the Swiss Alps', emoji: '⛰️',
        lat: 46.55, lon: 7.98,
        fact: 'The Matterhorn rises to 4,478 m.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/60/Matterhorn_from_Domh%C3%BCtte_-_2.jpg/960px-Matterhorn_from_Domh%C3%BCtte_-_2.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'chil (Camptocamp) and Zacharie Grossen, CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:Matterhorn_from_Domh%C3%BCtte_-_2.jpg' },
      { km: 13150, name: 'Paris', emoji: '🥐',
        lat: 48.86, lon: 2.35,
        fact: "The Eiffel Tower was built for the 1889 World's Fair and was meant to be temporary.",
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/4/4b/La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg/960px-La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques%2C_Paris_ao%C3%BBt_2014_%282%29.jpg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Yann Caradec, CC BY-SA 2.0',
        source: 'https://commons.wikimedia.org/wiki/File:La_Tour_Eiffel_vue_de_la_Tour_Saint-Jacques,_Paris_ao%C3%BBt_2014_(2).jpg' },
      { km: 13500, name: 'London', emoji: '🎡',
        lat: 51.51, lon: -0.13,
        fact: 'Big Ben is the name of the bell, not the tower.',
        photo: 'https://thumb.wikimedia.org/wikipedia/commons/thumb/6/67/London_Skyline_%28125508655%29.jpeg/960px-London_Skyline_%28125508655%29.jpeg?utm_source=en.wikipedia.org&utm_campaign=api&utm_content=thumbnail',
        credit: 'Ilya Grigorik, CC BY-SA 3.0',
        source: 'https://commons.wikimedia.org/wiki/File:London_Skyline_(125508655).jpeg' },
    ],
  },
};

// Monthly bid week. Keep in step with BID_RULES in index.html (a test checks).
const BID_RULES_ = {
  FIRST_MONTH: '2027-01',
  LEVEL_WEEKS: 8,      // your level = average effort km a week over this many weeks
  MIN_WEEKS: 4,        // a new joiner needs this much history before bidding
  LEVEL_FLOOR: 10,
  MAX_STRETCH: 2,      // goal / level counts up to this
  MAX_OVER: 1.5,       // later weeks: actual / goal counts up to this
  MISSED_SHARE: 0.5,   // later weeks are worth this much after a missed bid week
  // Effort km = km x factor. Types not listed count 1:1 (runs, paddle sports and the rest).
  FACTORS: {
    ride: 1 / 3, virtualride: 1 / 3, gravelride: 1 / 3, mountainbikeride: 1 / 3,
    ebikeride: 1 / 5, emountainbikeride: 1 / 5,
    alpineski: 1 / 5, backcountryski: 1 / 5, nordicski: 1 / 5, snowboard: 1 / 5,
    swim: 4,
  },
};

const CONFIG = {
  // YEAR, targets, name and route are filled in by applySeason_ below.
  YEAR: 0,
  // Each athlete's target is the year in km (2027 -> 2,027 km).
  // Group target = number of registered athletes x this.
  INDIVIDUAL_TARGET_KM: 0,

  // Optional group stretch goal per year, shown once the group target is reached.
  STRETCH_TARGETS_KM: { 2026: 11000, 2027: 13500 },

  // Awards ceremony date for each year's New Year email, e.g. 2027: '8 January'.
  // Leave a year out and the email does not mention a ceremony.
  AWARDS_CEREMONY: { 2026: '3 January' },

  CHALLENGE_NAME: '',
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
  BIDS_SHEET: 'Bids',
  CHALLENGE_SHEET: 'Challenge',

  // 'activity:read' excludes activities set to "Only You"; 'activity:read_all' would include them.
  STRAVA_SCOPE: 'activity:read',

  // Daily sync looks back this far (the invite backfill goes back to 1 January).
  SYNC_WINDOW_DAYS: 30,

  // Set from ROUTES by applySeason_.
  ROUTE_BASE_KM: 0,
  ROUTE_DESCRIPTION: '',
  LANDMARKS: [],
};

function applySeason_(year) {
  const route = ROUTES[year];
  CONFIG.YEAR = year;
  CONFIG.INDIVIDUAL_TARGET_KM = year;
  CONFIG.CHALLENGE_NAME = route.title || year + 'km Challenge';
  CONFIG.ROUTE_BASE_KM = route.baseKm;
  CONFIG.ROUTE_DESCRIPTION = route.description;
  CONFIG.LANDMARKS = route.landmarks;
}

applySeason_(Date.now() >= SEASON_2027_START_ ? 2027 : 2026);
