# Strava challenge: Apps Script backend

Replaces the Pipedream workflows (closing 31 March 2027). One Apps Script project bound to the Google Sheet does:

| What | How |
|---|---|
| Invite link: friend enters name + email, authorises Strava | `Web.gs` web app |
| Daily activity sync (~21:00 London). From 2027 each person's first sync of the year goes back to 1 January; a year is closed once its New Year email has gone | `syncActivities` → `Activities` tab (same columns as before, so `index.html` is unchanged) |
| Weekly email (Sunday ~21:00 London) | `sendWeeklyEmail` via Gmail (MailApp): one message to you, everyone else in BCC |
| Celebrations | Weekly email becomes a celebration when the group reaches **athletes × year km** (5 × 2,027 = 10,135 for 2027), and a banner appears for each athlete who reaches **year km** individually. Each is sent once. |
| Stretch goal | `STRETCH_TARGETS_KM` in `Config.gs` (11,000 km for 2026, 13,500 km for 2027). Once the group target is reached, the "Road to" box tracks the stretch goal instead, with km to go and the km a day needed, and the email celebrates it once when reached. |
| Monthly bid week | A separate points league from 2027, see [below](#monthly-bid-week). Settings are `BID_RULES_` in `Config.gs`; code is in `Bids.gs` and `Logic.gs`. |
| Route | `ROUTES` in `Config.gs`, one per year: North Pole to Equator (2026), Tokyo to London (2027). The date picks it. The dashboard has a matching copy and switches to 2027 at 21:05 on 3 January 2027 (preview with `?year=2027&demo=8000`). |
| Distance race | Once two or more people pass **year km**, the weekly email adds a "Race for the most km" table: those people ranked by distance this year, with the gap to the leader, km added this week and places gained or lost. The subject line announces a change of leader, and the New Year email shows the final standings and the champion. |
| New Year email | `setup()` books it for 2026 (or run `scheduleNewYearEmail`). It sends the year's results at midnight (London) as the year ends, and no weekly email follows for that year. `sendNewYearEmailTestToMe` previews it. Set that year's `AWARDS_CEREMONY` date in `Config.gs` if there is a ceremony to announce. |
| Biggest walker | Unofficial award for walks and hikes, which count towards nothing else. Kept back until the year ends: the New Year email names the winner and the dashboard then shows the standings. |

Private data (Strava tokens, emails, secrets, celebration flags) is in **Script Properties**, never in the public sheet.

## Monthly bid week

- **Effort km**: runs, paddle sports and anything not listed count 1:1; bike rides 1/3; e-bike, ski and snowboard 1/5; swims x4. Walks do not count.
- **Level**: average effort km a week over the 8 weeks ending the Sunday before the reminder, never below 10. New joiners need 4 weeks of history. It is fixed the first time it is worked out for a month.
- **Bid week**: the first full Monday to Sunday of the month. Bids are open from the Friday before until midnight on the Sunday. `sendBidReminder` emails each person their own link on the Friday; the weekly email (one message for everyone) only reminds them to use it.
- **Points**: hit the bid in bid week for 100 x (bid / level)², with bid / level counting up to 2. Each later week that reaches the bid again scores the same x (actual / bid), up to 1.5. A missed bid week makes later weeks worth half.
- `points.html` explains the rules to players; keep it in step with `BID_RULES_`.
- Bids are stored in the `Bids` tab, which is public like `Activities`, so bids can be seen before they close. Anyone who has a person's link can bid as them.

### Adding it to a running deployment

1. Paste in `Config.gs`, `Logic.gs`, `Web.gs`, `Store.gs`, `Email.gs`, `Setup.gs` and the new `Bids.gs`.
2. *Deploy → Manage deployments → edit the existing one → Version: New version*. Do **not** create a new deployment: that changes the `/exec` URL.
3. Run `setup()` to book the Friday trigger.
4. If someone joined after 2026 closed but before this version, run `add2026HistoryForNewJoiners` once so that they have a level. Later joiners get last year imported when they connect.
5. On a bid weekend, run `sendBidReminderTestToMe`, check the link, then `sendBidReminder`.

## Setup

1. **Sheet**: open the existing 2026 Google Sheet (make a backup copy first; for 2027 use a new one), shared "Anyone with the link can view" so the dashboard can read it). *Extensions → Apps Script*.
2. **Code**: create one script file per `.gs` file here and paste in the contents. *Project Settings → Show "appsscript.json"* and replace it with `appsscript.json`.
3. **Config**: edit `Config.gs` (`DASHBOARD_URL`, `STRAVA_SCOPE`).
4. **Script Properties** (*Project Settings → Script Properties*):

   | Property | Value |
   |---|---|
   | `STRAVA_CLIENT_ID` | from Strava API settings |
   | `STRAVA_CLIENT_SECRET` | from Strava API settings |
   | `STRAVA_REDIRECT_URI` | `https://stride-pink.vercel.app/challenge-callback` |
   | `INVITE_KEY` | a long random string (anyone with the invite link has it) |
   | `WEB_APP_URL` | the `/exec` URL from step 5, used for the invite link in logs and error emails |

