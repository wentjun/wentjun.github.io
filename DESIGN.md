---
name: "Wen Tjun — Singapore Light"
description: "A room and travel journal that follow Singapore light. A black cat rests above the Singapore button."
colors:
  daylight: "#cedbd8"
  day-ink: "#100f0e"
  day-contact: "#88220f"
  nightfall: "#121e2e"
  night-ink: "#f1f2f0"
  night-contact: "#ffbc8b"
  atlas-dawn: "#abbfca"
  atlas-dusk: "#344761"
  atlas-land-day: "#254a45"
  atlas-land-night: "#b4cfcc"
  journal-twilight: "#591306"
  curl-seam: "#423a3d"
  cat: "#0a090a"
  cat-seam: "#39302c"
  wall-transition: "#62788f"
  amber: "#ffc23c"
  amber-lid: "#ffbd45"
  deep-slate: "#243337"
  burnt-rust: "#a74425"
  warm-ivory: "#fff4e6"
  mist-rule: "#abb7b6"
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
  missing-title:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "min(14cqi, 25svh, 12rem)"
    fontWeight: 760
    lineHeight: 1
    letterSpacing: "-0.04em"
  map-brand:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.2rem, 1.86vw, 1.9rem)"
    fontWeight: 730
    lineHeight: 1.4
    letterSpacing: "-0.04em"
  map-country:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.65rem, 2.4vw, 2.8rem)"
    fontWeight: 640
    lineHeight: 1.09
    letterSpacing: "-0.04em"
  map-country-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.36rem, 6.45vw, 1.7rem)"
    fontWeight: 640
    lineHeight: 1.09
    letterSpacing: "-0.04em"
  map-visit:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.14rem, 1.53vw, 1.66rem)"
    fontWeight: 490
    lineHeight: 1.63
    letterSpacing: "-0.02em"
  map-visit-compact:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "1.0625rem"
    fontWeight: 490
    lineHeight: 1.3
    letterSpacing: "-0.02em"
  map-date:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(0.875rem, 1.12vw, 1.18rem)"
    fontWeight: 430
    lineHeight: 1.4
    letterSpacing: "-0.014em"
  map-memory:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1rem, 1.25vw, 1.4rem)"
    fontWeight: 435
    lineHeight: 1.5
    letterSpacing: "-0.012em"
  map-caption:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(0.875rem, 1.12vw, 1.125rem)"
    fontWeight: 550
    lineHeight: 1.25
    letterSpacing: "-0.014em"
  map-return:
    fontFamily: "var(--font-sans), Arial, sans-serif"
    fontSize: "clamp(1.025rem, 1.31vw, 1.36rem)"
    fontWeight: 620
    lineHeight: 1.28
    letterSpacing: "-0.029em"
rounded:
  link-focus: "3px"
  cat-focus: "9px"
  journal-focus: "2px"
spacing:
  room-gutter: "clamp(6.9vw, 10vw - 1.15rem, 8.6vw)"
  room-edge: "max(1.75rem, 5svh)"
  room-intro-gap: "clamp(1.25rem, 2vw, 2.25rem)"
  room-footer-gap: "clamp(2rem, 7svh, 5rem)"
  journal-gutter: "clamp(26px, 5vw, 100px)"
  journal-phone-gutter: "5.6vw"
  paragraph-gap: "0.5em"
  phone-row-gap: "0.75rem"
  phone-link-gap: "1.5rem"
components:
  room-day:
    backgroundColor: "{colors.daylight}"
    textColor: "{colors.day-ink}"
    height: "100svh"
  room-night:
    backgroundColor: "{colors.nightfall}"
    textColor: "{colors.night-ink}"
    height: "100svh"
  journal-column:
    width: "clamp(325px, 34vw, 570px)"
  map-portrait:
    height: "clamp(175px, 43cqh, 460px)"
  map-atlas:
    backgroundColor: "{colors.daylight}"
    textColor: "{colors.day-ink}"
    height: "min(100svh, 100dvh, var(--visible-height, 100svh))"
  map-atlas-night:
    backgroundColor: "{colors.nightfall}"
    textColor: "{colors.night-ink}"
    height: "min(100svh, 100dvh, var(--visible-height, 100svh))"
---

# Design System: Wen Tjun — Singapore Light

## Overview

**Creative North Star: "Singapore Light"**

Wen Tjun’s name and the small black cat share a line. The introduction sits below them, with the links near the floor of the viewport. The wall fills the screen. Light through leaves and the window gives the room its depth. Keep the words on the wall itself, with no panel or shadow behind the type.

