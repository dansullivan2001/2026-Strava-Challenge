// Run: node apps-script/test/logic.test.js
// Loads Logic.gs (which uses no Apps Script services) and checks it.
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const assert = require('assert');

const ctx = vm.createContext({ console });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Logic.gs'), 'utf8'), ctx);
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'Config.gs'), 'utf8'), ctx);
const L = name => vm.runInContext(name, ctx);
const CONFIG = L('CONFIG'); // top-level const is not a property of the context object
L('applySeason_')(2026);

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('ok  ' + name); }

test('mondayOf_ and week bounds', () => {
  assert.strictEqual(L('mondayOf_')('2026-10-06'), '2026-10-05'); // Tuesday
  assert.strictEqual(L('mondayOf_')('2026-10-11'), '2026-10-05'); // Sunday
  assert.strictEqual(L('mondayOf_')('2026-10-05'), '2026-10-05'); // Monday
  assert.strictEqual(L('addDays_')('2026-12-30', 3), '2027-01-02');
});

test('dayOfYear_ and daysInYear_', () => {
  assert.strictEqual(L('dayOfYear_')('2026-10-06'), 279);
  assert.strictEqual(L('daysInYear_')(2028), 366);
  assert.strictEqual(L('daysInYear_')(2027), 365);
});

const athletes = [{ id: '1', name: 'Ann' }, { id: '2', name: 'Bob' }];
const baseOpts = { year: 2027, today: '2027-03-14', includedTypes: ['run', 'ride'], individualTarget: 2027 };

test('computeStats: totals, exclusions, year filter, week window, group target', () => {
  const acts = [
    { athlete: 'Ann', type: 'Run', distance: 10, date: '2027-03-08' },   // week (Mon)
    { athlete: 'Ann', type: 'Walk', distance: 50, date: '2027-03-09' },  // excluded
    { athlete: 'Bob', type: 'Ride', distance: 40, date: '2027-03-14' },  // week (Sun)
    { athlete: 'Bob', type: 'Run', distance: 5, date: '2027-03-07' },    // previous week
    { athlete: 'Bob', type: 'Run', distance: 99, date: '2026-12-31' },   // wrong year
    { athlete: 'Zed', type: 'Run', distance: 7, date: '2027-03-10' },    // not joined yet: still counted
  ];
  const s = L('computeStats')(acts, athletes, baseOpts);
  assert.strictEqual(s.groupTarget, 6081);
  assert.strictEqual(s.groupTotal, 62);
  const ann = s.athletes.find(a => a.name === 'Ann');
  const bob = s.athletes.find(a => a.name === 'Bob');
  assert.strictEqual(ann.ytd, 10);
  assert.strictEqual(ann.weekKm, 10);
  assert.strictEqual(bob.ytd, 45);
  assert.strictEqual(bob.weekKm, 40);
  assert.strictEqual(s.athletes[0].name, 'Bob'); // sorted by week km
  assert.strictEqual(s.weekStart, '2027-03-08');
});

test('computeStats: pace fraction by year', () => {
  const mk = today => L('computeStats')([], athletes, Object.assign({}, baseOpts, { today }));
  assert.ok(Math.abs(mk('2027-12-31').pctOfYear - 1) < 1e-9);
  assert.strictEqual(mk('2028-01-05').pctOfYear, 1);
  assert.strictEqual(mk('2026-12-01').pctOfYear, 0);
});

test('reachedOn dates and celebrations fire once', () => {
  const acts = [
    { athlete: 'Ann', type: 'Run', distance: 2000, date: '2027-06-01' },
    { athlete: 'Ann', type: 'Run', distance: 30, date: '2027-06-20' },
    { athlete: 'Bob', type: 'Run', distance: 100, date: '2027-06-21' },
  ];
  const o = Object.assign({}, baseOpts, { today: '2027-06-27' });
  const s = L('computeStats')(acts, athletes, o);
  assert.strictEqual(s.athletes.find(a => a.name === 'Ann').reachedOn, '2027-06-20');
  assert.strictEqual(s.groupReachedOn, null);

  const c1 = L('decideCelebrations')(s, []);
  assert.deepStrictEqual(Array.from(c1.athletes, a => a.name), ['Ann']);
  assert.strictEqual(c1.group, false);
  const c2 = L('decideCelebrations')(s, c1.flagsToSet);
  assert.strictEqual(c2.athletes.length, 0);
});

