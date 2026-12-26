# From these files to a live website

You need four free accounts: GitHub, Supabase, Vercel and your Google account. Make all of them with **banorerjhuli@gmail.com**.

Tip: open a new Chrome profile and log in only with the business Gmail. Then your personal GitHub can not mix in.

**Keep a private note open while you work.** You will save three things in it: the Supabase URL, the Supabase secret key, and your setup code.

---

## 1. See it on your laptop (you can skip this)

Install Node.js 22 or newer from https://nodejs.org. Open a terminal in this folder:

```bash
npm install
npm run dev
```

Open http://localhost:3000. You see the shop with demo items. Stop it with `Ctrl + C`.

---

## 2. Put the code on GitHub

1. Log in to https://github.com with the business account. If GitHub asks you to confirm the email, do it now.
2. Open https://github.com/new
   - Repository name: `banorer-jhuli`
   - Choose **Private**
   - Do not tick anything else
   - Press **Create repository**
3. Press the link **uploading an existing file**. Drag the folder `public` into the page. Wait until all files are listed, then press **Commit changes**.
4. Press **Add file > Upload files**. Now drag **everything else** from this folder into the page and press **Commit changes**.
   - GitHub takes 100 files at a time. That is why you do it in two rounds.
   - Do not upload `node_modules` or `.env`, if you have them.
5. Check: the repository page should show `api`, `dashboard`, `netlify`, `public`, `server`, `supabase`, `tests`, `tools`, `web`, `package.json` and `vercel.json`. They must be on the first level, not inside another folder.
6. Add your personal account: **Settings > Collaborators > Add people**. Then accept the invitation with your personal account.

> **One rule for later.** On Vercel's free plan, a private repository goes live only when the **business account** made the commit. If your personal account commits, Vercel blocks that deploy. Your personal account can still read everything and make pull requests.

<details>
<summary>If you like to use git instead of dragging files</summary>

Change `BUSINESS-USERNAME` to the GitHub name of the business account. The two `config` lines make sure the commits belong to the business account, only in this folder.

```bash
git init -b main
git config user.name "Banorer Jhuli"
git config user.email "banorerjhuli@gmail.com"
git add .
git commit -m "First version"
git remote add origin https://BUSINESS-USERNAME@github.com/BUSINESS-USERNAME/banorer-jhuli.git
git push -u origin main
```

A window asks you to log in. Use the business account.
</details>

---

## 3. Make the database (Supabase)

1. Open https://supabase.com and press **Start your project**. Sign up with the business account.
2. Press **New project**.
   - Name: `banorer-jhuli`
   - Database password: press **Generate a password** and save it in your note
   - Region: **Southeast Asia (Singapore)**, the nearest one to Bangladesh with fast links
   - Leave **Enable Data API** on
   - Leave **Automatically expose new tables** off. The next step opens only what the shop needs
   - Press **Create new project** and wait until it is ready
3. Open **SQL Editor** on the left and press **New query**.
4. Open the file `supabase/schema.sql` from this folder with Notepad. Press `Ctrl + A`, then `Ctrl + C`. Paste it into the SQL Editor and press **Run**.
   - If Supabase shows a warning window, confirm and run it. The file switches on security for every table by itself.
   - At the end you should read: **Banorer Jhuli database is ready**
5. Save two things in your note:
   - **Project URL**: under **Integrations > Data API**. It looks like `https://abcdefgh.supabase.co`
   - **Secret key**: under **Project Settings > API Keys > Secret keys**. It starts with `sb_secret_`

> The secret key opens your whole database. Paste it only in Vercel. Never in GitHub, never in a chat.

---

## 4. Put it online (Vercel)

1. Open https://vercel.com/signup, choose **Hobby**, and continue with the business **GitHub** account.
2. Press **Add New > Project**. Allow Vercel to see the repository `banorer-jhuli`, then press **Import**.
3. Project name: `banorerjhuli`. This becomes your address, `banorerjhuli.vercel.app`, if nobody else has it.
4. Do not change the build settings. They come from the code.
5. Open **Environment Variables** and add these three:

   | Key | Value |
   | --- | --- |
   | `SUPABASE_URL` | the Project URL from your note |
   | `SUPABASE_SECRET_KEY` | the secret key from your note |
   | `SETUP_CODE` | make up at least 16 letters and numbers, and save them in your note |

6. Press **Deploy** and wait for the congratulations page.

---

## 5. Create your owner account

1. Open `https://banorerjhuli.vercel.app/monitor`
2. Type the setup code, your name and a new password with at least 10 characters. Three random words and a number are easy to remember.
3. Leave the demo boxes ticked, and leave **Remember this device for one month** ticked on your own phone or laptop.
4. Press **Open my shop**.

On your phone, open the same address in Chrome and choose **Add to Home screen**. The dashboard then opens like an app.

---

## 6. Fill in the settings that matter first

