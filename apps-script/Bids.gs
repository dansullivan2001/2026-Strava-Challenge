/**
 * Monthly bid week: the Bids tab, personal bid links, the bid form and the Friday reminder.
 * Scoring is in Logic.gs. Points are never stored: they are worked out from activities and bids.
 */

const BID_HEADERS_ = ['Name', 'Month', 'Goal km', 'Level km', 'Updated'];

/** gmail.com and googlemail.com are the same mailbox. */
function sameMailbox_(a, b) {
  const norm = s => String(s || '').trim().toLowerCase().replace(/@googlemail\.com$/, '@gmail.com');
  return norm(a) === norm(b);
}

function bidRules_() { return Object.assign({ includedTypes: CONFIG.INCLUDED_TYPES }, BID_RULES_); }

function readBids_() {
  const sheet = spreadsheet_().getSheetByName(CONFIG.BIDS_SHEET);
  const n = sheet ? sheet.getLastRow() - 1 : 0;
  if (n < 1) return [];
  const tz = spreadsheet_().getSpreadsheetTimeZone();
  return sheet.getRange(2, 1, n, 4).getValues()
    .map(r => ({
      name: String(r[0]).trim(),
      month: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM') : String(r[1]),
      goal: Number(r[2]),
      level: Number(r[3]),
    }))
    .filter(b => b.name && b.goal > 0 && b.level > 0);
}

/** Adds the bid, or replaces this person's earlier one for the month. */
function saveBid_(name, month, goal, level) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Busy just now. Please try again in a minute.');
  try {
    const sheet = sheetByName_(CONFIG.BIDS_SHEET, BID_HEADERS_);
    const old = readBidRows_(sheet).findIndex(r => r.name === name && r.month === month);
    const row = old === -1 ? sheet.getLastRow() + 1 : old + 2;
    // A leading apostrophe stores text literally (no formulas, no dates).
    sheet.getRange(row, 1, 1, 5).setValues([["'" + name, "'" + month, goal, level, new Date()]]);
    SpreadsheetApp.flush();
  } finally {
    lock.releaseLock();
  }
}

/** Name and month of every data row, in sheet order. */
function readBidRows_(sheet) {
  const n = sheet.getLastRow() - 1;
  if (n < 1) return [];
  const tz = spreadsheet_().getSpreadsheetTimeZone();
  return sheet.getRange(2, 1, n, 2).getValues().map(r => ({
    name: String(r[0]).trim(),
    month: r[1] instanceof Date ? Utilities.formatDate(r[1], tz, 'yyyy-MM') : String(r[1]),
  }));
}

/** This person's secret for their bid link, created on first use. */
function bidToken_(id) {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(30000)) throw new Error('Could not create a bid link: busy.');
  try {
    const a = JSON.parse(props_().getProperty(ATHLETE_PREFIX_ + id));
    if (!a.bidToken) { a.bidToken = Utilities.getUuid(); saveAthlete_(a); }
    return a.bidToken;
  } finally {
    lock.releaseLock();
  }
}

function athleteByBidToken_(token) {
  const t = String(token || '');
  return t.length < 30 ? null : listAthletes_().find(a => a.bidToken === t) || null;
}

function bidUrl_(athlete) { return webAppUrl_() + '?bid=' + encodeURIComponent(bidToken_(athlete.id)); }

/** What the weekly email and dashboard show. */
function biddingNow_() {
  const today = todayIso_();
  const rules = bidRules_();
  return { table: bidTable_(readActivities_(), readBids_(), today, rules), window: bidWindow_(today, rules), today: today };
}

/** The person's level for a bid month, fixed the first time it is worked out. Null if too little history. */
function bidLevel_(athlete, window) {
  const key = 'bidlevel:' + window.month + ':' + athlete.id;
  const stored = Number(props_().getProperty(key));
  if (stored > 0) return stored;
  const level = level_(readActivities_(), athlete.name, window.monday, bidRules_());
  if (level !== null) props_().setProperty(key, String(level));
  return level;
}

