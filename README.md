# DayLog

DayLog is a small shared feed where people can sign up with an email address and password, choose a username, post daily updates, and like posts.

It is prepared for free hosting:

- **Vercel** hosts the website.
- **Supabase** securely handles email/password accounts and stores the shared feed.

## Put DayLog online for free

1. Create a free project at [Supabase](https://supabase.com/dashboard).
2. In the project, open **SQL Editor**, create a new query, paste in all of [supabase-schema.sql](./supabase-schema.sql), then select **Run**. This creates the accounts, posts, likes, and the rules that stop people changing one another's data.
3. In Supabase, open **Project Settings → API**. Copy the **Project URL** and the **Publishable key**. If the dashboard only shows an `anon` key, use that instead. Do not use the `service_role` key.
4. Create a GitHub repository and upload the contents of this folder to it.
5. At [Vercel](https://vercel.com/new), choose **New Project**, import the GitHub repository, and deploy it as an **Other** project.
6. Before deploying, open **Environment Variables** and add these two values:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | Your Supabase Project URL |
   | `SUPABASE_PUBLISHABLE_KEY` | Your Supabase Publishable key (or anon key) |

7. When Vercel gives you the website link, copy it. Back in Supabase, open **Authentication → URL Configuration** and set both **Site URL** and **Redirect URLs** to that link. This makes email-confirmation links return people to DayLog.

Vercel's free Hobby plan is intended for personal, small-scale projects. Supabase also has a free plan, so this setup does not require a paid server.

## Preview it on your computer

Set the same two Supabase values in your shell, then run:

```bash
npm start
```

Open `http://127.0.0.1:8787`.

## Notes

- The Publishable/anon key is designed to be visible in a browser. The database rules in `supabase-schema.sql` protect the data.
- Never put a Supabase `service_role` key in Vercel or this code.
- This is a small MVP. Add password reset, moderation, rate limiting, and reporting before using it for a larger public community.
