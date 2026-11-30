# PMR Central with a shared folder (no installation, no admin approval)

Use this when the SharePoint web part cannot be added to the app catalog yet. It gives the team
shared, multi-user Monthly Program Reviews using only things everyone already has: a SharePoint
document library, OneDrive sync, and Microsoft Edge or Chrome.

## How it works

- One HTML file, `PMR_Central_Team.html`, is the application. It contains no program data.
- The data is a folder of small files. Each section of each program each month is its own file,
  so two owners never write to the same file.
- The folder lives in a SharePoint library. OneDrive sync carries each person's changes to
  everyone else, and SharePoint keeps version history on every file.
- The browser reads and writes the synced folder directly. Nobody downloads, renames or uploads
  anything.

> **Status: tested with several simulated users sharing one folder in a browser.** It has not been
> run over a real OneDrive-synced library. Try it with two people first (see the checklist).

## Set up once (PMO lead, about 10 minutes)

1. In the team's SharePoint site, open **Documents** and create a folder, for example
   `Program Review`. Inside it create an empty folder named `PMR Data`.
2. Put `PMR_Central_Team.html` in `Program Review` (beside `PMR Data`, not inside it).
3. In SharePoint choose **Sync** on the library (or **Add shortcut to My files**) so it appears in
   File Explorer under your organisation's name.
4. In File Explorer, right-click `Program Review` → **Always keep on this device**.
5. Double-click `PMR_Central_Team.html` from File Explorer so it opens in Edge or Chrome.
6. Click **Choose the shared folder…**, pick `PMR Data`, and allow the browser to edit it. If the
   browser offers **Allow on every visit**, choose it.
7. Choose the starting data: **Import a data file** (the `.json` export of your programs) or the
   demonstration data. You are now the PMO lead.
8. Open **Setup**, replace any placeholder owners with real names, and check section ownership.

## Each team member (about 2 minutes, once)

1. Sync the same library (step 3 above) and set **Always keep on this device** (step 4).
2. Open `PMR_Central_Team.html` from File Explorer in Edge or Chrome.
3. Click **Choose the shared folder…** and pick `PMR Data`.
4. Pick your name from the list. The browser remembers both choices.

From then on: open the file, update, submit. Other people's changes appear within about a minute
(OneDrive sync time plus a 20-second check).

## What to expect

| Situation | What happens |
|---|---|
| Two people update different sections | Both are saved; no conflict is possible |
| Two people change the same item, one after the other | The second person is told someone saved first and sees the newer version |
| Two people add an action at the same moment | Both are kept; if they took the same number, one is renumbered automatically |
| Two people change the same item while one is offline | OneDrive keeps both files. PMR Central shows a banner naming the extra file so the PMO lead can delete the unwanted copy |
| Someone opens the file in Firefox, Safari or on a phone | A message asks them to use Edge or Chrome on a computer |
| The browser asks for permission again | Click **Reconnect**; choose *Allow on every visit* to stop being asked |
| OneDrive is paused or the PC is offline | Changes are saved locally and sync when OneDrive resumes |

## Limits you should know

- **No sign-in.** Each person says who they are once. Role rules (who can edit, approve, publish)
  are applied by the application, not enforced by SharePoint. Access control is the SharePoint
  library's permissions: give contributors edit access and leadership read access. This is the
  same trust level as today's shared PowerPoint, with version history on every change.
- **Read-only members cannot save.** Someone with only read access to the library can view but
  their changes will not sync. That is the intended behaviour for leadership.
- **Sync delay.** Updates travel at OneDrive speed, usually well under a minute.
- **Email and Teams notifications are not sent.** Notifications appear in the app. (The web part
  version adds them through Power Automate.)
- **Edge or Chrome on Windows or Mac only.**
- **Company policy can block it.** A few organisations disable the browser feature this relies
  on (File System Access). If *Choose the shared folder…* does nothing or is refused, that is
  the cause; ask IT, or use the web part route.
- **Do not edit the files in `PMR Data` by hand,** and do not open them in Excel or Notepad.
- **Export-controlled data:** the folder holds the same information as the review deck. Keep it
  in a library approved for that data, with the same access list.

## Showing it on a SharePoint page (leadership dashboard)

The live application cannot run inside a SharePoint page without the web part. A SharePoint page
can show a PowerPoint file, though, and that needs no approval:

1. In PMR Central open **Generate Review** and click **Update SharePoint dashboard file**. It
   writes `PMR_Dashboard_Latest.pptx` into `PMR Data/files`, replacing the previous one. The file
   holds the executive summary, the stoplight, one slide per program, and the risk, action and
   decision registers.
2. Get that file into a SharePoint library:
   - if `PMR Data` is already inside a SharePoint or Teams library, it is there already;
   - otherwise upload it once to a library, and each month upload again and choose **Replace**.
3. On the SharePoint page choose **Edit → + → File viewer**, and pick `PMR_Dashboard_Latest.pptx`.
   Publish the page.

Because the file name never changes, the page shows the newest version whenever the file is
replaced, and the page link stays the same. Leadership need only read access to that library.
Add a **Quick links** tile beside it pointing to the folder that holds `PMR_Central_Team.html`
for the people who update.

## Moving to the web part later

Nothing is lost. In **Setup → Export all data**, save the `.json` file, and import it on first run
of the SharePoint web part (`pmr/sharepoint/README.md`). The screens and workflow are identical.

## First-use checklist

- [ ] The file opens from File Explorer and shows "Connect to the team's PMR folder".
- [ ] After choosing `PMR Data`, the folder fills with `config`, `periods`, `entries`, `register`
      and `log` subfolders, and those appear in SharePoint.
- [ ] A second person connects, picks their name and sees the same dashboard.
- [ ] Person A submits a section; person B sees it change without reloading.
- [ ] Closing and reopening the browser reconnects without choosing the folder again.
- [ ] A read-only member can open and view.

## Build the team file

```bash
node pmr/tools/build-single.js --shared-folder
```

Writes `dist/PMR_Central_Team.html`.

## Try it without OneDrive

```bash
node pmr/tools/mock-sharepoint.js
```

Open `http://localhost:8787/team` in two tabs (add `?me=<person id>` to act as someone else). The
tabs share a private browser folder in place of the synced one.
