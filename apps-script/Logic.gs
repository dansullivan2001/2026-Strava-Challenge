/**
 * Pure logic. Uses no Apps Script services, so it is unit-tested in Node
 * (see test/logic.test.js). Dates are 'YYYY-MM-DD' strings throughout.
 */

// ── Dates ────────────────────────────────────────────────────────────────

function pad2_(n) { return (n < 10 ? '0' : '') + n; }

function isoDate_(y, m, d) { return y + '-' + pad2_(m) + '-' + pad2_(d); }

function parseIso_(s) {
  const p = s.split('-').map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]);
}

function addDays_(iso, n) {
  const d = new Date(parseIso_(iso) + n * 86400000);
  return isoDate_(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate());
}

function mondayOf_(iso) {
  const dow = new Date(parseIso_(iso)).getUTCDay(); // 0 = Sunday
  return addDays_(iso, -((dow + 6) % 7));
}

function dayOfYear_(iso) {
  const y = Number(iso.slice(0, 4));
  return Math.round((parseIso_(iso) - Date.UTC(y, 0, 1)) / 86400000) + 1;
}

function daysInYear_(y) {
  return ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0) ? 366 : 365;
}

const MONTHS_ = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function fmtDay_(iso) {
  return Number(iso.slice(8, 10)) + ' ' + MONTHS_[Number(iso.slice(5, 7)) - 1];
}

// ── Formatting ───────────────────────────────────────────────────────────

function esc_(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function fmtInt_(n) { return String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }

function fmt1_(n) { return n.toFixed(1); }

// ── Flags (which celebrations have already been sent) ────────────────────

function flagGroup_(year) { return 'celebrated:group:' + year; }

function flagStretch_(year) { return 'celebrated:stretch:' + year; }

function flagAthlete_(name, year) { return 'celebrated:athlete:' + name + ':' + year; }

/** The existing spelling of a name, ignoring case and extra spaces; otherwise the name as typed. */
function canonicalName_(typed, known) {
  const norm = s => String(s).replace(/\s+/g, ' ').trim().toLowerCase();
  return known.find(k => norm(k) === norm(typed)) || typed;
}

// ── Stats ────────────────────────────────────────────────────────────────

function reachedOn_(list, target) {
  let c = 0;
  for (let i = 0; i < list.length; i++) {
    c += list[i].km;
    if (c >= target) return list[i].date;
  }
  return null;
}

/**
 * activities: [{ athlete (name), type, distance (km), date }]
 * athletes:   [{ id, name }]  (names must be unique)
 * opts:       { year, today, includedTypes, individualTarget, stretchTarget (optional, 0 = none),
 *               walkingTypes (optional) }
 */
function computeStats(activities, athletes, opts) {
  const weekStart = mondayOf_(opts.today);
  const weekEnd = addDays_(weekStart, 6);
  const byName = new Map();
  const per = new Map();
  athletes.forEach(a => {
    byName.set(a.name, a.id);
    per.set(a.id, { id: a.id, name: a.name, ytd: 0, ytdBeforeWeek: 0, weekKm: 0, weekCount: 0, walkKm: 0, lastDate: null, reachedOn: null });
  });

  // People with activities this year who have not (re)joined still count towards the headcount.
  activities.forEach(act => {
    if (!act.athlete || !act.date || act.date.slice(0, 4) !== String(opts.year) || byName.has(act.athlete)) return;
    const id = 'sheet:' + act.athlete;
    byName.set(act.athlete, id);
    per.set(id, { id: id, name: act.athlete, ytd: 0, ytdBeforeWeek: 0, weekKm: 0, weekCount: 0, walkKm: 0, lastDate: null, reachedOn: null });
  });

  const eligible = [];
  let groupTotal = 0;
  let groupBeforeWeek = 0;
  activities.forEach(act => {
    if (!act.date || act.date.slice(0, 4) !== String(opts.year)) return;
    if (opts.includedTypes.indexOf(String(act.type || '').toLowerCase()) === -1) return;
    const km = Number(act.distance) || 0;
    if (km <= 0) return;
    groupTotal += km;
    if (act.date < weekStart) groupBeforeWeek += km;
    const id = byName.get(act.athlete);
    eligible.push({ athleteId: id === undefined ? null : id, date: act.date, km: km });
    if (id === undefined) return;
    const s = per.get(id);
    s.ytd += km;
    if (act.date < weekStart) s.ytdBeforeWeek += km;
    if (!s.lastDate || act.date > s.lastDate) s.lastDate = act.date;
    if (act.date >= weekStart && act.date <= weekEnd) { s.weekKm += km; s.weekCount++; }
  });

  // Walking is tallied separately and never added to any total above.
  const walkingTypes = opts.walkingTypes || [];
  activities.forEach(act => {
    if (!act.date || act.date.slice(0, 4) !== String(opts.year) || !byName.has(act.athlete)) return;
    if (walkingTypes.indexOf(String(act.type || '').toLowerCase()) === -1) return;
    const km = Number(act.distance) || 0;
    if (km > 0) per.get(byName.get(act.athlete)).walkKm += km;
  });

  eligible.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));

  const groupTarget = per.size * opts.individualTarget;
  const ty = Number(opts.today.slice(0, 4));
  const pctOfYear = ty > opts.year ? 1 : ty < opts.year ? 0 : dayOfYear_(opts.today) / daysInYear_(opts.year);
  const expectedKm = groupTarget * pctOfYear;
  // Only a goal beyond the group target counts as a stretch goal.
  const stretchTarget = opts.stretchTarget > groupTarget ? opts.stretchTarget : 0;
  const daysLeft = ty > opts.year ? 0 : ty < opts.year ? daysInYear_(opts.year) : daysInYear_(opts.year) - dayOfYear_(opts.today);

  const list = Array.from(per.values());
  list.forEach(s => {
    if (s.ytd >= opts.individualTarget) {
      s.reachedOn = reachedOn_(eligible.filter(e => e.athleteId === s.id), opts.individualTarget);
    }
  });
  list.sort((a, b) => b.weekKm - a.weekKm || b.ytd - a.ytd || a.name.localeCompare(b.name));

  return {
    year: opts.year,
    today: opts.today,
    weekStart: weekStart,
    weekEnd: weekEnd,
    athletes: list,
    groupTotal: groupTotal,
    groupBeforeWeek: groupBeforeWeek,
    groupTarget: groupTarget,
    individualTarget: opts.individualTarget,
    expectedKm: expectedKm,
    diffKm: groupTotal - expectedKm,
    pctOfYear: pctOfYear,
    pctOfGoal: groupTarget > 0 ? (groupTotal / groupTarget) * 100 : 0,
    groupReachedOn: groupTarget > 0 ? reachedOn_(eligible, groupTarget) : null,
    stretchTarget: stretchTarget,
    stretchReachedOn: stretchTarget ? reachedOn_(eligible, stretchTarget) : null,
    daysLeft: daysLeft, // whole days of the year after today
  };
}