function bidForm_(token) {
  const athlete = athleteByBidToken_(token);
  if (!athlete) return textPage_('This bid link is not valid. Use the link in your latest email, or ask the organiser.');
  const today = todayIso_();
  const w = bidWindow_(today, bidRules_());
  if (!w.open) {
    return textPage_('Bidding is closed. It next opens on ' + fmtDay_(w.opens) + ' for the week of ' + fmtDay_(w.monday) + '.');
  }
  const level = bidLevel_(athlete, w);
  if (level === null) {
    return textPage_('You need ' + BID_RULES_.MIN_WEEKS + ' weeks of activities before you can bid. Try again next month.');
  }
  const current = readBids_().find(b => b.name === athlete.name && b.month === w.month);
  const json = v => JSON.stringify(v).replace(/</g, '\\u003c');
  const body =
    '<h1>Bid week: ' + fmtDay_(w.monday) + '</h1>' +
    '<p>' + esc_(athlete.name) + ', your level is <strong>' + fmt1_(level) + ' effort km</strong> a week.</p>' +
    (current ? '<p>Your current bid is <strong>' + fmt1_(current.goal) + ' km</strong>. You can change it until midnight on ' +
      fmtDay_(w.closes) + '.</p>' : '<p>Bids close at midnight at the end of ' + fmtDay_(w.closes) + '.</p>') +
    '<form id="f"><label for="g">I will do (effort km)</label>' +
    '<input id="g" type="number" min="1" max="2000" step="0.1" required value="' + (current ? current.goal : '') + '">' +
    '<p id="worth"></p><button id="b" type="submit">Save my bid</button></form><p id="msg"></p>' +
    '<p class="small">Effort km: runs and paddle sports count in full, bike rides a third, e-bike and snow sports a fifth, ' +
    'swims four times. Hit your bid in bid week to score. Every later week you hit it again scores too, more if you go ' +
    'further (up to 1.5 times). Miss bid week and later weeks score half. Bids above double your level earn no extra.</p>' +
    '<script>' +
    'var TOKEN=' + json(String(token)) + ',LEVEL=' + json(level) + ',MAX=' + BID_RULES_.MAX_STRETCH + ';' +
    'var g=document.getElementById("g"),w=document.getElementById("worth"),m=document.getElementById("msg");' +
    'function worth(){var s=Math.min(Number(g.value)/LEVEL,MAX);' +
    'w.textContent=s>0?"Worth "+Math.round(100*s*s)+" points if you hit it.":"";}' +
    'g.addEventListener("input",worth);worth();' +
    'document.getElementById("f").addEventListener("submit",function(ev){' +
    'ev.preventDefault();var b=document.getElementById("b");b.disabled=true;m.textContent="Saving…";' +
    'google.script.run.withSuccessHandler(function(t){m.style.color="#222";m.textContent=t;b.disabled=false;})' +
    '.withFailureHandler(function(e){m.style.color="#b00020";m.textContent=e.message||"Something went wrong.";b.disabled=false;})' +
    '.submitBid(TOKEN,g.value);});' +
    '</script>';
  return pageShell_('Your bid', body);
}

/** Called from the bid form. Public by necessity, so it checks the token and the deadline itself. */
function submitBid(token, goalKm) {
  const athlete = athleteByBidToken_(token);
  if (!athlete) throw new Error('This bid link is not valid.');
  const w = bidWindow_(todayIso_(), bidRules_());
  if (!w.open) throw new Error('Bidding is closed.');
  const goal = Math.round(Number(goalKm) * 10) / 10;
  if (!(goal >= 1 && goal <= 2000)) throw new Error('Enter a distance between 1 and 2,000 km.');
  const level = bidLevel_(athlete, w);
  if (level === null) throw new Error('You do not have enough history to bid yet.');
  saveBid_(athlete.name, w.month, goal, level);
  return 'Saved: ' + fmt1_(goal) + ' km, worth ' + fmtInt_(bidPoints_(goal, level, bidRules_())) + ' points if you hit it.';
}

