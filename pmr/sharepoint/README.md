# PMR Central for SharePoint (Microsoft 365)

The same application as the standalone prototype, packaged as a SharePoint Framework (SPFx 1.24)
web part. In SharePoint it is shared and multi-user:

- **Data** lives in SharePoint lists on the site where the web part is added. Nothing is sent
  anywhere else.
- **Sign-in** is the person's Microsoft 365 account. There is no separate login and no service
  account; every read and write is made as the signed-in user.
- **Files** (attachments, saved decks) go to a document library on the same site.

> **Status: built and tested against a simulated SharePoint, not yet against a real tenant.**
> The data layer was exercised with several signed-in users (first-run setup, live updates,
> conflict detection, uploads) using `tools/mock-sharepoint.js`. The first deployment to a real
> site is the real test. See *First deployment checklist* below.

## What gets created on the site

| List | One item per | Purpose |
|---|---|---|
| PMR Config | setting | Organisation, people and roles, programs and section owners |
| PMR Periods | reporting month | Status, due date, review date |
| PMR Entries | period + program + section | The monthly submission and its status |
| PMR Register | risk, issue, action, decision or milestone | The living registers |
| PMR Log | event | Activity log and notifications |
| PMR Files | (library) | Attachments and saved review decks |

Each item has readable columns (status, owner, due date, program) for list views, Power Automate
and Power BI, plus `PMRData`, the full record the application reads. Version history is switched
on, so every change to every item is kept by SharePoint.

Because each section is its own item, two people updating different sections never collide. If
two people change the *same* item, SharePoint rejects the second save, the newer version is
shown, and the person is told.

## Build the package

Requires Node.js 22 LTS.

```bash
cd pmr/sharepoint
```

```bash
npm install
```

```bash
npm run build
```

The package is written to `pmr/sharepoint/sharepoint/solution/pmr-central.sppkg`.

`npm run build` first runs `node ../tools/build-spfx-assets.js`, which packs `pmr/js`, `pmr/css`
and the PowerPoint library into the web part and scopes every style rule under `.pmr-root` so
nothing leaks into or out of the SharePoint page.

## Deploy (SharePoint administrator, once)

1. Open the **tenant app catalog** (SharePoint admin center → More features → Apps → App catalog),
   or a **site collection app catalog** if you want to limit it to one site.
2. Upload `pmr-central.sppkg` and choose **Enable app** (do not tick "add to all sites" unless you
   want it everywhere).
3. No API permissions are requested. The web part only calls SharePoint on the site it is on.

## Set up a site (site owner, once)

1. Create or pick a team site for program reviews. Give contributors **Edit** (Members) and
   leadership **Read** (Visitors).
2. Site contents → **New → App** → add **PMR Central** (skipped if deployed tenant-wide).
3. Create a page: **New → Page → Apps → PMR Central** for a full-page app, or add the *PMR Central*
   web part to a full-width section of any page.
4. Open the page. First run shows two steps:
   - **Create the lists** (needs site owner rights).
   - **Choose the starting data**: import a PMR Central data export (`.json`), or load the
     fictional demonstration data for training.
5. You are now the PMO lead. Open **Setup** and enter each person's **email address** (it must
   match their Microsoft 365 sign-in), then check section ownership.

To bring across a standalone copy, open it, go to **Setup → Export all data**, and import that
file in step 4.

## Add it to Teams (optional)

In the team connected to the site: **+ → SharePoint → Pages** and pick the PMR Central page.

## Permissions: what is and is not enforced

| Rule | Enforced by |
|---|---|
| Only people with access to the site can open it | SharePoint |
| Visitors (Read) cannot change anything | SharePoint |
| A contributor edits only their own sections; only the PM approves; only the PMO lead publishes | The application |
| Every change is recorded with who and when | SharePoint version history and the PMR Log list |

Role rules are applied by the application, not by SharePoint, so a site Member who opens the
lists directly could edit an item by hand. That is the same trust level as a shared PowerPoint,
with full version history added. If stricter control is required, the next step is item-level
permissions set by a Power Automate flow when a section is approved; raise this with IT security
before loading export-controlled program data.

## Notifications (Power Automate)

The application writes every notification to the **PMR Log** list (`PMRType` = `notice`, `PMRTo` =
recipient email or `all`). Two small flows turn those into messages. Build them in Power Automate
on the same site; no premium connector is needed.

**Flow 1: send notifications**

1. Trigger: *SharePoint — When an item is created*, list **PMR Log**.
2. Condition: `PMRType` is equal to `notice`.
3. If yes, second condition: `PMRTo` is equal to `all`.
   - Yes: *Teams — Post message in a chat or channel* to the review channel, message = `Title`.
   - No: *Office 365 Outlook — Send an email (V2)* to `PMRTo`, subject "Monthly Program Review",
     body = `Title` plus a link to the PMR Central page.

**Flow 2: due-date reminder (no one has to click "Remind")**

1. Trigger: *Recurrence*, daily at 08:00 on weekdays.
2. *SharePoint — Get items*, list **PMR Periods**, filter `PMRStatus eq 'open'`.
3. *SharePoint — Get items*, list **PMR Entries**, filter
   `PMRPeriod eq '<period Title>' and (PMRStatus eq 'not_started' or PMRStatus eq 'draft' or PMRStatus eq 'returned')`.
4. *Select* `PMROwner`, then *union* to get distinct owners.
5. *Apply to each* owner: send one email listing their outstanding `PMRProgram` — `PMRSection`.

## Reporting

Point Power BI at **PMR Entries** and **PMR Register** for trend reporting outside the app. Use
the readable columns to filter, and parse `PMRData` (JSON) for the figures.

## First deployment checklist

These are the points that could only be simulated here. Check them on the first real site:

- [ ] Package uploads and enables in the app catalog without warnings.
- [ ] "Create the lists" succeeds as a site owner, and the six lists appear in Site contents.
- [ ] `Title` shows as *Enforce unique values* on the Config, Periods, Entries and Register lists.
- [ ] Importing the data file completes (several hundred items; allow a few minutes).
- [ ] A second person sees a change within about a minute without reloading.
- [ ] Two people editing the same action: the second sees the "someone else saved" message.
- [ ] An attachment and a saved deck appear in **PMR Files** and open from their links.
- [ ] A Visitor can read but gets "Not saved" if they try to change something.
- [ ] Print to PDF from *Generate Review* is acceptable inside the SharePoint page; if not, use
      the PowerPoint download and export to PDF from PowerPoint.

Known limits: lists are read in full on open (fine for years of monthly data; revisit beyond
about 5,000 section entries), and updates from other people arrive by polling every 45 seconds
rather than instantly.

## Try it without a tenant

```bash
node pmr/tools/mock-sharepoint.js
```

Open `http://localhost:8787/?user=you@example.com&name=You`. Use a second browser profile with a
different `user` to act as a colleague; add `&owner=0` for someone who is not a site owner.
`/webpart?user=…` shows the packed web part inside a page with its own conflicting styles.