/** Who is newly celebrating? flagKeys = keys already recorded as celebrated. */
function decideCelebrations(stats, flagKeys) {
  const done = new Set(flagKeys);
  const athletes = stats.athletes.filter(s =>
    s.ytd >= stats.individualTarget && !done.has(flagAthlete_(s.name, stats.year)));
  const group = stats.groupTarget > 0 && stats.groupTotal >= stats.groupTarget && !done.has(flagGroup_(stats.year));
  const stretch = !!stats.stretchTarget && stats.groupTotal >= stats.stretchTarget && !done.has(flagStretch_(stats.year));
  const flagsToSet = athletes.map(s => flagAthlete_(s.name, stats.year));
  if (group) flagsToSet.push(flagGroup_(stats.year));
  if (stretch) flagsToSet.push(flagStretch_(stats.year));
  return { group: group, stretch: stretch, athletes: athletes, flagsToSet: flagsToSet };
}

/**
 * The race for the most km among those who have reached the individual target.
 * Returns [] unless at least two have. Each entry: { name, ytd, weekKm, rank, gap, move }
 * where gap = km behind the leader and move = places gained this week (null if new to the race).
 */
function distanceRace_(stats) {
  const byKm = key => (a, b) => b[key] - a[key] || a.name.localeCompare(b.name);
  const finishers = stats.athletes.filter(s => s.reachedOn);
  if (finishers.length < 2) return [];
  const before = finishers.filter(s => s.ytdBeforeWeek >= stats.individualTarget).sort(byKm('ytdBeforeWeek'));
  const now = finishers.slice().sort(byKm('ytd'));
  return now.map((s, i) => {
    const prev = before.indexOf(s);
    return {
      name: s.name,
      ytd: s.ytd,
      weekKm: s.weekKm,
      rank: i + 1,
      gap: now[0].ytd - s.ytd,
      move: prev === -1 ? null : prev - i,
      ledBefore: prev === 0,
    };
  });
}

/** Everyone with any walking this year, furthest first. Unofficial: none of it counts. */
function walkers_(stats) {
  return stats.athletes.filter(s => s.walkKm > 0)
    .sort((a, b) => b.walkKm - a.walkKm || a.name.localeCompare(b.name));
}

