/**
 * Run once from the editor after setting Script Properties.
 * Idempotent: re-running replaces the triggers rather than duplicating them.
 */
function setup() {
  ['STRAVA_CLIENT_ID', 'STRAVA_CLIENT_SECRET', 'STRAVA_REDIRECT_URI', 'INVITE_KEY'].forEach(requireProp_);

  ensureActivitiesSheet_();
  refreshChallengeTab_();

  ScriptApp.getProjectTriggers().forEach(t => {
    const fn = t.getHandlerFunction();
    if (fn === 'syncActivities' || fn === 'sendWeeklyEmail' || fn === 'launch2027' || fn === 'sendBidReminder') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncActivities').timeBased().everyDays(1).atHour(21).create();
  ScriptApp.newTrigger('sendWeeklyEmail').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(21).create();

  // Only sends on the Friday before a bid week.
  ScriptApp.newTrigger('sendBidReminder').timeBased().onWeekDay(ScriptApp.WeekDay.FRIDAY).atHour(18).create();

  // The 2026 results email, at midnight as the year ends.
  if (CONFIG.YEAR === 2026 && Date.now() < Date.UTC(2027, 0, 1)) scheduleNewYearEmail();
  if (Date.now() < SEASON_2027_START_) {
    ScriptApp.newTrigger('launch2027').timeBased().at(new Date(SEASON_2027_START_)).create();
    console.log('2027 launch booked for 21:05 on 3 January.');
  }

  console.log('Triggers created (daily sync ~21:00, Sunday email ~21:00, ' + Session.getScriptTimeZone() + ').');
  console.log('Invite link: ' + inviteUrl_());
}

/**
 * Run once from the editor to send the New Year email at midnight as CONFIG.YEAR ends.
 * Idempotent: re-running replaces the trigger.
 */
function scheduleNewYearEmail() {
  // The UK is on GMT at New Year, so midnight UTC is midnight in London.
  const at = new Date(Date.UTC(CONFIG.YEAR + 1, 0, 1));
  if (at.getTime() <= Date.now()) throw new Error('Midnight on 1 January ' + (CONFIG.YEAR + 1) + ' has already passed.');
  ScriptApp.getProjectTriggers().forEach(t => {
    if (t.getHandlerFunction() === 'sendNewYearEmail') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('sendNewYearEmail').timeBased().at(at).create();
  console.log('New Year email scheduled for ' + at.toISOString() + '.');
}

/**
 * One-off for the 2026 cutover: these targets were met well before the new system,
 * so record them as already celebrated. Everyone else's banner still fires.
 */
function skipPast2026Celebrations() {
  const keys = [flagGroup_(2026)].concat(
    ['Daniel Sullivan', 'Ben Toogood', 'Daniel Gilderthorp'].map(n => flagAthlete_(n, 2026)));
  setFlags_(keys);
  console.log('Marked as already celebrated:\n' + keys.join('\n'));
}
