function todayIso_() {
  return Utilities.formatDate(new Date(), Session.getScriptTimeZone(), 'yyyy-MM-dd');
}

function readActivities_() {
  const sheet = ensureActivitiesSheet_();
  const n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  const tz = spreadsheet_().getSpreadsheetTimeZone();
  return sheet.getRange(2, 1, n, 7).getValues().map(r => ({
    athlete: String(r[0]).trim(),
    type: String(r[3]),
    distance: Number(r[4]) || 0,
    date: r[6] instanceof Date ? Utilities.formatDate(r[6], tz, 'yyyy-MM-dd') : String(r[6]).slice(0, 10),
  }));
}

/** Sunday trigger. */
function sendWeeklyEmail() {
  // On 3 January launch2027 sends the email instead.
  const launching = todayIso_() === '2027-01-03' &&
    ScriptApp.getProjectTriggers().some(t => t.getHandlerFunction() === 'launch2027');
  if (!launching) runWeekly_(false);
}

/** One-off trigger, 21:05 on 3 January 2027: the first 2027 email. */
function launch2027() {
  if (props_().getProperty('LAUNCHED_2027')) return;
  applySeason_(2027);
  // Books the 2027 New Year email; setup() only booked the 2026 one.
  try { scheduleNewYearEmail(); } catch (err) { alertOwner_('New Year email not booked', String(err)); }
  if (runWeekly_(false, { force: true })) props_().setProperty('LAUNCHED_2027', new Date().toISOString());
}

/** Run by hand: a 2027 email with made-up distances, to you only, to see the postcards and map. */
function previewSilkRoadEmailToMe() {
  applySeason_(2027);
  runWeekly_(true, { demoKm: 3500 });
}

/** Run by hand: sends the real email, to you only, and records nothing. */
function sendWeeklyEmailTestToMe() { runWeekly_(true); }

/** One-off trigger at midnight as the year ends (see scheduleNewYearEmail). Replaces the last weekly email. */
function sendNewYearEmail() { runWeekly_(false, { newYear: true }); }

/** Run by hand: the New Year email, to you only, with the figures so far. Records nothing. */
function sendNewYearEmailTestToMe() { runWeekly_(true, { newYear: true }); }

function newYearSentKey_() { return 'NEW_YEAR_SENT_' + CONFIG.YEAR; }

