# Cyntron-X pairing site

Static frontend for linking a WhatsApp number to Cyntron-X. Plain HTML, CSS and JS, with no build step.

## Run locally

```bash
npx serve pairing-site
```

## Deploy on Railway

1. Create a new Railway service from this repository.
2. Set **Root Directory** to `pairing-site`.
3. Railway will use `npm start` and the included dependency-free Node server.
4. Add the variable `PAIRING_API_URL` with the public HTTPS URL of the `pairing-server` service, without a trailing slash.
5. Generate a public domain for the site service.

## Deploy on Vercel

1. Import the repo in Vercel.
2. Set **Root Directory** to `pairing-site`.
3. Framework preset: **Other**. Leave the build command and output directory empty.

## Pairing server address

The Railway server injects the pairing server address from `PAIRING_API_URL` at runtime. For local or Vercel hosting, change the `API_BASE_URL` line at the top of `script.js`:

```js
var API_BASE_URL = 'http://localhost:8090';
```

It must be `https` once the site is deployed publicly, and the pairing server's `ALLOWED_ORIGINS` must include the site's URL.

Design previews (no server needed): add `?preview=code`, `?preview=qr` or `?preview=linked` to the URL.
