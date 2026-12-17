---
name: "Wen Tjun — Singapore Light"
description: "A room and travel atlas that follow Singapore light, with a black cat that plays with the map pin."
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
  cat-seam: "#3b343b"
  wall-transition: "#62788f"
  amber: "#ffc23c"
  pale-mineral: "#e5eae9"
  deep-slate: "#243337"
  burnt-rust: "#a74425"
  warm-ivory: "#fff4e6"
  mist-rule: "#abb7b6"
  sage-rule: "#a6b3b0"
  marker-outline: "#81938f"
typography:
  display:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "min(21cqi, max(12.1vw, 4.6rem + 4.5vw), var(--height-limit, 12rem))"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.04em"
  introduction:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.19rem, 0.92rem + 1.1vw, 2rem)"
    fontWeight: 420
    lineHeight: 1.27
    letterSpacing: "-0.032em"
  destination:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.0625rem, 1.4vw, 1.5rem)"
    fontWeight: 450
    lineHeight: 1.25
    letterSpacing: "-0.025em"
  map-place:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(62px, 8vw, 130px)"
    fontWeight: 725
    lineHeight: 0.99
    letterSpacing: "-0.04em"
  map-place-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(42px, 12.7vw, 72px)"
    fontWeight: 725
    lineHeight: 0.99
    letterSpacing: "-0.04em"
  map-brand:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.625rem"
    fontWeight: 740
  map-brand-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 740
  map-visit:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.3125rem"
    fontWeight: 500
  map-visit-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.1875rem"
    fontWeight: 500
  map-country:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(0.9375rem, 1.28vw + 0.9375rem - 15px, 1.25rem)"
    fontWeight: 400
  map-year-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "0.9375rem"
    fontWeight: 620
  map-attribution:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "0.75rem"
    fontWeight: 400
  map-status:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1rem, 1.34vw + 1rem - 16px, 1.5rem)"
    fontWeight: 460
    lineHeight: 1.4
  map-year:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 620
  map-date:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "0.875rem"
  map-date-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "0.8125rem"
rounded:
  link-focus: "3px"
  cat-focus: "9px"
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
---

# Singapore Light

## The room

Wen Tjun’s name and the small black cat share a line. The introduction sits below them, with the links near the floor of the viewport. The wall fills the screen. Light through leaves and the window gives the room its depth. Keep the words on the wall itself, with no panel or shadow behind the type.

The scene follows Singapore time wherever the visitor is. The initial still and live canvas share the same framing. On screens up to 700px wide, both use the position `72% 0%`. On wider screens the crop follows the light. During a transition, text and browser theme follow the displayed frame.

On both pages, the document background and browser theme share a solid tint from the wall’s ambient and indirect light. This carries the scene into Safari’s margins without moving the content. The initial tint follows the selected still. After hydration it follows the clock and the cat, with the day and night colors below as endpoints.

| Role                        | Day                       | Night                |
| --------------------------- | ------------------------- | -------------------- |
| Wall base and browser theme | Pale blue-green `#cedbd8` | Deep blue `#121e2e`  |
| Name, bio and resting links | Warm black `#100f0e`      | Cool white `#f1f2f0` |
| Write to me                 | Brick red `#88220f`       | Peach `#ffbc8b`      |

