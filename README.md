# Luke and Taylor

Wedding site for September 24, 2027. Plain HTML, CSS, and JavaScript, meant for GitHub Pages.

## Preview

```bash
python3 -m http.server 4173
```

Open http://127.0.0.1:4173/

## RSVPs

Guests enter their name, check who is coming from their invitation, then add dietary restrictions. Parties and replies live in the `wedding` schema of the connected Supabase project. The golf league schemas are separate. Guests can look up their own party and send a reply. They cannot read the full guest list.

The form stays closed until a signed-in admin opens it on `admin.html`. Guests cannot look up a party or send a reply while it is closed.

1. In the Supabase table editor, switch to the `wedding` schema.
2. Insert one row in `wedding.parties` for each invitation. The label is optional.
3. Insert every invited person in `wedding.guests`, using that party's `id` as `party_id`. `sort_order` controls the checkbox order.
4. If a plus-one is not named yet, use `Guest` or `Guest of Jane Doe`. The RSVP form will ask for that person's name.
5. Read replies in `wedding.rsvps`. A second reply from the same party adds another row rather than replacing the first.
6. After signing in on `admin.html`, use the Parties tab to see each invitation and the people grouped on it. That view is read-only.

`js/config.js` already has the project URL and the publishable key. Do not put a secret or `service_role` key in the site.

The older `supabase/rsvp.sql` file is unused. The live schema is `wedding`.

## GitHub Pages

Pushes to `main` deploy the site with GitHub Actions.

1. In the repository on GitHub: Settings → Pages → Build and deployment → Source: GitHub Actions.
2. Push to `main`, or run the **Deploy GitHub Pages** workflow from the Actions tab.

The address is https://ltw10.github.io/taylorandluke2027/

Paths in the HTML are relative, so the same files work on that address and on a custom domain later.

## Custom domain, later

When you have one:

1. Add a file named `CNAME` in the project root containing only the domain, for example `lukeandtaylor.com`.
2. In Pages settings, set that domain as the custom domain.
3. At your registrar, follow the DNS records GitHub shows on that settings page. Use a `CNAME` for a subdomain such as `www`, or the `A` records GitHub lists for an apex domain.
4. Update the `og:url` and `og:image` tags in `index.html` to the new domain.

## Photographs

`photos/` holds the copies the site actually serves. The original files in `engagement_pictures/` stay on your computer and are listed in `.gitignore`, because they are about 240MB and too large to publish.