test('group celebration at 5 x year, once only', () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ id: String(i), name: n }));
  const acts = five.map((a, i) => ({ athlete: a.name, type: 'Run', distance: 2027, date: '2027-0' + (i + 1) + '-01' }));
  const o = { year: 2027, today: '2027-12-20', includedTypes: ['run', 'ride'], individualTarget: 2027 };
  const s = L('computeStats')(acts, five, o);
  assert.strictEqual(s.groupTarget, 10135);
  assert.strictEqual(s.groupTotal, 10135);
  const c = L('decideCelebrations')(s, []);
  assert.strictEqual(c.group, true);
  assert.strictEqual(c.athletes.length, 5);
  assert.strictEqual(L('decideCelebrations')(s, c.flagsToSet).group, false);
});

test('2027 route uses fixed distances and matches the dashboard', () => {
  const route = L('ROUTES')[2027];
  assert.strictEqual(L('currentLandmark_')(route.landmarks, route.baseKm, 12162, 12162).name, 'Rome');
  assert.strictEqual(L('currentLandmark_')(route.landmarks, route.baseKm, 10135, 13500).name, 'London');
  assert.strictEqual(route.landmarks[route.landmarks.length - 1].km, CONFIG.STRETCH_TARGETS_KM[2027]);
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const block = html.slice(html.indexOf('  2027: {\n    athletes'), html.indexOf('const SEASON = '));
  const onPage = [...block.matchAll(/km: (\d+),\s+name: (['"])(.*?)\2/g)].map(m => m[1] + ' ' + m[3]);
  assert.strictEqual(onPage.join('|'), route.landmarks.map(l => l.km + ' ' + l.name).join('|'));
});

test('season start matches the dashboard', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const onPage = html.match(/const SEASON_2027_START = Date\.UTC\(([^)]*)\)/)[1];
  assert.strictEqual(onPage, '2027, 0, 3, 21, 5');
  assert.strictEqual(L('SEASON_2027_START_'), Date.UTC(2027, 0, 3, 21, 5));
});

test('Silk Road email: banner, postcards for new stops, map and people', () => {
  const stops = L('ROUTES')[2027].landmarks;
  stops.forEach(s => ['lat', 'lon', 'fact', 'photo', 'credit', 'source'].forEach(k => assert.ok(s[k] !== undefined, s.name + ' ' + k)));
  assert.deepStrictEqual(Array.from(L('newStops_')(stops, 0, 150), s => s.name), ['Tokyo', 'Mount Fuji']);
  assert.deepStrictEqual(Array.from(L('newStops_')(stops, 150, 650), s => s.name), []);
  assert.strictEqual(L('pointAlong_')(stops, 99999).lon, -0.13);

  const two = [{ id: '1', name: 'Ann Able' }, { id: '2', name: 'Bob Baker' }];
  const o = { year: 2027, today: '2027-03-14', includedTypes: ['run'], individualTarget: 2027 };
  const s = L('computeStats')([
    { athlete: 'Ann Able', type: 'run', distance: 600, date: '2027-02-01' },
    { athlete: 'Bob Baker', type: 'run', distance: 150, date: '2027-03-10' },
  ], two, o);
  assert.strictEqual(s.groupBeforeWeek, 600);
  const m = L('buildEmail')(s, L('decideCelebrations')(s, []),
    { dashboardUrl: 'https://example.com/', landmarks: stops, routeBaseKm: 0, challengeName: 'Silk Road 2027', mapCid: 'routemap' });
  assert.ok(m.html.includes('Greetings from Hiroshima'));
  assert.ok(!m.html.includes('Greetings from Tokyo'));
  assert.ok(m.html.includes('cid:routemap'));
  assert.ok(m.html.includes('● B</span> Bob Baker 150 km'));
  assert.ok(m.subject.startsWith('Silk Road 2027 weekly summary'));
});

test('2027 joiners are left out of 2026', () => {
  const list = [{ name: 'Old', joinedAt: '2026-12-14T10:00:00Z' }, { name: 'New', joinedAt: '2026-12-29T10:00:00Z' }];
  assert.strictEqual(L('athletesFor_')(2026, list).length, 1);
  assert.strictEqual(L('athletesFor_')(2027, list).length, 2);
});

test('landmark scales with the group target', () => {
  const lm = CONFIG.LANDMARKS;
  assert.strictEqual(L('currentLandmark_')(lm, 10130, 10130, 4400).name, 'London');
  // A target of 20260 doubles the route: Tromsø moves to 4440 km, so 4400 km is still at Svalbard.
  assert.strictEqual(L('currentLandmark_')(lm, 10130, 20260, 4400).name, 'Svalbard');
  assert.strictEqual(L('currentLandmark_')(lm, 10130, 10130, 0).name, 'the North Pole');
});

test('buildEmail: variants, escaping, subjects', () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ id: String(i), name: n }));
  const emailOpts = { dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: '2027km Challenge' };
  const o = { year: 2027, today: '2027-12-20', includedTypes: ['run', 'ride'], individualTarget: 2027 };

  // normal week
  let s = L('computeStats')([{ athlete: 'A', type: 'Run', distance: 12, date: '2027-12-19' }], five, o);
  let m = L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts);
  assert.ok(/weekly summary/.test(m.subject));
  assert.ok(!/Challenge complete/.test(m.html));

  // XSS in a name
  const evil = [{ id: '9', name: '<script>alert(1)</script>' }];
  s = L('computeStats')([], evil, o);
  m = L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts);
  assert.ok(!m.html.includes('<script>'));
  assert.ok(m.html.includes('&lt;script&gt;'));

  // individual celebration
  s = L('computeStats')([{ athlete: 'A', type: 'Run', distance: 2027, date: '2027-12-18' }], five, o);
  m = L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts);
  assert.ok(/reached 2,027 km/.test(m.subject));
  assert.ok(m.html.includes('individual target'));

  // group celebration
  const acts = five.map(a => ({ athlete: a.name, type: 'Run', distance: 2027, date: '2027-12-18' }));
  s = L('computeStats')(acts, five, o);
  m = L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts);
  assert.ok(/Challenge complete/.test(m.subject));
  assert.ok(m.html.includes('Challenge complete!'));
  assert.ok(m.html.includes('10,135'));
});

