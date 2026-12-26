# Banorer Jhuli

The shop website and the private dashboard (`/monitor`) of Banorer Jhuli.

**First time here?** Open [DEPLOY-GUIDE.md](DEPLOY-GUIDE.md). It takes you from these files to a live website.

## Run it on your computer

You need [Node.js](https://nodejs.org) 22 or newer.

```bash
npm install
npm run dev
```

Open http://localhost:3000. Without a database the shop shows demo items, so you can look around at once.
To use your real database, copy `.env.example`, name the copy `.env`, and fill it in.

| Command | What it does |
| --- | --- |
| `npm run dev` | Runs the shop on your computer and rebuilds when you change a file |
| `npm run build` | Makes the small browser files in `public/assets` (Vercel does this by itself) |
| `npm test` | Checks the important rules: login, order text, phone numbers, safe pages |
| `npm run restore -- file.json.gz photos` | Puts a backup into a new, empty Supabase project |

## Where things are

| Folder | What is inside |
| --- | --- |
| `server/` | Answers every request: pages, login, dashboard actions, visitor counting |
| `server/pages/` | The pages customers see |
| `server/i18n.js` | Every English and Bangla word on the website |
| `server/config.js` | Default delivery charges and links, used until you change them in `/monitor` |
| `web/` | Design and movement of the website. `hero.js` is the walking monkey, `site.css` the look |
| `dashboard/` | Everything behind `/monitor` |
| `supabase/schema.sql` | The database. Safe to run again after an update |
| `tools/` | Build, local server, restore, and the Google Drive backup script |
| `public/` | Demo photos, icons and the share picture |
| `api/`, `vercel.json` | How Vercel starts the shop |
| `netlify/`, `netlify.toml` | The same for Netlify, if you move there |

## How your data is protected

- The browser never talks to the database. Only the server does, with a secret key that is stored in Vercel.
- The database refuses the public key for every table and every function.
- The password is saved only as a scrypt hash. Five wrong tries lock the door for 15 minutes.
- "Remember this device" is a random key that works for 30 days on that device. You can end it from any other device.
- Every action checks who is asking. A helper never receives costs, profit or visitor details, not even hidden in the page.
- Uploaded photos are checked by their content. GPS details from the phone are removed before upload.
- IP addresses are deleted after 90 days. You can change the number in Settings.

If you ever paste a secret key in the wrong place, make a new one in Supabase, put it in Vercel, redeploy, and delete the old one.

## Bring back a backup

1. Make a new Supabase project and run `supabase/schema.sql` in its SQL Editor.
2. Write the new `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in `.env`.
3. Download the newest file from the Google Drive folder "Banorer Jhuli backup", and the folder `photos`.
4. Run `npm run restore -- banorer-jhuli-2027-01-31.json.gz photos`
5. Put the new URL and key in Vercel, redeploy, and create the owner account again at `/monitor`.

## Thanks

Brand logos: [Font Awesome Free](https://fontawesome.com/license/free) (CC BY 4.0). Other icons: [Lucide](https://lucide.dev/license) (ISC). Letters: [Anek Bangla](https://fonts.google.com/specimen/Anek+Bangla) (OFL).
