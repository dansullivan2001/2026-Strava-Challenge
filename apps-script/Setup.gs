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
    if (fn === 'syncActivities' || fn === 'sendWeeklyEmail' || fn === 'launch2027' || fn === 'final2026') ScriptApp.deleteTrigger(t);
  });
  ScriptApp.newTrigger('syncActivities').timeBased().everyDays(1).atHour(21).create();
  ScriptApp.newTrigger('sendWeeklyEmail').timeBased().onWeekDay(ScriptApp.WeekDay.SUNDAY).atHour(21).create();

  if (Date.now() < FINAL_2026_EMAIL_) {
    ScriptApp.newTrigger('final2026').timeBased().at(new Date(FINAL_2026_EMAIL_)).create();
    console.log('Final 2026 email booked for midnight at the end of 31 December.');
  }
  if (Date.now() < SEASON_2027_START_) {
    ScriptApp.newTrigger('launch2027').timeBased().at(new Date(SEASON_2027_START_)).create();
    console.log('2027 launch booked for 21:05 on 3 January.');
  }

  console.log('Triggers created (daily sync ~21:00, Sunday email ~21:00, ' + Session.getScriptTimeZone() + ').');
  console.log('Invite link: ' + inviteUrl_());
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
