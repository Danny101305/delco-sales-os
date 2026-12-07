# Delco OS

The sales and operations system for Delco Power Washing: leads, quotes, scheduling, invoices and team performance. Built by Slasher Systemz.

- `public/` — the web app (plain HTML/JS, no build step). `index.html` is the CRM, `request.html` is the public quote form.
- `supabase/migrations/` — the database: tables, role rules (Row Level Security), XP ledger and the public lead-form function.
- With `public/config.js` empty the app runs in **demo mode** on made-up customers stored in the browser.

See `SETUP.md` to go live and `IMPLEMENTATION_STATUS.md` for what works and what is planned.

**Never commit customer data. This repository is public.** Customer records live only in Delco's Supabase database.
