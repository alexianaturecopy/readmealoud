# Read It To Me: a shareable web app for travel

One link that works on any phone (iPhone of any age, any Android) with nothing to install:
- **Take a photo** of a sign, menu or label, or **choose a screenshot** → the text is read from the picture on the phone itself → translated → read aloud.
- **Paste text** from any app, or on Android tap **Share → Read It To Me** → translated → read aloud.
- It opens in each person's **own language** automatically (the phone's language), and they can change it.
- **Share with friends** button and a **QR code**, so others can scan it from your phone.

Everything is free: Google's free translator (MyMemory as a backup), the free Tesseract library for reading photos, and the phone's own voices.

---

## Put it online for free (GitHub Pages, about 10 minutes, once)
A web app needs a home on the internet. GitHub Pages hosts it free, forever.

1. **Create a free account** at github.com (Sign up).
2. **Create a repository:** click **+** (top right) → **New repository**.
   - Name: `read-it-to-me`
   - Choose **Public** (GitHub Pages is free for public repositories)
   - Click **Create repository**
3. **Upload the files:** on the new page, click **uploading an existing file**. Drag in **all 7 files** from the `travel-webapp` folder:
   `index.html, app.js, manifest.webmanifest, sw.js, icon-192.png, icon-512.png, README.md`
   Then click **Commit changes**.
4. **Turn on the website:** go to **Settings** → **Pages** (left menu) → under *Branch* choose **main** and **/ (root)** → **Save**.
5. Wait 1–2 minutes and refresh that page. It shows your link:
   **`https://YOUR-USERNAME.github.io/read-it-to-me/`**

That's the link to share. Open it once yourself and tap **Share with friends** → **Show QR code**.

*Alternatives that also work:* Cloudflare Pages or Netlify (both free). Upload the same folder.

## How friends use it
1. Open the link in Safari (iPhone) or Chrome (Android).
2. **Add it to the home screen** so it opens like an app:
   - iPhone: Share button → **Add to Home Screen**.
   - Android: ⋮ → **Add to Home screen** / **Install app**.
3. Use it:
   - Photo: **Take a photo** → wait for the bar → tap **🔊 Read aloud**.
   - From any app: copy the text → open the app → **Paste** → **🔊**.
   - Android only: select text in any app → **Share** → **Read It To Me** → **🔊**.

## Good to know
- **Photos are read on the phone**, not uploaded. The first photo in a new language downloads that language's reading data (about 2–10 MB), so do it on Wi-Fi before the trip. After that it's faster.
- If a photo comes back blank or garbled, pick the photo's language under **"Text in the photo is in"**. Japanese and Thai signs need that set.
- **Translation needs internet.** The app itself still opens offline.
- **Voices:** if a language sounds wrong, the phone lacks that voice.
  - iPhone: Settings → Accessibility → Spoken Content → Voices.
  - Android: Settings → search "Text-to-speech" → install the language.
- To update the app later, upload the changed files to the same repository again. Phones pick up the new version the next time they open it online.
