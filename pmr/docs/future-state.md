# Monthly Program Review: future-state process, architecture and rollout

This document accompanies the PMR Central prototype in `pmr/`. It contains no company data. The assessment of the existing deck is a separate, confidential file that is not stored in this repository.

## 1. The change in one sentence

Today the PowerPoint is where program information is kept, so every update means editing, saving and re-sending a file. In the future state the information is kept once in a shared store, each owner updates only their part, and the PowerPoint is an output that is generated on demand.

## 2. Design principles

1. **Enter once.** Every fact has one owner and one place. A supplier risk that affects three programs is one record.
2. **Carry forward by default.** A new month starts as a copy of the last one. Owners change what moved and confirm the rest.
3. **Separate monthly actuals from standing information.** Actuals start blank each month. Budgets, targets, contract status and plans stay until someone edits them.
4. **Calculate, do not ask.** Year-to-date figures, trends, status colours, overdue flags and the executive summary are derived.
5. **One rule set for status.** Thresholds are published and identical for every program. An override is allowed, needs a rationale, and is visibly marked.
6. **Living registers.** Risks, issues, actions, decisions and milestones are never re-typed; they stay open until closed.
7. **The deck is disposable.** It can be regenerated at any time and always matches the data.

## 3. Roles

| Role | Does | Cannot |
|---|---|---|
| Functional owner (Finance, Operations, Quality, Supply Chain, Engineering) | Updates and submits assigned sections; maintains own risks and actions | Edit other functions' sections; change an approved section |
| Program manager | Owns Program Summary and Customer & Contract; reviews, approves or returns every section for their programs | Publish the period |
| PMO lead | Opens the period, sets dates, chases, generates and publishes the review, opens the next period | – |
| Leadership | Reads the dashboard and the published review | Edit |

## 4. Monthly workflow

| Day | Step | Who | What the system does |
|---|---|---|---|
| 1 | Open the period | PMO lead | Creates every section from last month, blanks the monthly actuals, notifies owners |
| 1–5 | Update | Functional owners | Shows last month beside every field, marks what was carried forward, previews the resulting status, offers "no change" in one click |
| 3 | Reminder | Automatic | Lists outstanding sections per person in one message |
| 1–6 | Review | Program managers | Shows what changed from last month; approve, or return with a note that notifies the owner |
| 6 | Readiness check | PMO lead | Submission matrix shows every program and section; the draft deck is watermarked until all sections are approved |
| 7 | Generate | PMO lead | Builds the executive summary, stoplight, program slides, registers and approval record |
| Review day | Present | Leadership | Live dashboard or the generated PowerPoint or PDF |
| Review day | Publish | PMO lead | Locks the period, stores it in history, and makes the next period available |

A worked example, as shown in the prototype's demo data: the finance analyst enters three numbers per program and a comment; year to date is calculated. The supply chain manager updates material cost and supplier on-time delivery, and leaves contract coverage untouched because it has not changed. The chief engineer confirms "no change" on four programs with four clicks. The program manager opens the sections marked *Submitted*, sees two fields changed, and approves. The quality lead's section is returned with a note because a count does not match the customer portal; the owner is notified and resubmits. Nobody opens PowerPoint.

## 5. Information model

| Object | Key fields | Lifetime |
|---|---|---|
| Program | name, customer, type, program manager, section owners | Standing |
| Period | month, status (open or published), due date, review date, safety moment | One per month |
| Section entry | program, period, section, data, status (not started, draft, submitted, returned, approved), who and when, attachments | One per program, section and month |
| Risk / opportunity | programs, probability, impact, mitigation, owner, date, trend | Living |
| Issue | programs, impact, recovery plan, owner, date, escalated | Living |
| Action | program, owner, due date, source | Living |
| Decision / escalation | program, ask, needed by | Living |
| Milestone | program, baseline, forecast, actual | Living |
| Activity log | who, when, what | Append-only |

Sections and the function that owns them: Program Summary (PM), Cost & Financials (Finance), Delivery, Labor & Capacity (Operations), Quality (Quality), Procurement & Suppliers (Supply Chain), Engineering (Engineering), Customer & Contract (PM). The field list for each is in `js/model.js` and is shown in the application under *How it works*.

## 6. Automation included in the prototype

| Need | How it is met |
|---|---|
| Carry forward last month | New period copies standing fields and blanks monthly actuals |
| Update only what changed | Carried-forward and changed fields are tagged; "no change" submits in one click |
| Automatic status | Seven dimensions and an overall status calculated from thresholds |
| Highlight changes | Field-level comparison with the prior month on the review screen and program page |
| Missing submissions | Submission matrix, outstanding-by-contributor list, counts in the navigation |
| Overdue actions | Flagged in the register, on the dashboard, in the deck, and escalated after 14 days |
| Notifications | Opening, reminder, submission and return messages (in-app in the prototype) |
| History | Every period retained; any past month can be opened or regenerated |
| Executive summary | Written from the data: health counts and movement, sales, delivery, top risk, actions, decisions |
| Leadership attention | Rules flag health declines, a dimension turning red, new or rising high risks, escalated issues, decisions near their need date, aged actions, and status overrides |
| Conflicting versions | One record per section with one owner; approved sections are locked |

## 7. Architecture

### Prototype (what is in this repository)

