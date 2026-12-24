# Setting up the wall

The site is a static Vite page plus a few serverless functions in `api/`. Data lives in Supabase. Visitors' browsers only ever talk to the site itself: the server functions talk to the database, and photos come through `/api/media`.

## 1. Supabase (data and photos)

1. Create a project on [supabase.com](https://supabase.com). Pick a region close to the guests.
2. Open **SQL editor**, paste all of [`supabase/schema.sql`](../supabase/schema.sql) and run it once. It creates the `guests` and `album` tables and a private `photos` bucket. Running it again on an older database is safe and adds what is missing.
3. From the project's API settings, copy the project URL and the `service_role` key.

The `service_role` key opens everything. It belongs only in the Vercel settings, never in the repository or in a message.

Free Supabase projects pause after about a week without use. `vercel.json` calls `/api/ping` once a day to keep the project awake.

## 2. Vercel (the site)

1. Sign in with the GitHub account that owns this repository and import it. Vercel recognises Vite by itself.
2. Before the first deploy, add these environment variables:

   | Name | Value |
   | --- | --- |
   | `SUPABASE_URL` | the project URL |
   | `SUPABASE_SERVICE_ROLE_KEY` | the `service_role` key |
   | `ADMIN_KEY` | a long password you make up, at least 12 characters |
   | `MAX_GUESTS` | optional, 80 if left out |

3. Deploy. If you change a variable later, redeploy so that it takes effect.

On the Hobby plan with a private repository, Vercel only deploys commits authored by the account's owner. Merging pull requests with **Squash and merge** gives the commit the right author.

## 3. Before sharing the link

1. Set the name, date and city of the meetup in `src/copy/fa.js` (`wall.title` and `wall.when`); they stand above the wall.
2. Open the site and hang up your own print. The same browser remembers that it is yours. Under «عکس من» there is a personal link, the only way to edit or remove the print from another device. The picture made for sharing carries the wall's address only, never that link.
3. Open `/host.html` and enter `ADMIN_KEY`. There you can add photos and captions to the album, choose the photo behind the WeFrame sign, and take any print down.
4. Send the link to the group. Everyone can look around straight away; nobody has to add anything first.

Until photos are added, the album says that it is still empty.

## What is stored

First and last name, photo (or a big first letter instead), one to three words, one to three weekend things, one sentence to open a conversation with, and whatever else a guest chooses to fill in later under «عکس من». "First time here?" is one of those: it is shown on `/host.html` only and never sent to the wall. Photos are re-drawn in the browser before upload, so location and camera data stay on the guest's phone. Everything a guest enters is visible to anyone who has the link; the pages ask search engines not to index them. For a song, the server reads its title and cover once from Spotify's public oEmbed address and keeps a copy of the cover.

To erase everything after the meetup, delete the Supabase project.

## Working on it locally

```sh
npm install
npm run dev     # without Supabase keys, data is kept in the .data folder; the host key is local-host-key
npm test
npm run build
```

`VITE_DEMO=1 npm run dev` shows made-up guests; add `?n=1`, `?n=15` or `?n=40` to the address. The demo pictures are not in the repository because their licence and the people in them don't allow it. Put your own in `public/demo/` under the names used in `src/lib/demo.js`.

## Where things are

| Folder | What is in it |
| --- | --- |
| `src/wall` | the plaster, strings, pegs and prints, and how prints are laid out for any number of guests |
| `src/profile`, `src/player` | the sheets behind a print, the 3D radio and cassettes |
| `src/album`, `src/about`, `src/people` | the album, the WeFrame letter, the guest list (an old phone book; `chance.js` is the optional "take a fal" button) |
| `src/join` | adding yourself: `join.js` runs the five questions, `hand.js` holds the print while they are answered, `done.js` and `share.js` are what comes after, `mine.js` is «عکس من» with everything optional |
| `src/copy` | every text on the site: `fa.js`, `join.js` for adding yourself, `openers.js` for the ready words and opening sentences |
| `shared`, `server`, `api` | field limits, validation, storage and the endpoints |
| `tools/assets` | Python scripts that made the textures and 3D models (numpy, scipy, Pillow, Blender's `bpy`) |