Near twilight the text moves toward black or white to preserve contrast. On homepages up to 700px wide and 700px tall, the wall dims by up to 13% while the text is light. Crossing that size boundary eases the shade over 250ms. When text reflows into the bright upper wall, use the measured name and bio positions to raise the dimming limit to 26%. The two adjustments never stack. Release the extra shade as the wall reaches the neutral midpoint. The cat stays near-black with amber eyes and a fine light edge at night. Check actual frames at the [compact twilight sample times](README.md#quality-checks).

## Name and introduction

Use the bundled variable sans throughout. Set the name at weight 760 with tight tracking. Its size follows the content width, with a separate height limit in short landscape. The cat’s paws rest on the final letter. Keep the button inline with the name and reserve space for the tail. The inline flex baseline keeps the cat above the arch of the final “n” in Safari.

Keep both paragraphs in [the homepage](src/components/home/home.tsx). The first introduces the person and the work. The closing thought about AI in everyday life stands on its own. The bio spans at most 27em and the opening size tops out at 2rem. At widths of 64rem and up with at least 501px of height, the closing paragraph uses 94% of the opening size with a 1.125rem floor. Both paragraphs share the same size on phones.

## Layout and navigation

The content and footer share an 85rem maximum width. The layout fills the small viewport height and honors safe-area insets. Let the space above the name shrink before the footer crowds the bio. Allow vertical scrolling when visitors enlarge the text.

LinkedIn, GitHub and Writing lead into Whereabouts, with Write to me at the far edge. In phone portrait the profiles share the first row and travel and contact share the second. At a container width of 16rem or less the links stack. Short landscape layouts tighten spacing and let the name grow fluidly. Check both sides of 480 × 352/353 and 576/577 × 320.

Links rest as plain text. Hover and keyboard focus bring in an underline and swap the ink and accent colors. Write to me carries the accent at rest and opens a native email link. All targets have at least 44px of touch space in each dimension. The cat’s focus frame stays open above the lettering. Forced colors use the system palette, underlined links and a visible lighting state.

## Interaction and motion

- A click, tap or keyboard activation on the cat switches lighting. Its accessible name stays “Night lighting” and its pressed state indicates night. A gentle stroke can prompt a blink. The next tap still works.
- When Singapore time catches up with a manual choice, ease into the local light over 1.6 seconds with the same text color. A tap that reverses the clock before the text changes should move directly toward the requested light.
- When a line wraps into the bright window, add the necessary shade immediately. Ease it away over 250ms when the line moves back. If a full cat tap starts or ends in shaded twilight, allow at least 200ms for that shade to change on the light-text side of the blink. Keep the total at 1.6 seconds.
- During the switch, ease the wall behind each bio line and footer link through a common midtone as the ink changes. Let more shadow show through the larger letters of the name. Fade the correction softly into the uncovered wall so the leaves remain visible without outlining the words. Keep the broader fade at twilight and when the name wraps. Measure the text again after a resize. The resting wall and the travel atlas continue to follow the Singapore light schedule.
- Reduced motion keeps the switch available and leaves the room still. The fallback image can follow the switch if the worker is unavailable. With JavaScript disabled the introduction, skip link and five destinations remain available.
- Skip to links focuses the navigation in place. Browser Back restores the selected light for that visit. After a keyboard trip to Whereabouts, focus returns to Whereabouts and the next keyboard stop is Write to me. A pointer visit does not request that focus. The home link on the map carries the lighting choice into a new entry without requesting focus on Whereabouts.

See the [room styles](src/components/home/home.module.css), [lighting schedule](src/components/home/lighting.ts), [room behavior](src/components/home/room.ts) and [homepage tests](tests/home-interactions.spec.ts).

## Whereabouts

On `/whereabouts`, the map, selected place and chronological history share the light of the homepage.

### Shared light and colors

[Atlas lighting](src/components/whereabouts/atlas-light.ts) follows the same Singapore clock, foliage and window projection as the room. At 53% opacity the wall shows through the water and leaves the coastlines legible. The time-matched still covers the first paint and the worker fallback. Reduced motion keeps the leaves still. Forced colors hide the wall.

The cat’s choice follows links between the two pages. Browser Back, Forward and reload restore the choice recorded on that entry. It expires when the natural light catches up or the local period ends. A direct visit follows Singapore time.

Daylight uses warm black ink and brick red on pale blue-green. Night uses cool white and peach on deep blue. The background approaches `atlas-dawn` or `atlas-dusk` near the ink change.
The sage map multiplies into daylight and sits at 68% opacity at night. Its edges soften behind the reading areas. Preserve the wall across the header, history, geography and title. Choosing a destination leaves the lighting unchanged.

### History and place names

The arrow and Wen Tjun form one home link. On wider screens the history runs down the left and the selected place sits below the map on the right. Phone portrait stacks the map and place above the history. Short landscape keeps both columns. The selected city uses the homepage typeface at weight 725 with tight tracking. The country sits beneath it unless it repeats the city. The status reads “Currently in”, “Was in” or “Heading to”, with a full month and year for a dated visit.

Scale the reading text and controls with the browser’s default font size. Keep the destination title sized to its column. Let the pinned year reserve its full line and move the month below the city as the column narrows. When enlarged text needs more than one screen, scrolling over the map moves the page and scrolling the list still moves through visits.

At the top of the history, show the current location. As the list scrolls, select the first visit whose row centre clears the top fade and pin that visit’s year. Let the list stop anywhere without snapping. Keep the same visit when text scales, the viewport changes height or the device rotates. A fine line separates years. Ordinary rows rely on spacing. A 6px accent dot and heavier name mark the selected visit. Hovering another row only underlines its city. Keep the inset keyboard focus outline clear of both fades.

When the atlas fits the screen, scrolling the list, rolling the wheel over the map or swiping vertically moves through the same chronological sequence. A row click selects an exact visit. Within the history, arrows step through visits, Home returns to the current location and End reaches the oldest visit. The footer offers a shortcut back to the current location and a Natural Earth credit when height permits. On short screens scroll to the top to return.

### Map and motion

Each city and country pair has one geographic point. The history keeps every visit, including repeated dates at the same point. The 4.5px marks are illustrative. The active point has a 12px center and a thin outer ring. Let nearby marks overlap, keeping the inside of the selection ring clear. Keep dots and the cat out of the header, history and place text. The map has no clickable targets or extra list of destinations.

The [travelling cat](src/components/whereabouts/travelling-cat.tsx) appears beside the selected ring once the camera settles. It faces the pin from the less crowded side. Its eyes follow the cursor across the page. A horizontal stroke over its head can prompt a blink. A vertical swipe still navigates. The [body animation](src/components/whereabouts/play-body.ts) keeps the feet planted while the cat reaches and flicks its tail. A return to Singapore gets a slow blink. After a quiet pause the cat can play again, then settle into a breathing nap. Reduced motion keeps a still pose. Forced colors hide the cat.

### Camera motion

**The Latest Selection Rule.** Each selection cancels the pending camera frame and starts from the current interpolated position. Stops less than three screen pixels apart settle immediately. Other nearby travel takes 420ms. Travel beyond one viewport width takes 720ms and widens progressively, capped at a 25% reduction in scale. To soften detours during a fast swipe, position uses quintic smootherstep (`t³ × (10 − 15t + 6t²)`) and widening follows `sin⁴(πt)`. The camera returns to the destination scale. Repeat visits to the same city share geometry and do not restart movement. Reduced motion, first measurement, and resize apply the destination immediately. Country highlighting fades over 450ms with `ease`, or changes instantly under reduced motion.

Evidence: `src/components/whereabouts/whereabouts.module.css`, `whereabouts.tsx`, `travel-map.tsx`, `travel-camera.ts`, and `use-travel-story.ts`; `src/app/layout.tsx`; `src/styles/global.css`; `public/world-map.svg`; `scripts/generate-travel-map.py`.