test('headcount includes people not yet rejoined; names match the sheet', () => {
  const acts = ['A', 'B', 'C', 'D', 'E'].map(n => ({ athlete: n, type: 'Run', distance: 500, date: '2027-02-01' }));
  const s = L('computeStats')(acts, [{ id: '1', name: 'A' }], baseOpts);
  assert.strictEqual(s.groupTarget, 10135);
  assert.strictEqual(L('decideCelebrations')(s, []).group, false);
  assert.strictEqual(L('canonicalName_')(' ben  toogood ', ['Ben Toogood']), 'Ben Toogood');
  assert.strictEqual(L('canonicalName_')('New Person', ['Ben Toogood']), 'New Person');
});

test('distance race: finishers only, ranked, gaps, movement, lead change, final', () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ id: String(i), name: n }));
  const emailOpts = { dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: '2026km Challenge' };
  const o = { year: 2026, today: '2026-12-20', includedTypes: ['run', 'ride'], individualTarget: 2026 };
  const base = [
    { athlete: 'A', type: 'Run', distance: 2500, date: '2026-11-01' },
    { athlete: 'B', type: 'Run', distance: 2400, date: '2026-11-01' },
    { athlete: 'C', type: 'Run', distance: 2100, date: '2026-11-01' },
    { athlete: 'D', type: 'Run', distance: 1900, date: '2026-11-01' }, // not past the target
  ];
  const run = (extra, today) => {
    const s = L('computeStats')(base.concat(extra), five, Object.assign({}, o, today ? { today } : {}));
    // These targets were already celebrated, so the subject is free for the race.
    const flags = ['A', 'B', 'C', 'D', 'E'].map(n => L('flagAthlete_')(n, 2026));
    return { s, race: L('distanceRace_')(s), m: L('buildEmail')(s, L('decideCelebrations')(s, flags), emailOpts) };
  };

  // B overtakes A this week
  let r = run([{ athlete: 'B', type: 'Ride', distance: 150, date: '2026-12-16' }]);
  assert.deepStrictEqual(Array.from(r.race, x => x.name), ['B', 'A', 'C']);
  assert.strictEqual(r.race[1].gap, 50);
  assert.strictEqual(r.race[0].move, 1);
  assert.strictEqual(r.race[1].move, -1);
  assert.strictEqual(r.race[2].move, 0);
  assert.ok(r.m.html.includes('Race for the most km in 2026'));
  assert.ok(r.m.html.includes('50.0 km behind'));
  assert.ok(!/>D</.test(r.m.html.split('Race for the most km')[1]));
  assert.strictEqual(r.m.subject, '👑 B takes the lead in the distance race');

  // No lead change: ordinary subject. D crosses the target this week and enters as NEW.
  r = run([{ athlete: 'D', type: 'Run', distance: 200, date: '2026-12-15' }]);
  assert.deepStrictEqual(Array.from(r.race, x => x.name), ['A', 'B', 'C', 'D']);
  assert.strictEqual(r.race[3].move, null);
  assert.ok(r.m.html.includes('NEW'));
  assert.ok(/weekly summary/.test(r.m.subject));

  // Final email of the year
  r = run([], '2027-01-01');
  assert.ok(r.m.html.includes('Final standings: most km in 2026'));
  assert.strictEqual(r.m.subject, '👑 A wins the 2026 distance race with 2,500 km');

  // Fewer than two finishers: no race section
  const s = L('computeStats')([{ athlete: 'A', type: 'Run', distance: 2500, date: '2026-11-01' }], five, o);
  assert.strictEqual(L('distanceRace_')(s).length, 0);
  assert.ok(!L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts).html.includes('Race for the most km'));
});

