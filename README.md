# Kanvas

Quotes, leads and projects for interior design studios in India.

## How it runs
- Plain static site: `index.html`, `js/`, `directory.json`. No build step.
- Hosted on Netlify (settings in `netlify.toml`), deploys on every push to `main`.
- Logins and studio data live in Supabase. `config.js` holds the project URL and the publishable key, which is safe to publish because row level security limits each login to its own studio.
- Without `config.js` values the app runs with no login and saves in the browser only.

## One-time database setup
Run `supabase/setup.sql` in Supabase > SQL Editor. It is safe to run again.

## Team
Studio setup > People and logins: invite by email. The person signs up on the site with that email and joins the studio.

## Never commit
The Supabase secret / service_role key or the database password.
