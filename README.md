# Workout Tracker

A private, mobile-first workout log designed to run as an installable PWA on an iPhone.

## Data and offline behavior

All templates, workout sessions, and set entries are saved immediately in browser local storage on the device. The service worker caches the app shell so it opens without a connection after its first successful visit. Local data is device-specific; clearing Safari website data or using another device does not transfer it.

## Development

```sh
npm install
npm run dev
```

## GitHub Pages deployment

The included workflow deploys `main` to GitHub Pages. In the repository’s **Settings → Pages**, set the source to **GitHub Actions** once. After deployment, open the Pages URL in iPhone Safari and use **Share → Add to Home Screen**.