test('stretch goal: tracked after the group target, km a day, celebrated once, final', () => {
  const five = ['A', 'B', 'C', 'D', 'E'].map((n, i) => ({ id: String(i), name: n }));
  const emailOpts = { dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: '2026km Challenge' };
  const o = { year: 2026, today: '2026-12-14', includedTypes: ['run'], individualTarget: 2026, stretchTarget: 11000 };
  const acts = km => five.map(a => ({ athlete: a.name, type: 'Run', distance: km / 5, date: '2026-12-01' }));
  const done = [L('flagGroup_')(2026)].concat(five.map(a => L('flagAthlete_')(a.name, 2026)));
  const mail = (s, flags) => L('buildEmail')(s, L('decideCelebrations')(s, flags), emailOpts);

  // Below the group target: stretch goal not shown yet
  let s = L('computeStats')(acts(9000), five, o);
  assert.strictEqual(s.stretchTarget, 11000);
  assert.ok(mail(s, []).html.includes('Road to 10,130 km'));
  assert.ok(!mail(s, []).html.includes('Next stop'));
  assert.ok(!mail(s, []).html.includes('Stretch goal'));

  // Past the group target: 17 days left after 14 Dec, 340 km to go = 20 km a day
  s = L('computeStats')(acts(10660), five, o);
  assert.strictEqual(s.daysLeft, 17);
  let m = mail(s, done);
  assert.ok(m.html.includes('🚀 Stretch goal: 11,000 km'));
  assert.ok(m.html.includes('340.0 km</strong> to go'));
  assert.ok(m.html.includes('20.0 km a day'));
  assert.ok(m.html.includes('10,130 km group target was reached on 1 Dec'));
  assert.ok(m.html.includes('Passed the finish line'));
  assert.ok(m.html.includes('Next stop: <strong>340 km</strong> to the stretch goal 🚀'));
  assert.strictEqual(L('decideCelebrations')(s, done).stretch, false);

  // Reached: celebrated once
  s = L('computeStats')(acts(11050), five, o);
  const c = L('decideCelebrations')(s, done);
  assert.strictEqual(c.stretch, true);
  assert.ok(c.flagsToSet.includes('celebrated:stretch:2026'));
  m = mail(s, done);
  assert.ok(/Stretch goal smashed! 11,050 km/.test(m.subject));
  assert.ok(m.html.includes('reached on 1 Dec!'));
  assert.ok(m.html.includes('Passed the stretch goal 🚀'));
  assert.ok(!m.html.includes('Next stop'));
  assert.strictEqual(L('decideCelebrations')(s, done.concat(c.flagsToSet)).stretch, false);

  // Year over and short
  s = L('computeStats')(acts(10900), five, Object.assign({}, o, { today: '2027-01-03' }));
  assert.strictEqual(s.daysLeft, 0);
  assert.ok(mail(s, done).html.includes('finished <strong>100.0 km</strong> short'));

  // A stretch goal not above the group target is ignored
  s = L('computeStats')(acts(10660), five, Object.assign({}, o, { stretchTarget: 10000 }));
  assert.strictEqual(s.stretchTarget, 0);
  assert.ok(!mail(s, done).html.includes('Stretch goal'));
});

