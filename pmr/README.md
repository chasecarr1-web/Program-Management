# PMR Central — Monthly Program Review prototype

A working prototype that replaces "everyone edits and re-uploads a PowerPoint" with one shared
place where each owner updates their section once and the review assembles itself.

**All data is fictional.** Programs, customers, suppliers, people and numbers are invented. This
repository is public: never commit real program data, real decks, or assessments of them.

## Run it

No build step. Open `pmr/index.html` in a browser, or serve the folder:

```bash
python3 -m http.server --directory pmr 8080
```

Data is saved in the browser's local storage. *Reset demo data* in the sidebar restores the
starting state. Demo dates are generated relative to today.

## Walk the monthly cycle

Use **Demo: view as** in the sidebar to change role.

1. **Carla Nguyen (Operations)** → *My Updates*. Last month is already filled in. Open a section,
   enter the monthly numbers, watch the status preview, submit.
2. **Dev Patel (Engineering)** → *My Updates* → **No change** submits a section in one click.
3. **Grant Keller (Program Manager)** → *Review & Approve*. Open a submitted section, see what
   changed from last month, approve it or return it with a note.
4. **Morgan Ellis (PMO Lead)** → *Review & Approve* to chase and bulk-approve, then
   *Generate Review* to download the PowerPoint or print to PDF, publish the period, and open the
   next one. Everything carries forward.
5. **Robert Lang (Leadership)** → read-only dashboard, program pages and history.

## Screens

| Screen | Purpose |
|---|---|
| Portfolio Dashboard | Stoplight by program and dimension, key figures, automatic executive summary, items needing leadership attention |
| Program page | Health with reasons, performance to budget, 12-month trends, risks, issues, actions, milestones, what changed |
| My Updates | Contributor workspace: assigned sections, own actions and risks |
| Section editor | Fields with last month alongside, carried-forward tags, live status preview, attachments, submit |
| Review & Approve | Submission matrix, outstanding by contributor, reminders, period settings, activity log |
| Risks, Issues & Actions | One register for risks and opportunities, issues, actions, decisions and escalations, milestones |
| Reporting History | Health by period; open any past month or regenerate its deck |
| Generate Review | Readiness, slide options, live slide preview, PowerPoint download, print to PDF, publish |
| How it works | The cycle, section ownership and the status rules |
| Setup | People and roles, section ownership, add a program, export or import all data |

## Sharing with a team

Two ways to make it multi-user, same screens and workflow in both:

| Route | Needs | Guide |
|---|---|---|
| **Shared folder** | Nothing installed: a SharePoint library synced with OneDrive, and Edge or Chrome | [`docs/shared-folder.md`](docs/shared-folder.md) |
| **SharePoint web part** | A SharePoint admin to add the package to the app catalog | [`sharepoint/README.md`](sharepoint/README.md) |

Start with the shared folder if the app catalog is not available; export the data and import it
into the web part later.

## SharePoint (Microsoft 365) web part

[`sharepoint/`](sharepoint/README.md) packages the same application as a SharePoint Framework web
part. Data is stored in SharePoint lists on the site, people sign in with their Microsoft 365
account, and changes are shared between users. It has been tested against a simulated SharePoint
(`tools/mock-sharepoint.js`), not yet against a real tenant.

## Tools

```bash
node pmr/tools/build-single.js
```

Writes `dist/PMR_Central.html`: one self-contained file to email or host on an intranet page.

```bash
npm install pptxgenjs@3.12.0
```

```bash
node pmr/tools/sample-deck.js --approved
```

Writes `dist/Sample_Monthly_Program_Review.pptx` from the demo data without a browser, using the
same code the application runs.

## Documentation

[`docs/future-state.md`](docs/future-state.md) covers the recommended process, the monthly
workflow, the information model, the architecture, what is needed to connect a shared database,
sign-in and document storage, and the rollout plan.

## Limits of the standalone copy

- Single browser, single user at a time; the role switch is not security.
- Notifications are shown in-app only.
- Attachments record the file name, not the file.

The SharePoint version removes the first and third limits and adds email and Teams notifications
through two small Power Automate flows.
- The executive summary is rule-based text.

`vendor/pptxgen.bundle.js` is PptxGenJS 3.12.0 (MIT licence, see `vendor/pptxgenjs.LICENSE`).
