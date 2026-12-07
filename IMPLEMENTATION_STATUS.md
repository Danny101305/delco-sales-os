# Implementation status (Dec 7, 2026)

## Working and tested
- Database schema with Row Level Security, tested on Postgres 16 with owner, two reps, crew and an outsider:
  reps see only their own and unassigned leads; outsiders and the public see nothing; reps cannot promote themselves or add members;
  XP cannot be inserted by users and each award happens once; crew see only assigned jobs and no invoices; payments mark invoices paid.
- Public quote form function with input limits and a 3-per-hour repeat limit.
- Web app (demo mode, browser-tested end to end): new lead → log call (first reply time) → quote from price book → customer approves →
  customer, property and job created → schedule with crew → job done → invoice → payment → paid. Leaderboard updates. Phone layout works.

## Built, not yet tested against a live Supabase project
- Email-link sign-in, company creation, adding teammates, live data loading (waiting on Delco's Supabase project).

## Planned
- Real text and email sending (Twilio / Resend) with an approval step, and automatic first reply.
- Online quote approval and card payments (Stripe).
- Recurring jobs, job photos and checklists for crews, time tracking.
- Jobber CSV import tool; QuickBooks export.
- Reporting: job profitability and commissions (needs job costs and approved commission rules).
