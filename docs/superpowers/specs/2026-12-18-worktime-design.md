# Worktime: personal work-day tracker (design)

Date: 2026-12-18 · Status: approved by owner 2026-12-18 (hosting at https://amineocto.github.io/worktime/ approved)

## Intent

One person (the owner) wants to track their working hours on their own iPhone,
instead of keeping it in their head or in notes. They start and pause a timer as
often as they like during the day, see at a glance how much they have worked and
how much is left against a daily goal, fill in past days, get a loud, fun alarm
when the goal is reached, and see weekly and monthly overviews.

It must be usable on their personal iPhone with **no Xcode, no Apple developer
account, no expiry and no cost**. That is why this is a web app installed to the
home screen, not a native app.

## Goals

1. **Start / Pause** button. Any number of sessions per day; pauses don't count.
2. **Live counter**: time worked today and time left against today's goal.
   Default goal 8h; the goal can be changed per day.
3. **History**: enter or correct hours for any past day.
4. **Goal alarm**: when today's worked time reaches the goal, a real alarm rings,
   showing a funny message the owner picked from a list.
5. **Stats**: overview of the current week and the current month.

## Non-goals

- No accounts, no login, no server-side data, no sync between devices.
- No Android or desktop-specific design (it will work in a desktop browser, but
  the iPhone is the target).
- No overtime pay, projects/clients, or export (could come later).

## Anti-goals (failure even if it "works")

- The timer drifts or loses time when the app is closed, the phone locks, or the
  phone restarts.
- The alarm rings while the owner is on a pause, or rings twice, or doesn't ring.
- Data disappears (e.g. storage wiped) without the owner being able to get it back.
- Starting/pausing takes more than one tap plus the alarm hop (see Alarm).

## Constraints

- iPhone Safari, installed via "Add to Home Screen" (standalone web app).
- Data stays on the phone (browser storage). Home-screen web apps are not subject
  to Safari's 7-day storage eviction, but the owner must be able to export/import
  a backup file anyway (cheap insurance; see Data).
- A web page cannot ring when it is closed. The alarm is delegated to the iPhone
  Clock app through an iPhone Shortcut (see Alarm).
- Must be served over HTTPS from a stable URL so the home-screen icon keeps
  working. Hosting: GitHub Pages on the owner's GitHub account (static files,
  free). The repository is public; it contains only code, never the owner's data.
  The URL is fixed before first real use, since storage and the home-screen icon
  belong to that exact address: `https://amineocto.github.io/worktime/` (repo `amineocto/worktime`, public).

## Approaches considered

| Approach | Trade-off | Verdict |
|---|---|---|
| Native iPhone app (Swift) | Best alarm (built-in). Needs Xcode (~10 GB) and either reinstalling every 7 days (free Apple ID) or $99/year. | Rejected: owner wants no expiry, no cost. |
| Flutter / React Native | Same Apple signing limits and still needs Xcode. | Rejected for the same reason. |
| **Web app on home screen + Shortcut for the alarm** | Free, never expires, nothing to install on the Mac. Alarm when closed needs a one-time Shortcut and a brief hop to the Shortcuts app on Start/Pause. | **Chosen by the owner.** |

## Design

### Screens (bottom tab bar)

**Today**
- A large ring filling toward the goal; center shows `Worked 5h 12m`, below it
  `Left 2h 48m` (or `+0h 35m over` once past the goal) and the expected finish
  time (`Done at ~17:48`) while running.
- One big button: **Start** / **Pause**.
- Today's goal, tappable to change it for today only (hours + minutes).
- List of today's sessions (`09:02 – 12:30`, `13:15 – running`), each editable
  or deletable (to fix a forgotten pause).

**History**
- Month calendar; each day shows worked hours and a colored dot (goal met / not
  met / no data). Arrows to change month.
- Tap a day → day detail: its goal, its sessions, and an **"Enter total"** option
  to type hours directly (e.g. `7h 30m`) without sessions. A day is either
  session-based or a typed total; typing a total replaces the sessions after a
  confirmation.

**Stats**
- **This week** (Mon–Sun): bar per day vs. its goal line; total, average per
  worked day, days goal met, balance (worked − goal summed over days with data).
- **This month**: same figures plus a compact bar per day; arrows to browse
  previous weeks/months.