function currentLandmark_(landmarks, baseKm, groupTarget, groupTotal) {
  const scale = baseKm ? groupTarget / baseKm : 1;
  let cur = landmarks[0];
  landmarks.forEach(l => { if (groupTotal >= l.km * scale) cur = l; });
  return cur;
}

// ── Email ────────────────────────────────────────────────────────────────

function progressBar_(pctOfYear, pctOfGoal) {
  const targetPct = parseFloat((pctOfYear * 100).toFixed(2));
  const progressPct = parseFloat(Math.min(pctOfGoal, 100).toFixed(2));
  const cell = (w, bg) => '<td width="' + w + '%" bgcolor="' + bg + '" style="height:24px;"></td>';
  const marker = '<td width="3" bgcolor="#000000" style="height:24px;min-width:3px;"></td>';
  let cells;
  if (progressPct >= targetPct) {
    cells = cell(targetPct, '#FC4C02') + marker +
      cell(parseFloat((progressPct - targetPct).toFixed(2)), '#FC4C02') +
      cell(parseFloat((100 - progressPct).toFixed(2)), '#e0e0e0');
  } else {
    cells = cell(progressPct, '#FC4C02') +
      cell(parseFloat((targetPct - progressPct).toFixed(2)), '#fee2e2') + marker +
      cell(parseFloat((100 - targetPct).toFixed(2)), '#e0e0e0');
  }
  return '<table width="100%" border="0" cellpadding="0" cellspacing="0" ' +
    'style="height:24px;border-radius:12px;overflow:hidden;background-color:#e0e0e0;table-layout:fixed;">' +
    '<tr style="vertical-align:middle;">' + cells + '</tr></table>';
}

// ── Who takes part ───────────────────────────────────────────────────────

/** People who joined from 28 December 2026 are 2027 joiners: they are left out of 2026. */
function athletesFor_(year, athletes) {
  return year === 2026 ? athletes.filter(a => !(a.joinedAt >= '2026-12-28')) : athletes;
}

// ── Monthly bid week ─────────────────────────────────────────────────────
// rules = BID_RULES_ plus includedTypes. Months are 'YYYY-MM'.

function effortKm_(act, rules) {
  const type = String(act.type || '').toLowerCase();
  if (rules.includedTypes.indexOf(type) === -1) return 0;
  const f = rules.FACTORS[type];
  return (Number(act.distance) || 0) * (f === undefined ? 1 : f);
}

/** The Monday of the first full week of a month. */
function bidMonday_(month) {
  const first = month + '-01';
  const mon = mondayOf_(first);
  return mon === first ? mon : addDays_(mon, 7);
}

function nextMonth_(month) {
  const y = Number(month.slice(0, 4)), m = Number(month.slice(5, 7));
  return m === 12 ? (y + 1) + '-01' : y + '-' + pad2_(m + 1);
}

/** The next bid week that has not started. Bids are open from the Friday to the Sunday before it. */
function bidWindow_(today, rules) {
  let month = today.slice(0, 7);
  if (bidMonday_(month) <= today) month = nextMonth_(month);
  if (month < rules.FIRST_MONTH) month = rules.FIRST_MONTH;
  const monday = bidMonday_(month);
  const opens = addDays_(monday, -3);
  return { month: month, monday: monday, opens: opens, closes: addDays_(monday, -1), open: today >= opens && today < monday };
}

/** Effort km one person did in the week starting on `monday`. */
function effortWeek_(activities, name, monday, rules) {
  const end = addDays_(monday, 6);
  return activities.reduce((sum, a) =>
    a.athlete === name && a.date >= monday && a.date <= end ? sum + effortKm_(a, rules) : sum, 0);
}

/**
 * Average effort km a week over the weeks ending the Sunday before the bid reminder,
 * or null if the person does not yet have enough history.
 */
function level_(activities, name, bidMonday, rules) {
  const lastWeek = addDays_(bidMonday, -14);
  let first = null;
  activities.forEach(a => {
    if (a.athlete === name && effortKm_(a, rules) > 0 && (!first || a.date < first)) first = a.date;
  });
  if (!first) return null;
  const history = Math.round((parseIso_(lastWeek) - parseIso_(mondayOf_(first))) / (7 * 86400000)) + 1;
  const weeks = Math.min(rules.LEVEL_WEEKS, history);
  if (weeks < rules.MIN_WEEKS) return null;
  let sum = 0;
  for (let i = 0; i < weeks; i++) sum += effortWeek_(activities, name, addDays_(lastWeek, -7 * i), rules);
  return Math.max(rules.LEVEL_FLOOR, sum / weeks);
}

/** What hitting `goal` in bid week is worth. */
function bidPoints_(goal, level, rules) {
  const stretch = Math.min(goal / level, rules.MAX_STRETCH);
  return 100 * stretch * stretch;
}

