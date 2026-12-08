# Dusk

A calm, glassy client for your YouTube subscriptions. It's a web app you add to your iPhone home screen. You don't need an Apple developer account or any build step.

- **Subs:** An inbox of new uploads from every channel you follow, grouped by day. "Mark all seen" clears what's new.
- **Discover:** Picks from your own channels (long watches, quick ones, unwatched) plus Trending.
- **Later:** Your own queue. Snooze, mark done, or play everything in order.
- **Watch:** YouTube's official player, with chapters (taken from the description), comments, likes and subscribe.
- **You:** Playlists, liked videos, and the history of what you've watched in this app.

There are no feed ads. Ads inside videos still play, so creators get paid.

## What YouTube doesn't allow

- **Playback quality** is chosen by YouTube's player. Apps can't force 1080p or 1440p. Full screen on fast Wi-Fi gives the sharpest picture, and you can pick a quality from the gear icon in the player.
- **Community posts and your full watch history** aren't available to outside apps. Channel pages link to Posts on YouTube instead.
- **Background play and downloads** aren't allowed through the official player.

## Setup

This copy is already set up: it lives at https://natemal1231.github.io/dusk/ and has its Google client ID built in (Google Cloud project `dusk-517105`). The steps below are only needed to set up a fresh copy.

You need three things, all free: a Google account, somewhere to host these files (GitHub Pages), and about 10 minutes.

### 1. Host the app

1. Create a GitHub repository, for example `dusk`, and upload everything in this folder (keep the folder structure).
2. In the repository, open **Settings > Pages**. Set the source to **Deploy from a branch**, branch `main`, folder `/ (root)`.
3. After a minute, the app is at `https://YOUR-USERNAME.github.io/dusk/`.

Free GitHub accounts can only publish Pages from **public** repositories. That's fine here: the code contains no keys or personal data. Your client ID is entered in the app and stays on your phone.

### 2. Create a Google OAuth client ID

1. Go to [console.cloud.google.com](https://console.cloud.google.com) and create a project (any name, for example "Dusk").
2. Search for **YouTube Data API v3** and click **Enable**.
3. Open **Google Auth Platform** (it may be labeled **OAuth consent screen**):
   - App name: Dusk. User type: **External**.
   - Under **Audience**, leave it in **Testing** and add your own Gmail address as a **test user**.
   - Under **Data access**, add the scope `.../auth/youtube.force-ssl`.
4. Open **Clients** (or **Credentials > Create credentials > OAuth client ID**):
   - Application type: **Web application**.
   - Authorized JavaScript origins: `https://YOUR-USERNAME.github.io`
   - Authorized redirect URIs: `https://YOUR-USERNAME.github.io/dusk/`
   - Copy the **Client ID** (it ends in `.apps.googleusercontent.com`). There's no client secret to copy, because this app doesn't use one.

The app's Settings screen shows the exact origin and redirect address to paste, so you can match them character for character.

Because the app stays in Testing mode with you as the only user, Google doesn't need to review it. When you sign in, Google will warn that the app isn't verified. That's expected for a personal app; choose **Continue**.

### 3. Put it on your iPhone

1. Open your GitHub Pages address in **Safari**.
2. Paste your client ID in the welcome screen and sign in with Google.
3. Tap **Share > Add to Home Screen**. It now opens full screen like a normal app.

Google sign-ins in web apps last about an hour. Dusk renews it quietly in the background, so you may see a brief flash when you open it after a while.

## Quota

The YouTube API gives each project 10,000 units a day for free.

- **Refreshing Subs:** About 1 unit per channel you follow. Results are cached for 20 minutes.
- **A new search:** 100 units. Repeat searches are cached for a day.
- **Opening a video:** A few units, including comments.

Normal personal use stays well under the limit. If you ever hit it, it resets at midnight Pacific time.

## Demo mode

Turn on **Try the demo** in Settings to see the whole app with sample videos before you connect Google. Videos don't play in demo mode.

## Files

- `index.html`: the app shell.
- `css/app.css`: the Dusk Glass design (tokens, glass recipe, components).
- `js/app.js`: routing, player overlay and actions.
- `js/views.js`: every screen.
- `js/api.js`: YouTube Data API calls and caching.
- `js/auth.js`: Google sign-in.
- `js/player.js`: the official YouTube player.
- `js/store.js`: on-device storage.
- `js/demo.js`: demo data.
- `sw.js` and `manifest.webmanifest`: home-screen app and offline shell.
