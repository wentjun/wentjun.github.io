---
name: "Wen Tjun — Singapore Light"
description: "A room and travel atlas that follow Singapore light, with a black cat on the homepage."
colors:
  daylight: "#cedbd8"
  day-ink: "#100f0e"
  day-contact: "#88220f"
  nightfall: "#121e2e"
  night-ink: "#f1f2f0"
  night-contact: "#ffbc8b"
  atlas-dawn: "#abbfca"
  atlas-dusk: "#344761"
  cat: "#0a090a"
  amber: "#ffc23c"
  pale-mineral: "#e5eae9"
  deep-slate: "#243337"
  burnt-rust: "#a74425"
  warm-ivory: "#fff4e6"
  mist-rule: "#abb7b6"
  sage-rule: "#a6b3b0"
  marker-outline: "#71867f"
typography:
  display:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "min(21cqi, max(12.1vw, 4.6rem + 4.5vw), var(--height-limit, 12rem))"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.04em"
  introduction:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.19rem, max(0.92rem + 1.1vw, 2.48vw), 2.625rem)"
    fontWeight: 420
    lineHeight: 1.27
    letterSpacing: "-0.032em"
  destination:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.0625rem, 1.4vw, 1.5rem)"
    fontWeight: 450
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  map-place-desktop-max:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "130px"
    fontWeight: 710
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  map-place-tablet-min:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "44px"
    fontWeight: 710
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  map-place-tablet-max:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "76px"
    fontWeight: 710
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  map-place-phone-max:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "64px"
    fontWeight: 710
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  map-place-short:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "50px"
    fontWeight: 710
    lineHeight: 0.98
    letterSpacing: "-0.04em"
  map-brand-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "26px"
    fontWeight: 760
  map-visit:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "20px"
    fontWeight: 500
  map-visit-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "18px"
    fontWeight: 500
  map-attribution:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "12px"
    fontWeight: 400
  map-picker-count:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "13px"
    fontWeight: 400
    lineHeight: 1.3
  map-status:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "15px"
    fontWeight: 500
    lineHeight: 1.4
  map-year:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
  map-date:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "14px"
  map-date-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "13px"
  map-picker-title:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "16px"
    fontWeight: 500
    lineHeight: 1.3
  map-picker-detail:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "14px"
rounded:
  link-focus: "3px"
  cat-focus: "9px"
  map-visit-control: "4px"
spacing:
  paragraph-gap: "0.5em"
  phone-row-gap: "0.75rem"
  phone-link-gap: "1.5rem"
components:
  room-day:
    backgroundColor: "{colors.daylight}"
    textColor: "{colors.day-ink}"
  room-night:
    backgroundColor: "{colors.nightfall}"
    textColor: "{colors.night-ink}"
  map-atlas:
    backgroundColor: "{colors.daylight}"
    textColor: "{colors.day-ink}"
    height: "100svh"
  map-atlas-night:
    backgroundColor: "{colors.nightfall}"
    textColor: "{colors.night-ink}"
    height: "100svh"
  map-visit-picker:
    backgroundColor: "{colors.daylight}"
    textColor: "{colors.day-ink}"
    padding: "8px 12px 12px"
    width: "min(320px, calc(100vw - 32px))"
---

# Singapore Light

## The room

Wen Tjun’s name and the small black cat share a line. The introduction sits below them, with the links near the floor of the viewport. The wall fills the screen. Light through leaves and the window gives the room its depth. Keep the words on the wall itself, with no panel or shadow behind the type.

The scene follows Singapore time wherever the visitor is. The initial still and live canvas share the same framing. On screens up to 700px wide, both use the position `72% 0%`. On wider screens the crop follows the light. During a transition, text and browser theme follow the displayed frame.

| Role                        | Day                       | Night                |
| --------------------------- | ------------------------- | -------------------- |
| Wall base and browser theme | Pale blue-green `#cedbd8` | Deep blue `#121e2e`  |
| Name, bio and resting links | Warm black `#100f0e`      | Cool white `#f1f2f0` |
| Write to me                 | Brick red `#88220f`       | Peach `#ffbc8b`      |