/** One person's month: bid = { name, month, goal, level }. Counts activities up to `today`. */
function monthScore_(activities, bid, today, rules) {
  const monday = bidMonday_(bid.month);
  const end = bidMonday_(nextMonth_(bid.month));
  const base = bidPoints_(bid.goal, bid.level, rules);
  const met = km => km >= bid.goal - 1e-9;
  const bidWeekKm = effortWeek_(activities, bid.name, monday, rules);
  const hit = met(bidWeekKm);
  const status = hit ? 'hit' : today > addDays_(monday, 6) ? 'missed' : 'pending';
  let points = hit ? base : 0;
  for (let w = addDays_(monday, 7); w < end && w <= today; w = addDays_(w, 7)) {
    const km = effortWeek_(activities, bid.name, w, rules);
    if (met(km)) points += (hit ? 1 : rules.MISSED_SHARE) * base * Math.min(km / bid.goal, rules.MAX_OVER);
  }
  return { status: status, points: points };
}

/**
 * The league for today's year. `month` is the latest bid month that has started
 * (or the first one with bids). Returns { month, rows } with rows ranked by total points.
 */
function bidTable_(activities, bids, today, rules) {
  const year = today.slice(0, 4);
  const mine = bids.filter(b => b.month.slice(0, 4) === year);
  const months = Array.from(new Set(mine.map(b => b.month))).sort();
  const started = months.filter(m => bidMonday_(m) <= today);
  const month = started.length ? started[started.length - 1] : months[0] || '';
  const weekStart = mondayOf_(today);
  const rows = new Map();
  mine.forEach(b => {
    if (!rows.has(b.name)) rows.set(b.name, { name: b.name, total: 0, goal: null, status: null, monthPoints: 0, weekKm: 0 });
    const r = rows.get(b.name);
    const s = monthScore_(activities, b, today, rules);
    r.total += s.points;
    if (b.month === month) { r.goal = b.goal; r.status = s.status; r.monthPoints = s.points; }
  });
  // Before the first bid week there is no week that counts yet.
  const scoring = !!month && bidMonday_(month) <= today;
  rows.forEach(r => { r.weekKm = scoring ? effortWeek_(activities, r.name, weekStart, rules) : null; });
  return {
    month: month,
    rows: Array.from(rows.values()).sort((a, b) => b.total - a.total || a.name.localeCompare(b.name)),
  };
}

/**
 * Email section. bidding = { table, window, today }. The weekly email is one message for
 * everyone, so it carries no personal link: those go out in the bid reminder.
 */
function biddingSection_(bidding, box) {
  const t = bidding.table, w = bidding.window;
  let html = '<div style="' + box + 'padding:20px;"><h2 style="color:#FC4C02;margin-top:0;">🎯 Monthly bid week</h2>';
  if (t.rows.length) {
    const started = bidMonday_(t.month) <= bidding.today;
    const label = { hit: '✅ hit', missed: '❌ missed', pending: started ? '⏳ in progress' : 'entered' };
    const cell = 'padding:8px 5px;';
    html += '<table style="width:100%;border-collapse:collapse;font-size:13px;">' +
      '<tr style="color:#999;font-size:11px;text-align:left;"><th style="' + cell + '">Who</th><th style="' + cell + '">Bid</th>' +
      '<th style="' + cell + '">This week</th><th style="' + cell + '">This month</th><th style="' + cell + '">Year</th></tr>';
    t.rows.forEach(r => {
      html += '<tr style="border-top:1px solid #eee;">' +
        '<td style="' + cell + 'font-weight:bold;">' + esc_(r.name) + '</td>' +
        '<td style="' + cell + '">' + (r.goal === null ? 'no bid' : fmt1_(r.goal) + ' km ' + label[r.status]) + '</td>' +
        '<td style="' + cell + '">' + (r.weekKm === null ? '–' : fmt1_(r.weekKm) + ' km') + '</td>' +
        '<td style="' + cell + '">' + fmtInt_(r.monthPoints) + '</td>' +
        '<td style="' + cell + 'font-weight:bold;">' + fmtInt_(r.total) + '</td></tr>';
    });
    html += '</table><p style="font-size:11px;color:#999;margin:8px 0 0;">Effort km. Anything uploaded after this email still counts.</p>';
  }
  if (w.open) {
    html += '<p style="margin:14px 0 0;font-size:14px;">Bids for the week of ' + fmtDay_(w.monday) + ' close at midnight at the end of ' +
      fmtDay_(w.closes) + '. <strong>Use the link in your own bid week email</strong> to enter or change yours.</p>';
  } else if (!t.rows.length) {
    html += '<p style="margin:0;font-size:14px;">Bidding for the week of ' + fmtDay_(w.monday) + ' opens on ' + fmtDay_(w.opens) + '.</p>';
  }
  return html + '</div>';
}