1. **Settings > Contact**: your Facebook page address, Instagram name, WhatsApp and phone.
   The yellow order box needs the page address to open your inbox. Open your page on a computer and copy the address from the top of the browser. A link with `share` in it does not work: open it first, then copy the new address.
2. Press the test link there. The chat of your own page should open.
3. **Settings > Delivery and costs**: 80 and 150 are set already. Below them, write what the courier takes from you and what packaging costs. This makes your profit right.
4. **Website > Rules and questions**: write your return and exchange rules.

---

## 7. Turn on the nightly copy to Google Drive

1. **Settings > Backup and demo > Make my backup script**, then **Copy the script**.
2. Open https://script.google.com/home/projects/create with the business Gmail.
3. Delete what is in the box, paste the script and press the save icon.
4. Choose **start** in the list next to **Debug**, then press **Run**.
5. Google asks for permission. Choose your account. Google warns that the app is not verified, because you made it yourself: press **Advanced**, then **Go to project**, then **Allow**.
6. Look in Google Drive for the folder **Banorer Jhuli backup**.

The free database plan pauses a project that nobody used for a week. This nightly copy is also a daily visit to your database.

---

## 8. Put in your own items

1. **Website > Add item**. Add photos, name, price, buying price, colours, sizes and how many you have.
2. Press **Preview** to see it like a customer, then **Save and show in shop**.
3. When your items are in: **Settings > Backup and demo > Remove everything demo**.

You can also open a demo item, change it and save it. It then becomes your own item.

---

## 9. Test it like a customer

Use a phone that never logged in to `/monitor`. Your own devices are not counted as visitors.

- Open the website and watch the monkey.
- Open an item, choose a colour, and tap the yellow box. Messenger should open with the order text.
- Paste that text in **Orders > New order**. Name, phone, address and items fill in by themselves.
- Look at **Visitors**. You should see the phone, its city and its IP address.

---

## 10. Before you send ads or customers

Vercel's free plan is only for personal use that earns no money. A shop that sells things needs one of these:

- **Vercel Pro**: 20 dollars a month. Nothing else changes.
- **Netlify Free**: allows business websites. It has a monthly limit, and the website pauses if you use it up.

To move to Netlify: open https://app.netlify.com, sign up with the business GitHub, press **Add new project > Import an existing project**, choose `banorer-jhuli`, add the same three variables, and press **Deploy**. It uses the same database, so all your items and orders are there. In **Settings > Backup and demo**, make a new backup script, because the address is new.

---

## Later: your own .com

Buy the domain anywhere. In Vercel open your project, then **Settings > Domains**, press **Add** and follow the two lines it shows you. The code does not change. After that, make a new backup script, because the address is new.

## Later: changing the code

Change the files, and commit them **with the business account**. Vercel puts the new version online by itself. If `supabase/schema.sql` changed, run the whole file again in the SQL Editor. Your data stays.

---

## If something does not work

| What you see | What to do |
| --- | --- |
| `/monitor` says **Connect the database** | A variable is missing or has a typing mistake. Vercel > Settings > Environment Variables. After a change: **Deployments**, the three dots on the newest one, **Redeploy** |
| `/monitor` says **One step left** | Run `supabase/schema.sql` in the SQL Editor (part 3, step 4) |
| **Supabase refused the secret key** | Copy the whole key again. It starts with `sb_secret_` |
| Vercel says **Deployment Blocked**, commit author | The commit was not made by the business account. Open https://vercel.com/account/settings/authentication, connect the business GitHub, and make one more commit with it |
| The website says **The shop could not open just now** | Open Supabase. If the project is paused, press **Restore project** |
| The yellow box opens your page, not the chat | Settings > Contact: write the page address again and press the test link |
| You forgot the password | `/monitor` > **Forgot password**. You need the setup code from your note. If it is lost, write a new `SETUP_CODE` in Vercel, redeploy, and use the new one |
| **Too many wrong tries** | Wait 15 minutes |

---

## Extra 1: an email when a new device logs in

1. Turn on 2-Step Verification in the business Google account: https://myaccount.google.com/security
2. Open https://myaccount.google.com/apppasswords, type `Banorer Jhuli` and press **Create**. Google shows 16 letters.
3. In Vercel add two variables: `GMAIL_USER` = `banorerjhuli@gmail.com`, and `GMAIL_APP_PASSWORD` = the 16 letters. Redeploy.
4. In `/monitor` open **Settings > Security** and press **Send a test email**.

## Extra 2: phone codes

**Settings > Security > Turn on phone codes**. Scan the picture with Google Authenticator. From then on a new device needs your password and a 6-digit code. Do this before you share the website.

## Extra 3: a helper

**Settings > Security > Add a helper**. A helper sees orders, customers and stock. They never see costs, profit or visitors.

## Extra 4: which ad brings orders

**Ads > Make an ad link**. Use that link as the website address in Meta Ads Manager. Then **Visitors** shows who came from that ad, and **Ads** shows what each order really cost you.
