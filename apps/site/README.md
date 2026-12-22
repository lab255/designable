# Tarnwell: the marketing sample site

A complete site for a fictional cold-storage company, built from the published entry points of `@able.online/design`. Every page works in both design languages.

```sh
. ../../env.sh
(cd ../../packages/design && node scripts/build.mjs)   # the site consumes dist
bun run dev          # http://localhost:3100
bun run build && bun run start
bun run e2e          # needs a build; serves it on 3190; ABLE_CHROMIUM picks the browser
node tools/shoot.mjs --out ../../.cache/shots --size 1280x900,390x844 / /pricing   # needs a running server
```

- **Appearance**: `?language=technical|friendly&scheme=light|dark|auto`. It is applied before first paint and remembered.
- **A failed request**: use an address ending in `@down.example` in a form.
- **Forms** send nothing anywhere. The server actions only validate.
- `app/site.css` holds page furniture and product art, from tokens only. `html:not([data-js])` rules keep the site complete without JavaScript.

Both looks use cool grey in light and dark. Friendly adds grain to the page. The technical
look keeps the hero grid and reserves dots for pricing and the closing calls
to action. Both share one brand accent. The active kit supplies the two
`theme-color` tags. The browser selects one using `prefers-color-scheme`,
independently of the site's saved light or dark setting.