function runWeekly_(testOnly, options) {
  const demoKm = (testOnly && options && options.demoKm) || 0;
  const newYear = !!(options && options.newYear);
  const force = !!(options && options.force);
  const lastSent = props_().getProperty('LAST_WEEKLY_SENT');
  const newYearSent = props_().getProperty(newYearSentKey_());
  if (!testOnly && newYearSent) {
    console.log('New Year email sent on ' + newYearSent + '; nothing more to send for ' + CONFIG.YEAR + '.');
    return;
  }
  // The New Year email goes less than five days after the last Sunday one, so this does not apply to it.
  if (!testOnly && !newYear && !force && lastSent && Date.now() - new Date(lastSent).getTime() < 5 * 86400000) {
    console.log('Weekly email already sent on ' + lastSent + '; skipping.');
    return;
  }

  if (!demoKm) {
    try { syncActivities(); } catch (err) { console.error('Pre-email sync failed: ' + err.message); }
  }

  const athletes = athletesFor_(CONFIG.YEAR, listAthletes_());
  if (!athletes.length) { console.log('No athletes registered.'); return; }

  const stats = computeStats(
    demoKm ? demoActivities_(athletes, demoKm) : readActivities_(),
    athletes.map(a => ({ id: a.id, name: a.name })),
    {
      year: CONFIG.YEAR,
      // The New Year email always reports the finished year, even if the trigger fires a little early.
      today: demoKm ? CONFIG.YEAR + '-03-14' : newYear ? (CONFIG.YEAR + 1) + '-01-01' : todayIso_(),
      includedTypes: CONFIG.INCLUDED_TYPES,
      walkingTypes: CONFIG.WALKING_TYPES,
      individualTarget: CONFIG.INDIVIDUAL_TARGET_KM,
      stretchTarget: CONFIG.STRETCH_TARGETS_KM[CONFIG.YEAR] || 0,
    });
  const cel = decideCelebrations(stats, celebratedFlags_());
  const map = CONFIG.ROUTE_BASE_KM ? null : routeMap_(stats);
  const mail = buildEmail(stats, cel, {
    mapCid: map ? 'routemap' : '',
    dashboardUrl: CONFIG.DASHBOARD_URL,
    landmarks: CONFIG.LANDMARKS,
    routeBaseKm: CONFIG.ROUTE_BASE_KM,
    routeDescription: CONFIG.ROUTE_DESCRIPTION,
    challengeName: CONFIG.CHALLENGE_NAME,
    newYear: newYear,
    ceremony: CONFIG.AWARDS_CEREMONY[CONFIG.YEAR] || '',
    bidding: CONFIG.YEAR >= 2027 && !newYear ? biddingNow_() : null,
  });

  const recipients = testOnly
    ? [ownerEmail_()]
    : athletes.filter(a => a.email).map(a => a.email);

  // One message for everyone: addresses go in BCC so nobody sees anyone else's.
  let sent = 0;
  if (recipients.length) {
    const owner = ownerEmail_();
    const bcc = recipients.filter(e => !sameMailbox_(e, owner));
    try {
      const message = { to: owner, subject: mail.subject, body: mail.text, htmlBody: mail.html, name: CONFIG.CHALLENGE_NAME };
      if (bcc.length) message.bcc = bcc.join(',');
      if (map) message.inlineImages = { routemap: map };
      MailApp.sendEmail(message);
      sent = recipients.length;
    } catch (err) {
      console.error('Email failed: ' + err.message);
    }
  }
  console.log('Sent to ' + sent + '/' + recipients.length + ' recipients. Remaining daily quota: ' + MailApp.getRemainingDailyQuota());

  if (!testOnly && sent > 0) {
    setFlags_(cel.flagsToSet);
    props_().setProperty('LAST_WEEKLY_SENT', new Date().toISOString());
    if (newYear) props_().setProperty(newYearSentKey_(), new Date().toISOString());
  }
  const delivered = sent > 0;
  if (!testOnly && sent < recipients.length) {
    alertOwner_('Weekly email not sent', 'Nobody received it. See Executions in the Apps Script editor.');
  }
  return delivered;
}

function demoActivities_(athletes, totalKm) {
  const weights = athletes.map((a, i) => athletes.length + 2 - i);
  const sum = weights.reduce((x, y) => x + y, 0);
  const out = [];
  athletes.forEach((a, i) => {
    const km = totalKm * weights[i] / sum;
    out.push({ athlete: a.name, type: 'run', distance: km * 0.8, date: CONFIG.YEAR + '-02-01' });
    out.push({ athlete: a.name, type: 'run', distance: km * 0.2, date: CONFIG.YEAR + '-03-10' });
  });
  return out;
}

/** A picture of the route with the group and each person on it, or null if it cannot be drawn. */
function routeMap_(stats) {
  try {
    const stops = CONFIG.LANDMARKS;
    const map = Maps.newStaticMap().setSize(600, 320).setMapType(Maps.StaticMap.Type.ROADMAP).setLanguage('en');
    const path = (points, colour, weight) => {
      map.setPathStyle(weight, colour, '0x00000000');
      map.beginPath();
      points.forEach(p => map.addPoint(p.lat, p.lon));
      map.endPath();
    };
    path(stops, '0x777777cc', 3);
    const here = pointAlong_(stops, stats.groupTotal);
    if (stats.groupTotal > 0) path(stops.filter(s => s.km <= stats.groupTotal).concat([here]), '0xfc4c02ff', 6);
    // The group's pin goes first, in the default style: a style needs a letter or digit label,
    // and once one is set it applies to every marker added after it.
    map.addMarker(here.lat, here.lon);
    stats.athletes.forEach(a => {
      const p = pointAlong_(stops, a.ytd * ROUTES[CONFIG.YEAR].dotScale);
      map.setMarkerStyle(Maps.StaticMap.MarkerSize.MID, '0x' + athleteColour_(a.name).slice(1), athleteLetter_(a.name));
      map.addMarker(p.lat, p.lon);
    });
    return map.getBlob().setName('route.png');
  } catch (err) {
    console.error('Route map failed: ' + err.message);
    return null;
  }
}