Near twilight the text moves toward black or white to preserve contrast. The cat stays near-black with amber eyes and a fine light edge at night. Check actual frames when changing the wall or text. The [verification notes](README.md#quality-checks) list the compact twilight samples that still need attention.

## Name and introduction

Use the bundled variable sans throughout. Set the name at weight 760 with tight tracking. Its size follows the content width, with a separate height limit in short landscape. The cat’s paws rest on the final letter. Keep the button inline with the name and reserve space for the tail. The inline flex baseline keeps the cat above the arch of the final “n” in Safari.

Keep both paragraphs in [the homepage](src/components/home/home.tsx). The first introduces the person and the work. The closing thought about making everyday tasks easier stands on its own. The bio spans at most 27em. At widths of 64rem and up with at least 501px of height, the closing paragraph uses 94% of the opening size with a 1.125rem floor. Both paragraphs share the same size on phones.

## Layout and navigation

The content and footer share an 85rem maximum width. The layout fills the small viewport height and honors safe-area insets. Let the space above the name shrink before the footer crowds the bio. Allow vertical scrolling when visitors enlarge the text.

Writing, GitHub and LinkedIn lead into Whereabouts, with Write to me at the far edge. In phone portrait the profiles share the first row and travel and contact share the second. At a container width of 16rem or less the links stack. Short landscape layouts tighten spacing and let the name grow fluidly. Check both sides of 480 × 352/353 and 576/577 × 320.

Links rest as plain text. Hover and keyboard focus bring in an underline and swap the ink and accent colors. Write to me carries the accent at rest and opens a native email link. All targets have at least 44px of touch space in each dimension. The cat’s focus frame stays open above the lettering. Forced colors use the system palette, underlined links and a visible lighting state.

## Interaction and motion

- A click, tap or keyboard activation on the cat switches lighting. Its accessible name stays “Night lighting” and its pressed state indicates night. A gentle stroke can prompt a blink. The next tap still works.
- Reduced motion keeps the switch available and leaves the room still. The fallback image can follow the switch if the worker is unavailable. With JavaScript disabled the introduction, skip link and five destinations remain available.
- Skip to links focuses the navigation in place. Browser Back restores the selected light for that visit. After a keyboard trip to Whereabouts, focus returns to Whereabouts and the next keyboard stop is Write to me. A pointer visit does not request that focus. Both home links on the map carry the lighting choice into a new entry without requesting focus on Whereabouts.

See the [room styles](src/components/home/home.module.css), [lighting schedule](src/components/home/lighting.ts), [room behavior](src/components/home/room.ts) and [homepage tests](tests/home-interactions.spec.ts).

## Whereabouts

On `/whereabouts`, the map, selected place and chronological history share the light of the homepage.

### Shared light and colors

[Atlas lighting](src/components/whereabouts/atlas-light.ts) follows the same Singapore clock, foliage and window projection as the room. At 53% opacity the wall shows through the water and leaves the coastlines legible. The time-matched still covers the first paint and the worker fallback. Reduced motion keeps the leaves still. Forced colors hide the wall.

The cat’s choice follows links between the two pages. Browser Back, Forward and reload restore the choice recorded on that entry. It expires when the natural light catches up or the local period ends. A direct visit follows Singapore time.

Daylight uses warm black ink and brick red on pale blue-green. Night uses cool white and peach on deep blue. The background approaches `atlas-dawn` or `atlas-dusk` near the ink change. The picker follows the same palette on an opaque surface. Muted text mixes 83% ink into the background. Selection adds a ring and enlarges the location dot from 9px to 13px. Selected rows use heavier city text, an edged dot and a 7% ink wash. Hover uses 4%.

**The Continuous Atlas Rule.** Keep the wall continuous across the header, history, title and water. Fade the geography behind the reading areas, leaving markers sharp. The bottom fade runs from 31% to 54% on desktop and 61% to 77% at widths up to 800px. The sage map multiplies into the daylight wall and sits at 68% opacity at night.

### Typography and layout

Every Whereabouts text role inherits the existing bundled proportional sans via `var(--font-sans), Arial, sans-serif`. `src/app/layout.tsx` loads `src/app/fonts/sans.woff2` as a local variable font with weights 100–900. Titles, statuses, dates, years, controls, popover content, and mobile text are real DOM text using that font, not lettering baked into artwork. The homepage uses the same typeface.

| Role                    | Desktop                                                                   | Compact / short screens                                                                                               |
| ----------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- |
| Selected place          | `clamp(58px, 8vw, 130px)`, weight 710, line height 0.98, tracking −0.04em | At ≤800px: `clamp(44px, 10vw, 76px)`; ≤540px: `clamp(42px, 12vw, 64px)`; height ≤650px: 50px, or 40px at ≤540px width |
| Wordmark                | 30px, weight 760, tracking −0.04em                                        | 26px at ≤800px                                                                                                        |
| Visit city              | 20px, weight 500 (600 selected), tracking −0.5px                          | 18px at ≤800px                                                                                                        |
| Country                 | 16px below the selected place; 13px in history                            | Selected-place country becomes 14px at ≤800px; history stays 13px                                                     |
| Temporal status         | 15px, weight 500, line height 1.4                                         | Unchanged, including short phones                                                                                     |
| Year / date             | 16px, weight 500 / 14px                                                   | Dates become 13px at ≤800px                                                                                           |
| Map attribution         | 12px                                                                      | 12px                                                                                                                  |
| Picker title and city   | 16px; title weight 500, line height 1.3; selected option weight 600       | Unchanged                                                                                                             |
| Picker detail and Close | 14px                                                                      | 14px                                                                                                                  |
| Picker visit count      | Hidden above 800px                                                        | 13px, weight 400, line height 1.3 at ≤800px, regardless of height                                                     |

**The Proportional Atlas Rule.** Use the bundled sans everywhere on Whereabouts, including statuses, year/date, popover, and mobile. Keep captions in natural case with normal spacing; no monospace, uppercase transformations, or tracked captions. Preserve the selected-place title's existing 130px maximum with its implemented −0.04em tracking.

The page fills `100svh`; travel history scrolls independently. Visit rows use an inset keyboard-focus outline so the scroll container does not clip its sides. Above 800px, history and map detail occupy separate columns: 340px history with a 52px gap, reducing to 310px with a 32px gap at 801–1100px. At ≤800px they stack, with map detail above history. Header minimum heights are 76px desktop, 60px at ≤800px, 56px at ≤540px, and 48px on screens ≤650px high. Visit rows have a 76px minimum height, or 68px at ≤800px. The attribution link has a 44px minimum height. On short screens (height ≤650px), the footer remains hidden to preserve map and history space.

### Navigation and visit picker

The existing scroll-driven navigation remains: scrolling history changes the selected visit; vertical wheel and single-finger gestures over the map feed that same history. Pinch-to-zoom and horizontal gestures retain their browser behavior. History rows and visible map markers also select visits; the map measures history and status/title bounds, disables and hides map controls intersecting either reading surface, and keeps those visits selectable from the history list. Status copy remains “Currently in”, “Was in”, or “Heading to” with the selected visit date when applicable.

“Back to home” pairs its text with a 16px left arrow drawn with a 1.3px current-color stroke, round caps and joins. The decorative icon is hidden from assistive technology; the link retains its text name and 44px target height.

Grouped map markers open a native popover titled “Visits near [city]”; repeat visits confined to one city use “Visits to [city]”. Each option retains its country and date. No additional “Across all dates” subtitle is needed. Placement accounts for the trigger, selected location dot, neighboring pins, header, and viewport edges. The picker heading and Close button remain fixed while only the options scroll. At widths ≤540px and heights ≤700px, the picker uses the viewport width minus 32px, sits 16px above the bottom when there is room below its selected pin and place detail, and caps its height at 55% of the viewport. At all mobile widths (≤800px), regardless of height, a visit count with a 4px gap below the picker heading makes the full set apparent. If fewer than 144px remain for the short-phone placement, the picker falls back to its pin-aware placement candidates. Long lists scroll within the available space using a thin themed scrollbar; the fixed header stays outside that scrolling region. Close and Escape restore focus; selection or viewport changes dismiss stale context. The expanded map trigger retains its intentional 4px corner radius. Its minimum size is 160×44px with 8px vertical and 12px horizontal padding; it grows with enlarged text, up to the viewport width minus 32px. Measured control dimensions determine the offset above the selected pin and exclusion bounds for the header, reading surfaces, and neighboring markers.

### Preserved interaction choices

Keep the compact dot-and-chevron cluster symbol and the expanded “Nearby visits” label. The selected history row retains its mineral-edged rust dot and stronger city weight; the dot links list selection to the map pin.

The history's bottom fade and partially visible next row provide the scrolling cue. Do not add introductory scroll instructions. The implemented fade is 32px while more history remains, and disappears at the end; the top fade is 12px when earlier history is available. Returning to the scroll origin restores the current location. No separate “Back to now” control is included, keeping the mobile interface restrained.

### Camera motion

**The Latest Selection Rule.** Each selection cancels the pending camera frame and starts from the current interpolated position. Nearby travel takes 420ms; travel beyond one viewport width takes 720ms and widens progressively, capped at a 25% reduction in scale. Position uses smoothstep easing (`t² × (3 − 2t)`); widening uses a sine-squared envelope and returns to the destination scale. Repeat visits to the same city share geometry and do not restart movement. Reduced motion, first measurement, and resize apply the destination immediately. Country highlighting fades over 450ms with `ease`, or changes instantly under reduced motion.

Evidence: `src/components/whereabouts/whereabouts.module.css`, `whereabouts.tsx`, `travel-map.tsx`, `travel-camera.ts`, and `use-travel-story.ts`; `src/app/layout.tsx`; `src/styles/global.css`; `public/world-map.svg`; `scripts/generate-travel-map.py`.