test('biggest walker: walks and hikes only, never counted, New Year email only', () => {
  const emailOpts = { dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: '2026km Challenge' };
  const o = { year: 2026, today: '2026-12-27', includedTypes: CONFIG.INCLUDED_TYPES, walkingTypes: CONFIG.WALKING_TYPES, individualTarget: 2026 };
  const acts = [
    { athlete: 'Ann', type: 'Walk', distance: 10, date: '2026-03-01' },
    { athlete: 'Ann', type: 'Run', distance: 100, date: '2026-03-01' },
    { athlete: 'Bob', type: 'Walk', distance: 8, date: '2026-03-01' },
    { athlete: 'Bob', type: 'Hike', distance: 7, date: '2026-12-31' },
    { athlete: 'Bob', type: 'Walk', distance: 99, date: '2025-12-31' }, // wrong year
  ];
  const run = (today, newYear) => {
    const s = L('computeStats')(acts, athletes, Object.assign({}, o, { today }));
    return { s, m: L('buildEmail')(s, L('decideCelebrations')(s, []), Object.assign({ newYear }, emailOpts)) };
  };
  let r = run('2026-12-27');
  assert.ok(!r.m.html.includes('Biggest Walker'));
  assert.strictEqual(r.s.groupTotal, 100);
  assert.deepStrictEqual(Array.from(L('walkers_')(r.s), x => [x.name, x.walkKm].join()), ['Bob,15', 'Ann,10']);
  r = run('2027-01-01', true);
  assert.ok(r.m.html.includes('Biggest Walker 2026</h2>'));
  assert.ok(r.m.html.includes('<strong>Bob</strong>: 15.0 km'));
  assert.ok(r.m.html.includes('Also ambling: Ann 10.0 km'));
  CONFIG.WALKING_TYPES.forEach(t => assert.ok(!CONFIG.INCLUDED_TYPES.includes(t)));
});

test('New Year email: results first, own subject, week ends 31 Dec', () => {
  const emailOpts = { dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: '2026km Challenge', newYear: true, ceremony: CONFIG.AWARDS_CEREMONY[2026] };
  const o = { year: 2026, today: '2027-01-01', includedTypes: ['run'], walkingTypes: ['walk'], individualTarget: 2026 };
  const acts = [
    { athlete: 'Ann', type: 'Run', distance: 2500, date: '2026-11-01' },
    { athlete: 'Bob', type: 'Run', distance: 2100, date: '2026-12-31' },
    { athlete: 'Bob', type: 'Walk', distance: 5, date: '2026-12-31' },
  ];
  const s = L('computeStats')(acts, athletes, o);
  const m = L('buildEmail')(s, L('decideCelebrations')(s, []), emailOpts);
  assert.strictEqual(m.subject, '🎆 Happy New Year! Ann wins the 2026 distance race with 2,500 km');
  assert.ok(m.html.includes('Happy New Year!'));
  assert.ok(m.html.includes('trophy ceremony on 3 January'));
  assert.ok(!L('buildEmail')(s, L('decideCelebrations')(s, []), Object.assign({}, emailOpts, { ceremony: '' })).html.includes('ceremony'));
  assert.ok(m.html.includes('28 Dec – 31 Dec'));
  assert.ok(!m.html.includes('Weekly Summary'));
  assert.ok(m.html.indexOf('Final standings') < m.html.indexOf('Biggest Walker 2026</h2>'));
  assert.ok(m.html.indexOf('Biggest Walker') < m.html.indexOf('The final week'));
});

