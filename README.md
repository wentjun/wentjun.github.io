# Wen Tjun's portfolio

A personal portfolio built with Next.js, React, and TypeScript. Statically exported and hosted on Netlify at [wentjun.com](https://wentjun.com).

## Requirements

- Node.js 22
- pnpm 10.34.5

If you use nvm, run `nvm install` and `nvm use` to select the project's Node version.

## Development

```sh
corepack enable
pnpm install --frozen-lockfile
pnpm dev
```

Open <http://localhost:3000> for the homepage and <http://localhost:3000/whereabouts> for the travel map.
In development, <http://localhost:3000/?debug=true> adds local controls for Singapore time,
lighting, cat behavior and wind.
Open <http://localhost:3000/whereabouts?debug=true> to inspect trip IDs, grouped
stops and dates. Choose a journey or select a stop to move the map. Preview a
different month to check planned visits. Map shows camera bounds, pins and the
current caption. Light and Curl let you try the Singapore clock, breeze and cat
gestures. Collapse the controls to see the full layout. Reset returns to the
current location and live clock. Neither panel writes to the travel record and
both are omitted from the static export.

## Quality checks

Install the browsers once before running end-to-end tests:

```sh
pnpm exec playwright install chromium firefox webkit
```

```sh
pnpm check     # Biome and TypeScript
pnpm test:e2e  # Chromium, Firefox, and WebKit
```

Playwright builds and serves the export on port 4173. Set `PLAYWRIGHT_BASE_URL` to use an existing server instead.
To use installed Chrome in place of bundled Chromium, run
`PLAYWRIGHT_CHROMIUM_CHANNEL=chrome pnpm test:e2e --project=chromium`.
The same environment variable works with `pnpm test:a11y`.

For a focused run, append spec names to the test command.

```sh
pnpm test:e2e tests/portfolio.spec.ts tests/home-interactions.spec.ts tests/cat.spec.ts tests/contact.spec.ts tests/singapore-light.spec.ts
pnpm test:e2e tests/atlas-light.spec.ts tests/whereabouts.spec.ts tests/map-clusters.spec.ts tests/travelling-cat.spec.ts tests/travel-*.spec.ts
```

With `pnpm dev` running, check the development controls and run the accessibility scan.

```sh
TEST_ROOM_DEBUG=1 PLAYWRIGHT_BASE_URL=http://localhost:3000 pnpm test:e2e tests/room-debug.spec.ts tests/whereabouts-debug.spec.ts
pnpm test:a11y
```

For a production scan, run `pnpm build`, start `node scripts/serve-test-export.cjs` and use
`PLAYWRIGHT_BASE_URL=http://127.0.0.1:4173 pnpm test:a11y` in another terminal.
The scanner runs axe at four viewport sizes in daylight and at night. Expect eight homepage
results and 24 results for Whereabouts covering the current location, Venice in Italy
and Paris on the 2017 journey. It writes violations,
incomplete checks and page errors to `test-results/a11y/axe-audit.json` by default.
Review incomplete results manually. Axe cannot reliably measure text against the rendered wall.
At 320 × 480, check the heading at 19:03 and the bio at 06:20, 19:10 and 19:20 Singapore time.
Keep the page open across 06:42 and 19:02 to check the automatic change in text color.
The wall should ease through the switch even if the cat is tapped partway through.

For Whereabouts, sample the selected ink, dates, caption and return button against
the rendered background at 06:42, 06:45, 12:30, 19:02, 19:03, 19:10 and 23:00 Singapore
time. Check both orientations with text enlarged to 150% and 200%. On an iPhone,
try swiping over land and water, finding a city with Find on Page and following
a linked date with VoiceOver. Browser emulation covers only part of that workflow.

## Production build

```sh
pnpm build
```

Next.js writes the static site to `out/`. Netlify runs the quality checks and build, then publishes that directory using the settings in `netlify.toml`.

The root `index.html` redirects the legacy GitHub Pages site to `wentjun.com`; Netlify serves the generated `out/index.html`.

## Analytics

Netlify sets the public Umami values in `netlify.toml`. Only a production build with tracking
enabled and both tracker settings present includes the script. It limits collection to
`wentjun.com`, respects Do Not Track and excludes query strings and fragments.

The homepage marks Writing, GitHub and LinkedIn with `profile_click` and a lowercase
destination. Write to me uses `contact_click` with destination `email`. The cat has no
tracking event.

To exercise the production branch locally, run just the analytics tests with the public
values below. The tests intercept the tracker request and simulate both success and failure.
Start with `PLAYWRIGHT_BASE_URL` unset so Playwright builds the matching export.

```sh
CONTEXT=production UMAMI_ENABLED=true \
UMAMI_WEBSITE_ID=bdc89fe3-adf2-48b8-a600-a90af114a350 \
UMAMI_SCRIPT_URL=https://cloud.umami.is/script.js \
ANALYTICS_EXPECT_ENABLED=true pnpm test:e2e tests/analytics.spec.ts
pnpm build
```

The final build restores the usual local export. To disable tracking in production, set
`UMAMI_ENABLED` to `"false"` in `netlify.toml` and rebuild.

## Editing the homepage

| Content                                                   | Source                                                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Name, intro, experience, closing sentence and search copy | [Home](src/components/home/home.tsx) and [identity](src/components/home/identity.ts)                                                        |
| Profiles and native email link                            | [Home footer](src/components/home/home.tsx) and [contact](src/components/home/contact.tsx)                                                  |
| Layout, link states and forced colors                     | [Room styles](src/components/home/home.module.css)                                                                                          |
| Singapore schedule, still selection and history           | [Lighting](src/components/home/lighting.ts) and [room](src/components/home/room.ts)                                                         |
| Wall, shadows and motion                                  | [Projection](src/components/home/projection.ts), [canopy](src/components/home/canopy.ts) and [worker](src/components/home/breeze.worker.ts) |
| Cat illustration and behavior                             | [Artwork](src/components/home/cat.tsx), [motion](src/components/home/cat-motion.ts) and [gestures](src/components/home/cat-contact.ts)      |
| Search, social preview and identity data                  | [Page](src/app/page.tsx), [layout](src/app/layout.tsx) and [preview artwork](public/social-preview.svg)                                     |
| App icons, crawl policy and sitemap                       | [Manifest](src/app/manifest.ts), [robots](src/app/robots.ts), [sitemap](src/app/sitemap.ts) and `public/`                                   |

After editing the share card or its wall textures, run `node scripts/generate-social-preview.mjs`
on macOS with Helvetica Neue installed. Check `public/social-preview.png` and update the
image URL version in `src/app/page.tsx` and `tests/seo.spec.ts` when the artwork changes.

### Room assets in `public/room/`

| Asset                    | Purpose                                                                                                                                                |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `day.webp`, `night.webp` | Wall textures for the live room and still generator.                                                                                                   |
| `canopy.webp`            | Foliage shadows layered over `day.webp` in [the social preview](public/social-preview.svg).                                                            |
| `night-canopy.webp`      | Static foliage shadows from early nighttime previews, kept for reference. The live room draws shadows with [canopy.ts](src/components/home/canopy.ts). |
| `stills/`                | Time-matched backgrounds shown while the worker loads or when it’s unavailable.                                                                        |

After changing the lighting schedule, projection or wall textures, run
`node scripts/generate-room-stills.mjs` on Node 22.15 or newer and review the stills.
Ordinary builds reuse the checked-in files.

See [DESIGN.md](DESIGN.md) for the responsive layout, interaction details and map conventions.

## Whereabouts

Whereabouts shares the homepage’s Singapore light cycle. The cat’s lighting choice follows
internal links in both directions and expires with the same Singapore period.
The [atlas lighting](src/components/whereabouts/atlas-light.ts) uses the room’s existing stills and worker.

The journal and the map share one native scroll area. Swipe vertically over either to move between journeys.
Select a country heading to recall a stop or a city to see its location.
Linked dates jump between visits to the same place. Up and Down move between
journeys, Left and Right step through stops, Home returns to the current location
and End reaches the final stop. These keys work on arrival. Page Down and Space
advance through the visible journal before a control has focus. Page Up and
Shift+Space move back. Space on a focused button activates it.

Curl and the current city share one return button. On portrait phones it sits
opposite the home link. On wider screens it stays below the journal.

The exported HTML includes all visits and their dates. Full dates and notes appear
inline immediately with JavaScript disabled. When scripting is enabled the journal
reserves space for the controls and restores the inline details if scripts have
not loaded after three seconds. Once JavaScript loads,
cities become buttons and the journal announces the selection. The map adds an
exact date when the journal shows a range and repeats the city if it scrolls away.
For trips across multiple countries it shows the selected country and month
beside the pin, even when the whole trip took place in one month.

Edit only [content/travel.json](content/travel.json) for a travel update.
The [editing guide](content/README.md) covers explicit trips, residence and dates.

### Offline geography

Only Whereabouts loads the map assets. The SVG covers first paint and remains
available without JavaScript or if the detailed map fails to load. The canvas
decodes visible polygons as the journal moves. Both layers use the same camera.

The fallback map and country vocabulary use the [Natural Earth 50m country dataset](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_50m_admin_0_countries.geojson),
which is [public domain](https://www.naturalearthdata.com/about/terms-of-use/).
It requires no API key or remote tiles.

Only when updating the map dataset or generator, regenerate the map, country atlas,
and editor schema with:

```sh
python3 scripts/generate-travel-map.py /path/to/ne_50m_admin_0_countries.geojson
```

The detailed map uses public domain Natural Earth 1:10m GeoJSON. Verify the SHA-256
of each local input against the versions used for this export.

- [Countries](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_admin_0_countries.geojson) `239eec57ac17f100a11e2536cffc56752c318b50ae765b0918ff7aab4ce8f255`
- [Lakes](https://github.com/nvkelso/natural-earth-vector/blob/master/geojson/ne_10m_lakes.geojson) `2d036f53dedec578001c5c30c2959ee7d4eebc1306900fa4367c49929ec8f2d9`

Only regenerate `public/whereabouts/geometry.json` when changing these layers
or their encoding. Travel edits use the checked-in asset directly.

```sh
python3 scripts/generate-journey-map.py /path/to/ne_10m_admin_0_countries.geojson /path/to/ne_10m_lakes.geojson
```

After regenerating either layer, run `pnpm test:e2e tests/travel-geometry.spec.ts tests/travel-camera-browser.spec.ts`
and check the SVG fallback with `/whereabouts/geometry.json` blocked.
