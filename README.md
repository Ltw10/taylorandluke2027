# Luke and Taylor

Wedding site for September 24, 2027. Plain HTML, CSS, and JavaScript, meant for GitHub Pages.

## Preview

```bash
python3 -m http.server 4173
```

Open http://127.0.0.1:4173/

## RSVPs

Replies are stored in Supabase, not in the website. Guests can insert a row. They cannot read the list. The Admin item in the menu asks for the email and password of a user you create in Supabase. The password stays in Supabase. It is not written into this repository, because anything in the repository is public once the site is published.

1. Create a project at [supabase.com](https://supabase.com) (or use one you already have).
2. Open `supabase/rsvp.sql`, replace `you@example.com` with your email, and run the file in the Supabase SQL editor. Add a second `insert` if Taylor should have a separate login.
3. In Supabase, go to Authentication → Users → Add user. Use that same email and choose a password. Turn off public sign-ups so strangers cannot create an account.
4. In Project Settings → API, copy the project URL and the `anon` public key into `js/config.js`. Do not put the `service_role` key in the site.
5. Open Admin on the site and sign in. The table is newest first. A second reply from the same person adds another row rather than replacing the first.

You can also read every row in the Supabase table editor without signing in on the site.

## GitHub Pages

The site is ready to publish from the root of `main`.

1. Push this branch.
2. In the repository on GitHub: Settings → Pages → Build and deployment → Deploy from a branch.
3. Choose `main` and `/ (root)`, then save.

The address will be https://ltw10.github.io/taylorandluke2027/

Paths in the HTML are relative, so the same files work on that address and on a custom domain later.

## Custom domain, later

When you have one:

1. Add a file named `CNAME` in the project root containing only the domain, for example `lukeandtaylor.com`.
2. In Pages settings, set that domain as the custom domain.
3. At your registrar, follow the DNS records GitHub shows on that settings page. Use a `CNAME` for a subdomain such as `www`, or the `A` records GitHub lists for an apex domain.
4. Update the `og:url` and `og:image` tags in `index.html` to the new domain.

## Photographs

`photos/` holds the copies the site actually serves. The original files in `engagement_pictures/` stay on your computer and are listed in `.gitignore`, because they are about 240MB and too large to publish.