/** Friday trigger. Emails everyone their link before a bid week, once. Safe to run by hand. */
function sendBidReminder() { bidReminder_(false); }

/** Run by hand: the reminder, to you only. Records nothing as sent. */
function sendBidReminderTestToMe() { bidReminder_(true); }

function bidReminder_(testOnly) {
  const w = bidWindow_(todayIso_(), bidRules_());
  if (!w.open) { console.log('Not a bid weekend. Bidding next opens on ' + w.opens + '.'); return; }
  const sentKey = 'BID_REMINDER_SENT_' + w.month;
  if (!testOnly && props_().getProperty(sentKey)) { console.log('Reminder for ' + w.month + ' already sent.'); return; }

  try { syncActivities(); } catch (err) { console.error('Pre-reminder sync failed: ' + err.message); }

  const athletes = listAthletes_().filter(a => testOnly ? sameMailbox_(a.email, ownerEmail_()) : a.email);
  if (!athletes.length) { console.log('Nobody to email.'); return; }
  const name = (ROUTES[Number(w.month.slice(0, 4))] || {}).title || CONFIG.CHALLENGE_NAME;

  let sent = 0;
  athletes.forEach(a => {
    try {
      const level = bidLevel_(a, w);
      const text = level === null
        ? 'You need ' + BID_RULES_.MIN_WEEKS + ' weeks of activities before you can bid, so not this month.'
        : 'Your level is ' + fmt1_(level) + ' effort km a week. Enter your bid by midnight at the end of ' +
          fmtDay_(w.closes) + ': ' + bidUrl_(a) + '\n\nThe link is yours: anyone who has it can bid as you.';
      MailApp.sendEmail({ to: a.email, subject: '🎯 Bid week starts ' + fmtDay_(w.monday), body: text, name: name });
      sent++;
    } catch (err) {
      console.error('Reminder to ' + a.email + ' failed: ' + err.message);
    }
  });
  console.log('Sent ' + sent + '/' + athletes.length + ' reminders.');
  if (!testOnly && sent > 0) props_().setProperty(sentKey, new Date().toISOString());
  if (!testOnly && sent < athletes.length) {
    alertOwner_('Bid reminder not fully sent', 'Sent ' + sent + ' of ' + athletes.length + '. See Executions in the Apps Script editor.');
  }
}

/**
 * Copies one calendar year of a person's activities into Activities, skipping any already there.
 * Used for the year before someone joins, which gives them a level. Works even if that year is closed.
 * Returns how many rows were added.
 */
function importYear_(athlete, year) {
  const acts = fetchActivities_(refreshAccessToken_(athlete),
    Date.UTC(year, 0, 1) / 1000, Date.UTC(year + 1, 0, 2) / 1000);
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(60000)) throw new Error('A sync is running. Try again in a minute.');
  try {
    const sheet = ensureActivitiesSheet_();
    const seen = existingActivityIds_(sheet);
    const rows = acts
      .filter(act => !act.private && act.visibility !== 'only_me' && !seen.has(String(act.id)))
      .map(act => activityRow_(athlete, act))
      .filter(row => row[6].slice(0, 4) === String(year));
    appendRows_(sheet, rows);
    return rows.length;
  } finally {
    lock.releaseLock();
  }
}

/**
 * Run by hand if needed: copies 2026 activities for people who joined after 2026 closed.
 * Their rows sit in Activities with everyone else's. The 2026 results do not change:
 * the dashboard drops people who were not in that season.
 * Logs each person's bid link (visible only in your execution log).
 */
function add2026HistoryForNewJoiners() {
  const all = listAthletes_();
  const in2026 = new Set(athletesFor_(2026, all).map(a => a.id));
  const joiners = all.filter(a => !in2026.has(a.id));
  if (!joiners.length) { console.log('No new joiners.'); return; }

  joiners.forEach(a => {
    console.log(a.name + ': added ' + importYear_(a, 2026) + ' activities from 2026.');
    console.log(a.name + ' bid link: ' + bidUrl_(a));
  });
}
