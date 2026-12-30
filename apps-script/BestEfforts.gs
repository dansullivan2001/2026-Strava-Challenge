/**
 * One-off: copies Strava "best efforts" for runs since 1 January 2025 into the BestEfforts tab.
 * Run fetchBestEfforts() once; it reschedules itself until finished. The tab is as public as the sheet.
 * Stop it early with stopBestEfforts().
 */
const BE_SHEET_ = 'BestEfforts';
const BE_DISTANCES_ = ['1k', '1 mile', '5k', '10k', 'half-marathon', 'marathon'];
const BE_HEADERS_ = ['Athlete', 'Activity ID', 'Date', 'Type', 'Activity Name']
  .concat(BE_DISTANCES_.map(d => d + ' (seconds)'));

function stopBestEfforts() {
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'fetchBestEfforts') ScriptApp.deleteTrigger(t);
  });
}

function continueBestEfforts_(minutes) {
  ScriptApp.newTrigger('fetchBestEfforts').timeBased().after(minutes * 60000).create();
}

/** GET from Strava. Sets err.status on failure; .nearLimit warns before the rate limit is hit. */
function beGet_(token, path) {
  const res = UrlFetchApp.fetch('https://www.strava.com/api/v3' + path,
    { headers: { Authorization: 'Bearer ' + token }, muteHttpExceptions: true });
  const status = res.getResponseCode();
  if (status !== 200) {
    const err = new Error('Strava request failed (HTTP ' + status + ')');
    err.status = status;
    throw err;
  }
  const headers = {};
  const raw = res.getHeaders();
  Object.keys(raw).forEach(k => { headers[k.toLowerCase()] = String(raw[k]); });
  const used = (headers['x-readratelimit-usage'] || '').split(',').map(Number);
  const max = (headers['x-readratelimit-limit'] || '').split(',').map(Number);
  // Leave room in the daily allowance for the normal sync and the New Year email.
  const nearLimit = used.length === 2 && max.length === 2 && (used[0] >= max[0] - 10 || used[1] >= max[1] - 150);
  return { body: JSON.parse(res.getContentText()), nearLimit: nearLimit };
}

function beRow_(athleteName, act) {
  const times = {};
  (act.best_efforts || []).forEach(e => { times[String(e.name).toLowerCase()] = e.elapsed_time; });
  const text = v => "'" + String(v == null ? '' : v);
  return [text(athleteName), act.id, text(String(act.start_date_local || act.start_date).slice(0, 10)),
    text(act.sport_type || act.type), text(act.name)]
    .concat(BE_DISTANCES_.map(d => times[d] || ''));
}

function fetchBestEfforts() {
  stopBestEfforts();
  // Keep 31 December free so the New Year email has the full Strava allowance.
  if (todayIso_().slice(5) === '12-31') { continueBestEfforts_(60); return; }

  const started = Date.now();
  const sheet = sheetByName_(BE_SHEET_, BE_HEADERS_);
  const done = existingActivityIds_(sheet);
  const after = Math.floor(Date.UTC(2025, 0, 1) / 1000);
  const before = Math.floor(Date.now() / 1000);
  let added = 0, pause = false;

  try {
    listAthletes_().forEach(athlete => {
      if (pause || athlete.needsReauth) return;
      const lock = LockService.getScriptLock();
      lock.waitLock(60000);
      let token;
      try { token = refreshAccessToken_(athlete); } finally { lock.releaseLock(); }

      const runs = fetchActivities_(token, after, before).filter(a =>
        ['Run', 'TrailRun', 'VirtualRun'].indexOf(a.sport_type || a.type) !== -1 &&
        !a.private && a.visibility !== 'only_me' && !done.has(String(a.id)));
      console.log(athlete.name + ': ' + runs.length + ' runs still to fetch.');

      for (let i = 0; i < runs.length && !pause; i++) {
        if (Date.now() - started > 4.5 * 60000) { pause = true; break; }
        const res = beGet_(token, '/activities/' + runs[i].id);
        // Written one at a time, so nothing is lost if the run is cut off.
        sheet.appendRow(beRow_(athlete.name, res.body));
        added++;
        if (res.nearLimit) pause = true;
      }
    });
  } catch (err) {
    if (err.status !== 429) throw err;
    pause = true;
  }

  if (pause) {
    continueBestEfforts_(16);
    console.log('Added ' + added + '. Pausing; will continue by itself in about 16 minutes.');
  } else {
    console.log('Added ' + added + '. Finished.');
  }
}