test('activity types match the dashboard', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const list = vm.runInNewContext(html.match(/const INCL_TYPES = (\[[\s\S]*?\]);/)[1]);
  assert.deepStrictEqual(Array.from(CONFIG.INCLUDED_TYPES), Array.from(list));
  const walk = vm.runInNewContext(html.match(/const WALK_TYPES = (\[[\s\S]*?\]);/)[1]);
  assert.deepStrictEqual(Array.from(CONFIG.WALKING_TYPES), Array.from(walk));
});

const bidRules = Object.assign({ includedTypes: CONFIG.INCLUDED_TYPES }, L('BID_RULES_'));
const run = (athlete, date, distance, type) => ({ athlete, date, distance, type: type || 'Run' });
// Eight weeks of `km` a week, ending Sunday 27 December 2026 (the level for January 2027).
const history = (name, km) => Array.from({ length: 8 }, (_, i) => run(name, L('addDays_')('2026-11-02', 7 * i), km));

test('bid weeks: first full week of the month, bids open Friday to Sunday', () => {
  assert.strictEqual(L('bidMonday_')('2027-01'), '2027-01-04');
  assert.strictEqual(L('bidMonday_')('2027-02'), '2027-02-01');
  const w = d => L('bidWindow_')(d, bidRules);
  assert.strictEqual(w('2026-12-31').open, false);
  assert.strictEqual(w('2027-01-01').open, true);
  assert.strictEqual(w('2027-01-03').open, true);
  assert.strictEqual(w('2027-01-04').open, false);
  assert.strictEqual(w('2027-01-04').month, '2027-02');
  assert.strictEqual(w('2027-01-29').open, true);
  assert.strictEqual(w('2026-06-01').month, '2027-01'); // nothing before the first month
});

test('level: effort km across the year boundary, floor, new joiners', () => {
  const lvl = acts => L('level_')(acts, 'Ann', '2027-01-04', bidRules);
  assert.strictEqual(lvl(history('Ann', 40)), 40);
  // A ride counts a third, a swim four times, a walk not at all, and 28 December is too late.
  const mixed = history('Ann', 30).concat([
    run('Ann', '2026-12-22', 240, 'Ride'), run('Ann', '2026-12-22', 2, 'Swim'),
    run('Ann', '2026-12-22', 50, 'Walk'), run('Ann', '2026-12-28', 500)]);
  assert.ok(Math.abs(lvl(mixed) - 41) < 1e-9);
  assert.strictEqual(lvl([run('Ann', '2026-01-01', 5)]), 10); // long quiet spell: floor
  assert.strictEqual(lvl([run('Ann', '2026-12-08', 60)]), null); // three weeks of history
  assert.strictEqual(lvl([run('Ann', '2026-12-01', 60)]), 15); // four weeks
  assert.strictEqual(lvl([]), null);
});

test('bid points: progressive, capped at double', () => {
  const p = g => L('bidPoints_')(g, 40, bidRules);
  assert.strictEqual(p(20), 25);
  assert.strictEqual(p(40), 100);
  assert.strictEqual(p(60), 225);
  assert.strictEqual(p(80), 400);
  assert.strictEqual(p(200), 400);
});

const bid = { name: 'Ann', month: '2027-01', goal: 60, level: 40 };
const score = (acts, today) => L('monthScore_')(acts, bid, today, bidRules);

test('month score: hit, later weeks in proportion and capped, short week scores nothing', () => {
  const acts = [
    run('Ann', '2027-01-04', 60),  // bid week: 225
    run('Ann', '2027-01-11', 72),  // 270
    run('Ann', '2027-01-18', 59),  // short: 0
    run('Ann', '2027-01-31', 300), // week of 25 January, capped: 337.5
    run('Ann', '2027-02-01', 90),  // February's bid week: not January's
  ];
  assert.strictEqual(score(acts, '2027-01-05').status, 'hit');
  assert.strictEqual(score(acts, '2027-01-10').points, 225);
  assert.strictEqual(score(acts, '2027-01-17').points, 495);
  assert.strictEqual(score(acts, '2027-02-07').points, 832.5);
});

