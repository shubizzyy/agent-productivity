# Agent Productivity

A central place for Company ABC's managers to track what each support agent sends, how many productive hours that makes, and what they are owed.

## What it does

- **Reads daily report emails.** Paste one in, or connect the hr.team mailbox so they arrive by themselves. Uneven formatting such as `Approved -35` and `Sent - 35` is handled.
- **Works out hours and pay** from the Sent count only.
- **Overview by month:** team productivity, waste hours, missing reports, pay to date, and a CSV download.
- **Agent record:** every shift with sent, waste, extra and pay.
- **Approvals:** extra productivity and make-up hours are paid only after an admin approves them.

## How pay is calculated

| Item | Rule |
|---|---|
| Daily target | 4 hours × 13 emails = 52 |
| Hourly rate | $150 ÷ 104 hours (26 days × 4) = $1.44 |
| Productive hours | Sent ÷ 13, up to the day's target, plus approved make-up hours |
| Waste hours | Shortfall ÷ 13, less approved make-up hours |
| Extra | Emails above target ÷ 13, paid at the same rate once approved |

Example from the brief: 35 sent is 2.69 productive hours, 1.31 waste hours and $3.88.

### Assumptions where the brief is silent

- The hourly rate is fixed at 26 working days a month, so a fully worked month with 27 shifts pays slightly over $150 and one with 25 slightly under.
- Part hours count.
- Work on an agent's day off is all extra, so it needs approval.
- A scheduled shift with no report counts as 4 waste hours until a report arrives.
- The shift date comes from the subject line (DD/MM/YYYY), since late shifts report after midnight.
- Make-up emails are recorded separately from the daily report and count towards the month of the original shift, up to the hours missed.
- A second report for the same agent and date replaces the first. If Sent changed, extra needs approving again.

The numbers live in `lib/rules.js`.

## Run it locally

Needs Node 20.9 or later.

```
npm install
npm run dev
```

Open http://localhost:3000 and sign in with `admin`. Without `DATABASE_URL`, data is kept in an embedded Postgres in `./.data`. Run the calculation tests with `npm test`.

## Deploy on Vercel

1. Import this repository at vercel.com/new.
2. Add `ADMIN_PASSWORD` as an environment variable, and `INBOUND_SECRET` if you want email import.
3. In the project's Storage tab, add a Neon Postgres database. Check that it sets `DATABASE_URL`.
4. Redeploy. Tables are created on first use.

See `.env.example` for all settings.

## Connect the mailbox

`integrations/gmail-import.gs` is a Google Apps Script that runs in the hr.team Gmail account and sends new reports to `/api/inbound`. Setup steps are at the top of the file. Emails it can't read, or from unknown senders, get a `productivity-failed` label.

## Code map

- `lib/rules.js`: business rules and calculations
- `lib/parse.js`: report email reader
- `lib/data.js`, `lib/db.js`: queries and schema
- `app/`: pages, server actions and API routes (Next.js)
- `test/`: calculation and parser tests

## Known limits

One shared management password, no separate agent logins. The mailbox script needs Gmail or Google Workspace.
