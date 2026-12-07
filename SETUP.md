# Going live

## 1. Delco's owner creates the database (10 minutes)
1. Owner signs up at supabase.com with a Delco email and creates an organization "Delco Power Washing".
2. Organization > Team > invite Danny as Developer.
3. New project: name `delco-os`, region US East, strong database password saved in a password manager.

## 2. Install the schema
Run `supabase/migrations/0001_crm_core.sql` in the project's SQL editor (or ask Claude to apply it through the Supabase connector).

## 3. Turn on sign-in
Authentication > URL Configuration: set Site URL to the Vercel address of this app and add it to Redirect URLs. Email sign-in links are on by default.

## 4. Connect the app
Project Settings > API: copy the Project URL and the `anon` public key into `public/config.js`, commit, push. Vercel redeploys.

## 5. First login
1. Owner opens the app, enters their email, clicks the link, and creates the company "Delco Power Washing". They are the owner.
2. Copy the company id from Settings into `public/config.js` as `companyId` (this switches the public quote form to live). Commit and push.
3. Each teammate opens the app and signs in once. The owner then adds them under Team with their role.

## 6. Move customers from Jobber
Jobber > Clients > export CSV. Import it into the `customers` table (Supabase Table Editor > Import data), mapping name, phone, email. Addresses go into `properties`. Do this once, then stop entering new work in Jobber.

## Roles
| Role | Can see and do |
|---|---|
| Owner | Everything, adds managers, edits company |
| Manager | Everything except adding owners/managers |
| Sales | Their own and unassigned leads, customers, quotes, schedule jobs |
| Crew | Only jobs they are assigned to; update job status |
| Bookkeeper | Invoices, payments, jobs, customers |

## Recovery
Supabase keeps daily backups on paid plans. On the free plan export tables from the Table Editor weekly.