// ── Route (fixed-distance routes: map and postcards) ─────────────────────

const ATHLETE_COLOURS_ = {
  'Daniel Sullivan': '#FC4C02', 'Ben Toogood': '#00b4d8', 'Daniel Gilderthorp': '#4cc9f0',
  'Stuart Macnaughtan': '#f72585', 'Mark Bowden': '#a855f7',
};

function athleteColour_(name) { return ATHLETE_COLOURS_[name] || '#2a9d8f'; }

/** Surname initial: unlike first names, these differ across the group. */
function athleteLetter_(name) {
  const words = String(name).trim().split(/\s+/);
  return words[words.length - 1].charAt(0).toUpperCase();
}

/** Position after `km`, on a straight line between the stops either side. */
function pointAlong_(stops, km) {
  for (let i = 1; i < stops.length; i++) {
    const a = stops[i - 1], b = stops[i];
    if (km <= b.km) {
      const t = Math.max(0, (km - a.km) / (b.km - a.km));
      return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t };
    }
  }
  const last = stops[stops.length - 1];
  return { lat: last.lat, lon: last.lon };
}

/** Stops the group reached this week, including the start in the first week. */
function newStops_(stops, before, total) {
  return stops.filter(s => s.km <= total && (s.km > before || (s.km === 0 && before === 0)));
}

function postcard_(s, box) {
  return '<div style="' + box + 'padding:0;overflow:hidden;">' +
    '<img src="' + esc_(s.photo) + '" alt="' + esc_(s.name) + '" width="600" style="display:block;width:100%;height:auto;">' +
    '<div style="padding:16px 20px;"><p style="margin:0;color:#FC4C02;font-size:12px;font-weight:bold;">POSTCARD FROM THE SILK ROAD</p>' +
    '<h2 style="margin:4px 0 6px;color:#222;">Greetings from ' + esc_(s.name) + ' ' + s.emoji + '</h2>' +
    '<p style="margin:0;color:#444;font-size:14px;">' + esc_(s.fact) + '</p>' +
    '<p style="margin:10px 0 0;font-size:10px;color:#999;">Photo: <a href="' + esc_(s.source) + '" style="color:#999;">' +
    esc_(s.credit) + ', via Wikimedia Commons</a></p></div></div>';
}

/**
 * opts: { dashboardUrl, landmarks, routeBaseKm, challengeName, newYear (optional), ceremony (optional), bidding (optional) }
 * Returns { subject, html, text }.
 */