**Settings**
- Default daily goal (8h). Optionally a different default per weekday
  (e.g. Friday 6h): builder's call whether to include; owner did not ask.
- Alarm messages: a pre-filled list of funny messages, each with a checkbox
  (included in rotation) plus add / edit / delete. Mode: pick one fixed message,
  or random among the checked ones.
- Alarm on/off, and Shortcut setup instructions + "Test alarm" button.
- Backup: export data to a JSON file, import from a JSON file.

### Time model (the part that must not drift)

- A session is `{start: timestamp, end: timestamp | null}`. Worked time =
  sum of `(end or now) − start`. Nothing is counted by a ticking timer; the
  display just recomputes every second. Closing the app, locking or restarting
  the phone loses nothing.
- A day belongs to the date its session **started** (local time). A session left
  running past midnight is not split. Builder may add a gentle prompt if a session
  has been running more than ~14h ("Forgot to pause?").
- A day record: `{date, goalMinutes, sessions[], manualTotalMinutes | null}`.
  Day total = manual total if set, otherwise sum of sessions.
- Days with no record use the default goal for display but count as "no data"
  in stats (not as a missed goal), so weekends don't drag the averages down.

### Alarm (via iPhone Shortcut)

- One-time setup: the owner adds a Shortcut named **"Worktime Alarm"** (the app
  provides an iCloud share link or step-by-step instructions). The Shortcut
  receives text input and:
  - `set|HH:MM|message` → delete any existing alarm labelled with the Worktime
    prefix, then create a Clock alarm at HH:MM labelled with the message.
  - `clear` → delete any Worktime alarm.
- On **Start**: the app computes the finish time (`now + left`) and opens the
  Shortcut via its URL scheme with `set|…`. If the goal is already reached,
  nothing is set.
- **No https callback back to the app**: an https return URL would open Safari,
  whose storage is separate from the home-screen app, so the owner would see an
  empty app. The owner returns with iOS's back breadcrumb or the app switcher.
  The spike confirms what that hop feels like.
- On **Pause**: opens the Shortcut with `clear`, so it never rings during a pause.
- Editing a goal or sessions while running re-sets the alarm.
- If the app happens to be open at goal time, it shows a full-screen
  celebration with the same message, **silent**: the Clock alarm is the only
  thing that rings, so it never rings twice.
- If the Shortcut isn't installed or alarm is off, Start/Pause work normally
  with no hop.
- **Must be verified first (spike)**, run by the owner on their own iPhone with
  a throwaway page and the Shortcut. The rest of the app (time model, screens,
  stats, data) does not depend on it and is built meanwhile; only the alarm
  module waits for the owner's decision. Check that the Shortcut can
  create and delete labelled Clock alarms without extra confirmation prompts,
  and how the return to the web app behaves. If deletion of a specific alarm isn't
  possible, fall back to: one fixed reusable alarm that the Shortcut re-times and
  toggles. If the hop is too clunky, fall back to setting the alarm only on Start
  and a "Cancel alarm" button. The owner decides after trying it.

### Data

- Stored in browser storage on the phone (IndexedDB or localStorage: builder's
  call). Settings and messages stored alongside.
- Export / import as one JSON file, covering everything.

### Look

- Clean, iOS-like, dark and light mode following the phone, big touch targets,
  works one-handed. App icon and name "Worktime" on the home screen.

## Decided by the owner

- Web app on the home screen + Shortcut alarm (not native, not Flutter).
- Daily goal default 8h, adjustable per day.
- Funny alarm messages the owner chooses from.
- Week and month stats.

## Calls made by Claude (owner can override)

- Four tabs: Today, History, Stats, Settings.
- Day ownership by start date; no midnight splitting.
- Days without data excluded from averages and "goal met" counts.
- Manual total and sessions are mutually exclusive per day.
- Backup export/import included.
- Hosting on GitHub Pages under the owner's GitHub account, public repo
  containing code only.
- App name "Worktime".
- In-app celebration is silent; only the Clock alarm rings.
- No callback from the Shortcut back to the app.

## Left to the builder

- Framework/tooling (plain HTML/JS vs. a small framework), storage API, chart
  drawing, exact visuals, the starter list of funny messages, service worker /
  offline caching, test setup.