test('month score: a missed bid week halves the later weeks', () => {
  const acts = [run('Ann', '2027-01-04', 59), run('Ann', '2027-01-11', 60)];
  assert.strictEqual(score(acts, '2027-01-10').status, 'pending'); // Sunday: still time
  assert.strictEqual(score(acts, '2027-01-11').status, 'missed');
  assert.strictEqual(score(acts, '2027-01-17').points, 112.5);
});

const bids = [bid, { name: 'Bob', month: '2027-01', goal: 20, level: 20 }, { name: 'Ann', month: '2027-02', goal: 40, level: 40 }];
const bidActs = [run('Ann', '2027-01-05', 61), run('Bob', '2027-01-12', 90, 'Ride'), run('Ann', '2027-02-02', 40)];

test('bid league and email section', () => {
  const t = L('bidTable_')(bidActs, bids, '2027-02-07', bidRules);
  assert.strictEqual(t.month, '2027-02');
  assert.deepStrictEqual(Array.from(t.rows, r => [r.name, r.total, r.monthPoints].join()), ['Ann,325,100', 'Bob,75,0']);

  const s = L('computeStats')([], athletes, baseOpts);
  const mail = today => L('buildEmail')(s, L('decideCelebrations')(s, []), {
    dashboardUrl: 'https://example.com/', landmarks: CONFIG.LANDMARKS, routeBaseKm: 10130, challengeName: 'x',
    bidding: { table: L('bidTable_')(bidActs, bids, today, bidRules), window: L('bidWindow_')(today, bidRules), today },
  }).html;
  assert.ok(mail('2027-01-31').includes('close at midnight'));
  assert.ok(!mail('2027-01-24').includes('close at midnight'));
  assert.ok(mail('2027-01-24').includes('Monthly bid week'));
});

test('no weekly distance shown before the first bid week', () => {
  const week = today => L('bidTable_')([run('Ann', '2027-01-01', 12), run('Ann', '2027-01-05', 7)], [bid], today, bidRules).rows[0].weekKm;
  assert.strictEqual(week('2027-01-03'), null);
  assert.strictEqual(week('2027-01-05'), 7);
});

test('the examples on the rules page are right', () => {
  const month = (goal, kms) => L('monthScore_')(
    kms.map((km, i) => run('Ann', L('addDays_')('2027-01-04', 7 * i), km)),
    { name: 'Ann', month: '2027-01', goal, level: 40 }, '2027-01-31', bidRules).points;
  assert.strictEqual(month(60, [62, 72, 50, 100]), 832.5);
  assert.strictEqual(month(60, [55, 60, 75, 40]).toFixed(1), '253.1');
  assert.strictEqual(month(40, [60, 60, 60, 60]), 550);
  assert.strictEqual(month(60, [60, 60, 60, 60]), 900);
  assert.strictEqual(month(65, [60, 60, 60, 60]), 0);
});

test('dashboard bid scoring matches Logic.gs', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', '..', 'index.html'), 'utf8');
  const page = vm.createContext({});
  vm.runInContext(html.split('// BIDS-START')[1].split('// BIDS-END')[0], page);
  const rules = vm.runInContext('BID_RULES', page);
  ['MAX_STRETCH', 'MAX_OVER', 'MISSED_SHARE'].forEach(k => assert.strictEqual(rules[k], bidRules[k], k));
  assert.strictEqual(JSON.stringify(rules.FACTORS), JSON.stringify(bidRules.FACTORS));
  ['2027-01-02', '2027-01-08', '2027-01-17', '2027-01-31', '2027-02-07'].forEach(today => {
    assert.strictEqual(
      JSON.stringify(vm.runInContext('bidTable', page)(bidActs, bids, today, CONFIG.INCLUDED_TYPES)),
      JSON.stringify(L('bidTable_')(bidActs, bids, today, bidRules)), today);
  });
});

console.log('\n' + passed + ' tests passed');