A static web application with no server: HTML, CSS and plain JavaScript. Data is one JSON document in the browser's local storage. The role switch in the sidebar stands in for sign-in. PowerPoint files are produced in the browser with PptxGenJS.

```
index.html
js/model.js    section schemas, status rules, roll-ups, change detection, summary   (no DOM)
js/store.js    persistence and every workflow operation (submit, approve, publish…)
js/seed.js     fictional demo data
js/charts.js   SVG charts
js/ui.js       shell, navigation, forms, dialogs
js/views.js    screens
js/deck.js     slide model → HTML preview and PowerPoint
```

`model.js` and `deck.js` do not touch the page, so the same code runs on a server; `tools/sample-deck.js` proves this by generating the deck from Node.

### What production needs

The prototype is single-user. Three things must be added for real multi-user use, and each maps to one part of the code:

| Gap | What to add | Where it plugs in |
|---|---|---|
| **Shared database** | A store all users read and write, with row-level versioning | Replace `P.load` / `P.save` and the operations in `store.js` with API or list calls. Each function there is already one transaction |
| **Authentication and permissions** | Company single sign-on; role and section ownership enforced on the server | Replace the demo user switch; the rules are in `P.can` |
| **Document storage** | Company-approved library for attachments and published decks | `P.attach` currently stores only the file name |
| Notifications | Email or chat messages and a due-date schedule | `notify()` in `store.js` |
| Source-system feeds (later) | Finance, delivery and quality actuals loaded automatically | Pre-fill section entries before the owner reviews them |

### If nothing can be installed yet

`js/backend-folder.js` stores the same records as small files in a folder the user picks. Kept in
a SharePoint library that the team syncs with OneDrive, it gives shared multi-user operation with
no deployment at all. See [`shared-folder.md`](shared-folder.md). It is the interim step before
the web part below.

### Two ways to build it

Option A is now implemented in [`pmr/sharepoint`](../sharepoint/README.md): a SharePoint Framework web
part with a SharePoint Lists backend (`js/backend-sp.js`). It uses Lists, site sign-in and a
document library directly, with Power Automate for notifications. Power Apps is not required.

**Option A: Microsoft 365 (recommended if the company already uses SharePoint and Teams).**

| Layer | Component |
|---|---|
| Data | Microsoft Lists or Dataverse tables matching section 5 |
| Sign-in and roles | Entra ID; SharePoint groups per function and per program |
| Forms and dashboard | This web application as a SharePoint Framework web part calling the SharePoint REST API as the signed-in user |
| Workflow and reminders | Power Automate: open period, due-date reminders, submit and return notifications in Teams or Outlook |
| Files | SharePoint document library with retention labels |
| Reporting | Power BI for trends; deck generation by this code in an Azure Function or by Power Automate |

Advantages: no new vendor, existing security and export-control boundary, fastest approval. Limits: Lists need care above a few thousand rows per list; complex forms take effort in Power Apps.

**Option B: Small custom web application.**

| Layer | Component |
|---|---|
| Front end | This application |
| API | A thin service (Node or .NET) exposing the operations in `store.js` |
| Data | PostgreSQL or SQL Server, one table per object in section 5, optimistic locking with a version column |
| Sign-in | OpenID Connect against the company identity provider |
| Files | Company object storage or SharePoint through Graph |
| Jobs | Scheduled reminders and deck generation |

Advantages: full control of the experience and of integration with finance and manufacturing systems. Limits: needs hosting, an owner in IT, and a security review.

Either way, defence and export-controlled program data must stay inside the company's approved environment. Decide that boundary with IT security before any real data is loaded.

### Multiple programs and divisions

The data model already keys everything by program, and the dashboard, registers and deck loop over whatever programs exist. Adding a program is one record plus section owners. Adding a division needs one more key on Program and a filter on the dashboard.

## 8. Rollout

| Phase | Duration | Scope | Exit test |
|---|---|---|---|
| 0. Agree | 2 weeks | Confirm sections, fields, owners and status thresholds with each function; pick option A or B; security review | Signed-off field list and thresholds |
| 1. Pilot | 1 monthly cycle | Two programs, real data, run in parallel with the existing deck | Generated deck accepted in the review; owners report less time spent |
| 2. All programs | 2 cycles | Every program; load 12 months of history; turn on reminders; retire the shared PowerPoint | No manual slide edits for a full cycle |
| 3. Integrate | Following quarter | Feed financial, delivery and quality actuals from source systems so owners confirm rather than type | Half of monthly fields pre-filled |
| 4. Extend | As needed | Structured supplier cost walks and scorecard detail, other divisions, an assistant-drafted narrative | – |

Measures to track from the pilot onward: hours spent preparing the review, days from month end to review, sections submitted by the due date, number of versions of the deck (target: one), and overdue actions.

## 9. Risks to the change itself

| Risk | Response |
|---|---|
| Owners keep a private spreadsheet and paste late | Make the form faster than the slide: few fields, last month pre-filled, one-click "no change" |
| Leadership misses a favourite chart | Pilot with the generated deck beside the old one and close the gaps before cut-over |
| Status rules feel unfair for unusual programs | Allow the visible, reasoned override; review thresholds quarterly |
| Analyst detail is lost | Attach working files to the section; add structured tables in phase 4 if they are used |
| Tool becomes another thing to maintain | Name a product owner in the PMO and a technical owner in IT before phase 2 |