The scene follows Singapore time wherever the visitor is. The initial still and live canvas share the same framing. On screens up to 700px wide, both use the position `72% 0%`. On wider screens the crop follows the light. During a transition, text and browser theme follow the displayed frame.

The same wall carries the travel journal and the missing page. The cat rests on the lettering in the room. In Whereabouts, Curl marks the way back to Singapore.

**Key Characteristics:**

- The cat’s paws rest on the final letter of the name.
- Light changes with Singapore time and follows the visitor between pages.
- The travel journal drives the map through one native scroll area.
- Curl stays in reach while the selected place changes.

## Colors

The wall, text and contact colors in the frontmatter give the day and night endpoints. The [global palette](src/styles/global.css) also supplies the body and selection defaults before each scene applies its own colors.

The document background and browser theme share a solid tint from the wall’s ambient and indirect light. This carries the scene into Safari’s margins without moving the content. The initial tint follows the selected still. After hydration it follows the clock and the cat, with the day and night colors above as endpoints.

Near twilight the text moves toward black or white to preserve contrast. On homepages up to 700px wide and 700px tall, the wall dims by up to 13% while the text is light. Crossing that size boundary eases the shade over 250ms. When text reflows into the bright upper wall, use the measured name and bio positions to raise the dimming limit to 26%. The two adjustments never stack. Release the extra shade as the wall reaches the neutral midpoint. The cat stays near-black with amber eyes and a fine light edge at night. Both cats share the same lid and paw strokes. Curl has a separate seam on the body. Check actual frames at the [compact twilight sample times](README.md#quality-checks).

On wide screens above 700px, the 19:10 fallback still can leave a bright patch behind Write to me. Mix at least 55% white into the resting accent until the live frame arrives. Release this adjustment over 320ms when motion is enabled.

[Atlas lighting](src/components/whereabouts/atlas-light.ts) follows the room clock, stills and foliage. The cat’s choice follows links in either direction. Back, Forward and reload restore the light saved for that entry until the override expires. A direct visit follows Singapore time. The [light preference](src/components/home/light-preference.ts) expires when the clock catches up. A saved night belongs to one Singapore calendar day and a saved day to one noon-to-noon period.

The wall shows through open water. A soft wash behind the map peaks at 67.5% by day and 53.5% at night. Flat land uses translucent sage ink (`#254a45` by day, `#b4cfcc` at night). The detailed layer paints land at 19% opacity by day and 17.5% at night. The active country gets a second pass at 13% or 9.5%, respectively. The edges fade toward the reader.

As the wall approaches its midtone, deepen the daylight accent from `#88220f` to `#591306` with `--dusk` in the journal and return button. Keep the pin brick red. Night uses peach `#ffbc8b`. In forced colors hide the wall and Curl. Use system Highlight for the selection dot and pin.

On stacked screens, the return label uses the normal ink at home. Away from home, it mixes 65% of the current accent with 35% ink. A soft wash behind the mobile return label and the map caption in both layouts preserves contrast over moving leaves.

## Typography

### Name and introduction

Use the bundled variable sans throughout. Set the name at weight 760 with tight tracking. Its size follows the content width, with a separate height limit in short landscape. The cat’s paws rest on the final letter. Keep the button inline with the name and reserve space for the tail. The inline flex baseline keeps the cat above the arch of the final “n” in Safari.

Keep both paragraphs in [the homepage](src/components/home/home.tsx). The first introduces the person and the work. The second paragraph closes with “a little simpler, a little more beautiful.” The bio spans at most 27em and the opening size tops out at 2rem. At widths of 64rem and up with at least 501px of height, the closing paragraph uses 94% of the opening size with a 1.125rem floor. Both paragraphs share the same size on phones.

At container widths up to 29rem, increase the introduction’s line height to 1.38. From 19rem through 24rem the closing phrase starts a fresh line. Up to 18rem the experience clause flows inline and the text wraps using `pretty`. Short landscape uses 1.27 line height and limits size by available height.

[The journal](src/components/whereabouts/journal.tsx) begins with the explicit current location. Country headings and month ranges introduce each journey. A fine rule separates journeys. Set headings at weight 640, inline cities at 490 and dates at 430. Use smaller headings for multiple countries. Keep cities at 1.0625rem on phones and 1rem in short landscape. Give touch controls at least 44px of height. Keep each comma with its city and reserve 0.3em for it against the full column width.

The current location uses a separate heading with a 1.5rem minimum at normal heights. A linked date uses weight 580. The city in a map caption uses 680. The caption date stays at 550. The base tokens describe the default layout. Narrow and landscape adjustments live in the [journal styles](src/components/whereabouts/whereabouts.module.css).

## Layout

### The room

The content and footer share an 85rem maximum width. The layout fills the small viewport height and honors safe-area insets. Let the space above the name shrink before the footer crowds the bio. Allow vertical scrolling when visitors enlarge the text.

LinkedIn, GitHub and Writing lead into Whereabouts, with Write to me at the far edge. In phone portrait the profiles share the first row and travel and contact share the second. At a container width of 16rem or less the links stack. Short landscape layouts tighten spacing and let the name grow fluidly. Check both sides of 480 × 352/353 and 576/577 × 320.

The homepage gives the space below the introduction 1.3 shares for every share above it, subject to the footer’s minimum height. In landscape up to 500px high, the name, bio and gaps adapt to the available height. The profiles can flow inline from 29rem of container width in this layout. Above 500px the height cap and gaps grow continuously.

### Whereabouts

The journal drives the map. On wide screens the reader scrolls through journeys on the left. On portrait phones the map sits above the journal and Curl rests opposite the home link, leaving the lower edge free for reading. In this stacked layout the map takes 43% of the available height, bounded between 175px and 460px. In the two-column layout Curl sits below the journal. The arrow and Wen Tjun form a single home link. The page heading “Whereabouts” is available to screen readers.

Stack the map above the journal in portrait through 760px wide, and also through 560px wide when the height reaches 490px. The home link stays on the left. The stacked layout gives Curl the other end of the same row. Reserve the bottom safe area for reading. A coarse pointer, a width up to 760px or a height up to 540px activates the larger touch targets. In short landscape through 540px high, use a 40vw reading column and tighten the dates and headings again through 590px wide.

The [page](src/components/whereabouts/whereabouts.tsx) caps its height at the smallest of the small viewport, dynamic viewport and measured visible height. This keeps the journal clear of Safari’s toolbar. While the visitor pinch-zooms, leave the measured cap alone. Keep both sticky spacers inside the scroll area so taps on the map cannot select text hidden behind it.

## Elevation & Depth

The window, foliage and wall supply depth. Reserve shadows for contact between paws and lettering, the cat’s night rim, and separation of pins and dates from geography. Let the rule between journeys fade gently at the boundaries of the reading area. Keep the map flat.

## Shapes

Use circular map points and an open ring around the selected center. The home links have a 2px focus outline with a 4px offset. The cat’s open frame follows the lettering. On the journal use a 2px accent outline with a 3px offset, brought inside the available gap for touch-sized entries.

## Components

### Layout and navigation

Links rest as plain text. Hover and keyboard focus bring in an underline and swap the ink and accent colors. Write to me carries the accent at rest and opens a native email link. Links have a minimum height of 44px. The cat’s hit area extends to at least 44px in both dimensions, even when the drawing is smaller. The cat’s focus frame stays open above the lettering. Forced colors use the system palette, underlined links and a visible lighting state.

### Interaction and motion

- A click, tap or keyboard activation on the room cat switches lighting. A full switch takes 1.6 seconds. During a manual reversal the remaining distance determines duration. Its accessible name stays “Night lighting” and its pressed state indicates night. A gentle stroke can prompt a blink. The next tap still works.
- When Singapore time catches up with a manual choice, ease into the local light over 1.6 seconds with the same text color. A tap that reverses the clock before the text changes should move directly toward the requested light.
- When a line wraps into the bright window, add the necessary shade immediately. Ease it away over 250ms when the line moves back. If a full cat tap starts or ends in shaded twilight, allow at least 200ms for that shade to change on the light-text side of the blink. Keep the total at 1.6 seconds.
- During the switch, ease the wall behind each bio line and footer link through a common midtone as the ink changes. Let more shadow show through the larger letters of the name. Fade the correction softly into the uncovered wall so the leaves remain visible without outlining the words. Keep the broader fade at twilight and when the name wraps. Measure the text again after a resize. The resting wall and the travel atlas continue to follow the Singapore light schedule.
- Reduced motion keeps the switch available and leaves the room still. The fallback image can follow the switch if the worker is unavailable. With JavaScript disabled the introduction, skip link and five destinations remain available.
- Skip to links focuses the navigation in place. Browser Back restores the selected light for that visit. After a keyboard trip to Whereabouts, focus returns to Whereabouts and the next keyboard stop is Write to me. A pointer visit does not request that focus. The home link on the map carries the lighting choice into a new entry without requesting focus on Whereabouts.

See the [room styles](src/components/home/home.module.css), [lighting schedule](src/components/home/lighting.ts), [room behavior](src/components/home/room.ts) and [homepage tests](tests/home-interactions.spec.ts).

### Missing page

The [404 room](src/components/home/missing-room.tsx) centers “You found me.” above “I couldn’t find that page, though.” and a Back home link. The same lighting button sits on the final **e**, with an invisible copy of the greeting keeping its position when the text wraps. Only the real heading is announced. Back home precedes the cat in reading order. A short-lived handoff preserves the chosen light for a full page load when session storage is available.

### Reading and selection

The active heading has an accent dot. Underline the selected city. A visit can carry a note, a “Planned” marker or a “Lived here” description. Keep every visit in the exported HTML for Find. After hydration a polite status announces the selected place, exact date and applicable details. Check planned visits against the UTC month, independently of the Singapore lighting clock.

[The reader](src/components/whereabouts/use-travel-story.ts) follows the journey at 31% of the journal height, capped at 114px from the top. Scroll freely without snapping. The journal has one native scroll area covering the list, land and water. Keep the painting stationary and shield controls behind the map from taps. Measure the reading line and keyboard visibility within the visible journal. Leave pinch zoom available. A city selects that visit. A heading recalls its last chosen city. Underlined dates jump to another visit and put keyboard focus on its city.

Up and Down step between journeys. Left and Right step through stops in reading order. Home selects the current location and End selects the final stop. These keys work from the first keypress without moving focus on arrival. When the page body or journal itself has focus, Page Down and Space advance by the readable height between the fades. Page Up and Shift+Space move back. Keep native button activation and browser shortcuts intact. Tab moves focus independently. Keep focus clear of the fades as text reflows or the device rotates.

When JavaScript is unavailable, the dated visits and notes remain in the HTML alongside the fallback map. A three-second timeout reveals inline details if the controls fail to load. The current location comes from the travel record and stays independent of the dates.

### Map and motion

[The camera](src/components/whereabouts/travel-camera.ts) frames a journey together with its linked journey when available. Keep this view stable within the pair. Nearby views move over 420ms. Large changes of distance or scale crossfade over 720ms. A fast swipe can skip intermediate views after an 86ms hold. A new choice cancels the previous transition. Resize and reduced motion settle immediately.

Passive points share a location for repeated visits to the same city and country. Allow overlaps. Use 4.5px dots, 5.5px for journey stops and an 11px center with a fine outer ring for the selection. Hover or keyboard focus previews a visible point.

The [caption](src/components/whereabouts/map-caption.tsx) supplies the exact month when a range or fade hides it. On multi-country journeys, always pair the selected country with its month, as in “Italy · July 2017”. When the city leaves the reading area, include it first, as in “Corniglia, Italy · July 2017”. Avoid repeating the same name for city and country. Keep the halo, clear the ring and reading column, and leave the camera in place. At large text sizes, wrap beside the pin if there is too little space above or below.

[Curl](src/components/whereabouts/keeper.tsx) stays above Singapore in one return button. The cat borrows the room’s face and paws, with a `#423a3d` seam on the curled body. In the phone header a soft patch of paper behind the label keeps it legible over the moving foliage. Its eyes follow the pointer. A slow blink waits for the map to settle back home. Reduced motion keeps the pose still. Activating the button returns focus to the current location.

See the [styles](src/components/whereabouts/whereabouts.module.css), [Natural Earth layers](src/components/whereabouts/geography-layer.tsx) and [generation instructions](README.md#whereabouts).

Within one camera view, repeat visits pulse the ring for 260ms. Other local selections and expedited moves use 215ms. The first measurement settles immediately. Hover feedback on the return label is limited to devices that support hover. A completed tap during scrolling can return home even if the browser omits a click.

## Do's and Don'ts

- Do check the [twilight frames](README.md#quality-checks), including the fallback still, before changing text colors.
- Do keep the same visit visible through reflow and rotation, and preserve independent keyboard focus.
- Do test swipes over both the map and the journal, including a tap on Curl while the list is moving.
- Don't move Curl to the selected pin or reserve a separate footer for it on portrait phones.
- Don't turn map dots into a second set of controls. Keep every visit searchable in the journal.
- Don't let the cat become the only way to reach a destination.