function buildEmail(stats, cel, opts) {
  const box = 'font-family:sans-serif;max-width:600px;border:1px solid #eee;border-radius:12px;margin-bottom:20px;';
  const parts = [];
  const target = fmtInt_(stats.groupTarget);
  const indTarget = fmtInt_(stats.individualTarget);

  // New Year's Eve edition: the year's results, sent as the year ends
  if (opts.newYear) {
    parts.push(
      '<div style="' + box + 'background:#111111;color:#ffffff;padding:28px;text-align:center;border:0;">' +
      '<div style="font-size:48px;">🎆🥂🎆</div>' +
      '<h1 style="margin:8px 0;">Happy New Year!</h1>' +
      '<p style="font-size:18px;margin:0;">That is ' + stats.year + ' done: <strong>' + fmtInt_(stats.groupTotal) +
      ' km</strong> together, against a target of ' + target + ' km.</p>' +
      (opts.ceremony ? '<p style="font-size:14px;color:#cccccc;margin:12px 0 0;">The full awards follow at the trophy ceremony on ' +
        esc_(opts.ceremony) + '.</p>' : '') + '</div>');
  }

  // Group celebration headline
  if (cel.group) {
    parts.push(
      '<div style="' + box + 'background:#FC4C02;color:#ffffff;padding:28px;text-align:center;border:0;">' +
      '<div style="font-size:48px;">🎉🏆🎉</div>' +
      '<h1 style="margin:8px 0;">Challenge complete!</h1>' +
      '<p style="font-size:18px;margin:0;">Together you have covered <strong>' + fmtInt_(stats.groupTotal) +
      ' km</strong>, beating the ' + target + ' km target' +
      (stats.groupReachedOn ? ' on ' + fmtDay_(stats.groupReachedOn) : '') + '.</p></div>');
  }

  // Stretch goal celebration
  if (cel.stretch) {
    parts.push(
      '<div style="' + box + 'background:#FC4C02;color:#ffffff;padding:28px;text-align:center;border:0;">' +
      '<div style="font-size:48px;">🚀🎉🚀</div>' +
      '<h1 style="margin:8px 0;">Stretch goal smashed!</h1>' +
      '<p style="font-size:18px;margin:0;">Together you have covered <strong>' + fmtInt_(stats.groupTotal) +
      ' km</strong>, beating the ' + fmtInt_(stats.stretchTarget) + ' km stretch goal' +
      (stats.stretchReachedOn ? ' on ' + fmtDay_(stats.stretchReachedOn) : '') + '.</p></div>');
  }

  // Individual celebrations
  cel.athletes.forEach(s => {
    parts.push(
      '<div style="' + box + 'padding:16px 20px;border:2px solid #FC4C02;background:#fff4ee;">' +
      '🏅 <strong>' + esc_(s.name) + '</strong> has reached the ' + indTarget + ' km individual target' +
      (s.reachedOn ? ' (on ' + fmtDay_(s.reachedOn) + ')' : '') + '!</div>');
  });

  // Silk Road banner, and a postcard for each stop passed this week (the latest three)
  const silkRoad = !opts.routeBaseKm;
  if (silkRoad) {
    parts.unshift('<div style="' + box + 'background:#3b2314;color:#f6e7c1;padding:22px;text-align:center;border:0;">' +
      '<div style="font-size:30px;">🐫 🐫 🐫</div><h1 style="margin:6px 0 2px;">The Silk Road</h1>' +
      '<p style="margin:0;font-size:15px;">Tokyo to London · ' + stats.year + '</p></div>');
    newStops_(opts.landmarks, stats.groupBeforeWeek, stats.groupTotal).slice(-3)
      .forEach(s => parts.push(postcard_(s, box)));
  }

  // Weekly table
  const yearEnd = stats.year + '-12-31';
  let weekly = '<div style="' + box + 'padding:20px;"><h2 style="color:#FC4C02;margin-top:0;">' +
    (opts.newYear ? 'The final week 🏁' : 'Weekly Summary 🏆') + '</h2>' +
    '<p style="color:#999;font-size:12px;margin:0 0 10px;">' + fmtDay_(stats.weekStart) + ' – ' +
    fmtDay_(opts.newYear && stats.weekEnd > yearEnd ? yearEnd : stats.weekEnd) + '</p>' +
    '<table style="width:100%;border-collapse:collapse;">';
  stats.athletes.forEach(s => {
    const status = s.weekKm > 0
      ? s.weekCount + (s.weekCount === 1 ? ' activity' : ' activities')
      : '<span style="color:#999;font-style:italic;">Last: ' + (s.lastDate ? fmtDay_(s.lastDate) : 'No data') + '</span>';
    weekly += '<tr style="border-bottom:1px solid #eee;">' +
      '<td style="padding:10px 5px;font-weight:bold;">' + esc_(s.name) + '</td>' +
      '<td style="padding:10px 5px;">' + fmt1_(s.weekKm) + ' km</td>' +
      '<td style="padding:10px 5px;font-size:12px;color:#666;">' + fmtInt_(s.ytd) + ' / ' + indTarget + ' km</td>' +
      '<td style="padding:10px 5px;font-size:12px;text-align:right;">' + status + '</td></tr>';
  });
  weekly += '</table></div>';
  if (!opts.newYear) parts.push(weekly);
  if (!opts.newYear && opts.bidding) parts.push(biddingSection_(opts.bidding, box));

  // Race for the most km, among those who have reached the individual target
  const race = distanceRace_(stats);
  const final = Number(stats.today.slice(0, 4)) > stats.year;
  if (race.length) {
    const leader = race[0];
    const moveCell = r => {
      if (r.move === null) return '<span style="color:#FC4C02;font-size:11px;font-weight:bold;">NEW</span>';
      if (r.move > 0) return '<span style="color:#4CAF50;">▲' + r.move + '</span>';
      if (r.move < 0) return '<span style="color:#F44336;">▼' + (-r.move) + '</span>';
      return '<span style="color:#bbb;">–</span>';
    };
    const medals = ['🥇', '🥈', '🥉'];
    let html = '<div style="' + box + 'padding:20px;border:2px solid #FC4C02;">' +
      '<h2 style="color:#FC4C02;margin-top:0;margin-bottom:4px;">' +
      (final ? '👑 Final standings: most km in ' + stats.year : '👑 Race for the most km in ' + stats.year) + '</h2>' +
      '<p style="color:#999;font-size:12px;margin:0 0 10px;">' +
      (final
        ? esc_(leader.name) + ' is the ' + stats.year + ' distance champion.'
        : 'Everyone past ' + indTarget + ' km, ranked by distance this year.') + '</p>' +
      '<table style="width:100%;border-collapse:collapse;">';
    race.forEach(r => {
      html += '<tr style="border-bottom:1px solid #eee;">' +
        '<td style="padding:10px 5px;width:28px;">' + (medals[r.rank - 1] || r.rank + '.') + '</td>' +
        '<td style="padding:10px 5px;font-weight:bold;">' + esc_(r.name) + '</td>' +
        '<td style="padding:10px 5px;">' + fmtInt_(r.ytd) + ' km</td>' +
        '<td style="padding:10px 5px;font-size:12px;color:#666;">' +
        (r.rank === 1 ? 'Leader' : fmt1_(r.gap) + ' km behind') + '</td>' +
        '<td style="padding:10px 5px;font-size:12px;color:#666;">+' + fmt1_(r.weekKm) + ' this week</td>' +
        '<td style="padding:10px 5px;font-size:12px;text-align:right;">' + moveCell(r) + '</td></tr>';
    });
    html += '</table></div>';
    parts.push(html);
  }

  // Unofficial award for the excluded walking, in the New Year email only
  const walkers = opts.newYear ? walkers_(stats) : [];
  if (walkers.length) {
    const rest = walkers.slice(1).map(s => esc_(s.name) + ' ' + fmt1_(s.walkKm) + ' km').join(' · ');
    parts.push(
      '<div style="' + box + 'padding:20px;border:2px dashed #ccc;text-align:center;">' +
      '<div style="font-size:36px;">🚶</div>' +
      '<h2 style="color:#333;margin:4px 0;">Biggest Walker ' + stats.year + '</h2>' +
      '<p style="font-size:18px;margin:8px 0;"><strong>' + esc_(walkers[0].name) + '</strong>: ' + fmt1_(walkers[0].walkKm) +
      ' km of walking and hiking</p>' +
      '<p style="font-size:13px;color:#666;margin:0;">Not one metre of it counted. We are very proud anyway.</p>' +
      (rest ? '<p style="font-size:12px;color:#999;margin:10px 0 0;">Also ambling: ' + rest + '</p>' : '') +
      '</div>');
  }

  // In the New Year edition the results come first
  if (opts.newYear) parts.push(weekly);

  // Year to date vs pace; once the group target is reached, against the stretch goal if there is one
  const onStretch = !!stats.stretchTarget && stats.groupTotal >= stats.groupTarget;
  const goalKm = onStretch ? stats.stretchTarget : stats.groupTarget;
  const diffKm = onStretch ? stats.groupTotal - stats.stretchTarget * stats.pctOfYear : stats.diffKm;
  const ahead = diffKm >= 0;
  const arrow = ahead ? '<span style="color:#4CAF50;">▲</span>' : '<span style="color:#F44336;">▼</span>';
  let paceLine;
  if (onStretch) {
    const toGo = stats.stretchTarget - stats.groupTotal;
    const stretchKm = '<strong>' + fmtInt_(stats.stretchTarget) + ' km</strong>';
    if (toGo <= 0) {
      paceLine = 'Stretch goal of ' + stretchKm + ' reached' + (stats.stretchReachedOn ? ' on ' + fmtDay_(stats.stretchReachedOn) : '') + '!';
    } else if (stats.daysLeft <= 0) {
      paceLine = 'The group finished <strong>' + fmt1_(toGo) + ' km</strong> short of the ' + stretchKm + ' stretch goal.';
    } else {
      paceLine = '<strong>' + fmt1_(toGo) + ' km</strong> to go to the ' + stretchKm + ' stretch goal: about <strong>' +
        fmt1_(toGo / stats.daysLeft) + ' km a day</strong> between you for the last ' + stats.daysLeft +
        (stats.daysLeft === 1 ? ' day' : ' days') + ' of ' + stats.year + '.';
    }
    paceLine += '<br><span style="font-size:12px;color:#999;">The ' + target + ' km group target was reached' +
      (stats.groupReachedOn ? ' on ' + fmtDay_(stats.groupReachedOn) : '') + '.</span>';
  } else if (stats.groupTotal >= stats.groupTarget) {
    paceLine = 'The group has reached its <strong>' + target + ' km</strong> target.';
  } else {
    paceLine = 'The group is <strong>' + fmt1_(Math.abs(stats.diffKm)) + ' km</strong> ' + (ahead ? 'ahead of' : 'behind') + ' pace.';
  }
  // The stretch goal is one more stop after the finish line, as on the dashboard.
  const stretchReached = !!stats.stretchTarget && stats.groupTotal >= stats.stretchTarget;
  // A fixed-distance route (no base) ends at the stretch goal itself, so its own stops apply.
  const fixedRoute = !opts.routeBaseKm;
  const landmark = stretchReached && !fixedRoute
    ? { name: 'the stretch goal', emoji: '🚀' }
    : currentLandmark_(opts.landmarks, opts.routeBaseKm, stats.groupTarget, stats.groupTotal);
  const ahead_ = fixedRoute ? opts.landmarks.filter(l => l.km > stats.groupTotal)[0] : null;
  const stop = ahead_ ? { km: ahead_.km, label: esc_(ahead_.name) + ' ' + ahead_.emoji }
    : !fixedRoute && onStretch && !stretchReached ? { km: stats.stretchTarget, label: 'the stretch goal 🚀' }
    : null;
  const nextStop = stop
    ? '<p style="font-size:13px;color:#444;margin:6px 0 0;">Next stop: <strong>' + fmtInt_(stop.km - stats.groupTotal) +
      ' km</strong> to ' + stop.label + '</p>'
    : '';
  const mapHtml = opts.mapCid
    ? '<img src="cid:' + opts.mapCid + '" alt="Map of the route from Tokyo to London" width="560" style="display:block;width:100%;height:auto;margin-top:20px;border-radius:8px;">' +
      '<p style="font-size:11px;color:#666;margin:6px 0 0;">' + stats.athletes.map(a =>
        '<span style="color:' + athleteColour_(a.name) + ';font-weight:bold;">● ' + athleteLetter_(a.name) + '</span> ' +
        esc_(a.name) + ' ' + fmtInt_(a.ytd) + ' km').join(' &nbsp; ') +
      '<br>Each dot shows how far the group would be if all six matched that person.</p>'
    : '';
  parts.push(
    '<div style="' + box + 'padding:25px;background-color:#fcfcfc;">' +
    '<h2 style="color:#333;margin-top:0;margin-bottom:8px;">' +
    (onStretch ? '🚀 Stretch goal: ' + fmtInt_(goalKm) + ' km' : (silkRoad ? 'The Silk Road: ' : 'Road to ') + target + ' km') + '</h2>' +
    '<div style="font-size:36px;font-weight:bold;margin:5px 0;color:#111;">' + fmtInt_(stats.groupTotal) + ' km ' + arrow + '</div>' +
    '<p style="font-size:15px;color:#666;margin-bottom:25px;">' + paceLine + '</p>' +
    progressBar_(stats.pctOfYear, goalKm > 0 ? (stats.groupTotal / goalKm) * 100 : 0) +
    mapHtml +
    '<div style="margin-top:25px;padding:15px;border:1px dashed #ddd;border-radius:8px;text-align:center;background-color:#fff;">' +
    '<p style="font-size:14px;color:#444;margin:0;">📍 Virtual location: <strong>Passed ' + esc_(landmark.name) + ' ' + landmark.emoji + '</strong></p>' +
    nextStop +
    '<p style="font-size:11px;color:#999;margin-top:4px;margin-bottom:12px;">Tracking the journey ' + esc_(opts.routeDescription || 'from the North Pole to the Equator') + '.</p>' +
    '<a href="' + esc_(opts.dashboardUrl) + '" style="display:inline-block;padding:10px 20px;background-color:#FC4C02;color:#ffffff;text-decoration:none;border-radius:5px;font-weight:bold;font-size:13px;">View detailed stats &amp; dashboard →</a>' +
    '</div></div>');

  let subject;
  if (opts.newYear) {
    subject = '🎆 Happy New Year! ' + (race.length
      ? race[0].name + ' wins the ' + stats.year + ' distance race with ' + fmtInt_(race[0].ytd) + ' km'
      : 'The ' + stats.year + ' results: ' + fmtInt_(stats.groupTotal) + ' km');
  } else if (cel.group) {
    subject = '🎉 Challenge complete! ' + fmtInt_(stats.groupTotal) + ' km';
  } else if (cel.stretch) {
    subject = '🚀 Stretch goal smashed! ' + fmtInt_(stats.groupTotal) + ' km';
  } else if (cel.athletes.length) {
    subject = '🏅 ' + cel.athletes.map(s => s.name).join(' & ') + ' reached ' + indTarget + ' km';
  } else if (race.length && final) {
    subject = '👑 ' + race[0].name + ' wins the ' + stats.year + ' distance race with ' + fmtInt_(race[0].ytd) + ' km';
  } else if (race.length && !race[0].ledBefore && race.some(r => r.ledBefore)) {
    subject = '👑 ' + race[0].name + ' takes the lead in the distance race';
  } else {
    subject = opts.challengeName + ' weekly summary: ' + fmtInt_(stats.groupTotal) + ' km so far';
  }

  const text = subject + '\n\nOpen this email in an HTML-capable client, or see ' + opts.dashboardUrl;
  return { subject: subject, html: parts.join('\n'), text: text };
}