5. **Deploy**: *Deploy → New deployment → Web app*, execute as **Me**, access **Anyone**. Copy the `/exec` URL.
6. **Vercel (RunCoach project)**: add the route from `vercel/` (pick the variant for your framework), set env var `CHALLENGE_APPS_SCRIPT_URL` to the `/exec` URL, redeploy. **Do not change the Strava callback domain** (`stride-pink.vercel.app` stays). Easiest: give Claude Code in the RunCoach repo the prompt in `vercel/RUNCOACH-CLAUDE-CODE-PROMPT.md`; it adds the route, checks the middleware and documents it in `CLAUDE.md`.
7. **Run `setup()`** once from the editor (grants permissions, creates the sheets and triggers, logs the invite link).
8. **Test**: use the invite link yourself, then run `syncActivities` and `sendWeeklyEmailTestToMe` (emails only you, records nothing).
9. Send the invite link to friends.

## Cutting over from Pipedream

Disable the Pipedream workflows **before** `setup()` creates the triggers. Both write to the sheet and Pipedream does not know about rows the script added, so running both duplicates rows. Friends re-authorise through the new invite link (this also collects their email).

## Things to know

- **Scope**: `activity:read` (public activities). Strava's docs, as I recall them, say this also covers "Followers"-visibility activities and excludes only "Only You"; that is not verified. Activities set to "Only You" are never read.
- **Year**: chosen by date. The 2027 season starts at 21:05 on Sunday 3 January 2027: `setup()` books two one-off sends: the New Year email (midnight at the end of 31 December) and `launch2027` (21:05 on 3 January, the first Silk Road email). The dashboard switches with the second. No edits, tab renames or new spreadsheet. `launch2027` also books the 2027 New Year email, and the dashboard header then links to the 2026 results. Run `previewSilkRoadEmailToMe` to see a sample with made-up distances.
- **Group target** counts everyone registered or with activities this year in the sheet, so a new joiner raises it. A celebration already sent is not repeated.
- **Route**: 2026 landmarks scale so the finish equals the group target; 2027 distances are fixed, straight-line between cities, ending at London on the stretch goal.
- **Public functions**: Apps Script exposes functions without a trailing underscore to pages it serves. Only people holding the invite key (or completing a Strava callback) are ever served an HTML page. Rotate `INVITE_KEY` if the link leaks. `sendWeeklyEmail` refuses to run twice within 5 days.
- **Revoked tokens**: the sync marks the athlete, emails you once, and the invite link re-authorises them.
- **Strava rotating refresh tokens** are saved on every refresh.
- **Dashboard**: `index.html` still hardcodes names, colours, targets and milestones. The `Challenge` tab (year, targets, participant count) is written for it to read; that change is separate.

## Not yet verified in a live deployment

- Strava accepting a different path on `stride-pink.vercel.app` as the `redirect_uri` (it should only check the domain).
- The invite form's redirect to Strava from inside the Apps Script page (a "Continue to Strava" link is shown as a fallback).
- Trigger timing: `atHour(21)` fires at some point within that hour.

## Tests

```
node apps-script/test/logic.test.js
```

Covers the date, stats, celebration and email logic (`Logic.gs`). Anything that calls Google or Strava services can only be tested in a real deployment.
