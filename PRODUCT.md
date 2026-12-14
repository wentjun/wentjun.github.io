# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

The owner confirmed that this portfolio serves all three audiences, without ranking one above the others:

- Potential collaborators who want to understand Wen Tjun's approach, explore the work, and get in touch.
- Hiring teams who want to assess engineering strengths and make contact about roles.
- Peers and existing contacts who want to follow the work, writing, and whereabouts.

## Product Purpose

Wen Tjun's personal portfolio introduces his work and engineering approach, connects visitors to writing and professional profiles, and shares a personal travel record.

Success means visitors can understand his approach and strengths, explore the available work and writing, follow his whereabouts, or contact him. These outcomes serve the confirmed audiences; no single conversion goal has been prioritized.

## Positioning

The owner confirmed the current positioning: Wen Tjun is a Singapore-based “Full-stack builder” focused on useful AI and dependable engineering, with a personal travel record alongside the professional introduction.

The introduction connects everyday apps, the interfaces people touch and the AI behind them. A separate closing sentence explains the motivation to make everyday tasks easier. Direct visitors to the writing and profiles for further examples.

## Operating Context

- Visitors use a public website on desktop or mobile, without an account.
- The homepage introduces Wen Tjun in a room that follows Singapore time. Visitors can switch the light by activating the cat. All five links work independently of the cat.
- Contact uses email. Writing, GitHub, and LinkedIn links lead to existing external profiles.
- `/whereabouts` presents a map and travel history, including current location, past visits, and planned visits.
- The owner maintains travel content in `content/travel.json`. Current location is an explicit field; adding a visit does not change it. The editing workflow is documented in `content/README.md`.

## Capabilities and Constraints

The following describes the existing implementation and repository configuration; it does not make every implementation choice a permanent requirement.

- Next.js, React, and TypeScript produce a static export. The repository configures Netlify to publish `out/`, with `https://wentjun.com/` as the canonical site address.
- The travel map uses bundled Natural Earth data, with no map API key or remote tile service required.
- Production analytics use Umami. The integration respects Do Not Track and excludes query strings and fragments; local builds and preview deployments omit tracking.
- Preserve existing content and capabilities when refining the interface unless a requested change explicitly alters them.
- No additional lasting constraints or priority among the three audiences were specified during init. No new accessibility certification or compliance target has been established.

## Brand Commitments

The visible name is “Wen Tjun.” The first-person introduction describes a full-stack builder in Singapore. Write to me opens the visitor’s email app. [DESIGN.md](DESIGN.md) describes the room and the separate travel surface.

## Evidence on Hand

- [Identity](src/components/home/identity.ts) contains the approved introduction, experience, closing thought and metadata copy.
- [Home](src/components/home/home.tsx) and [contact](src/components/home/contact.tsx) provide the name, profile links, Whereabouts and email destination.
- [Room](src/components/home/room.ts) and [lighting](src/components/home/lighting.ts) handle the clock and interaction.
- `content/travel.json` and `content/README.md`: the maintained travel record and editing instructions.
- `src/components/whereabouts/`: the implemented map and travel-history experience.
- `public/`: existing identity, social-preview, and map assets.
- `README.md`, `next.config.ts`, and `netlify.toml`: development, static-export, hosting, and analytics configuration.

The reviewed page content supplies personal positioning and links, rather than customer testimonials, quantified business outcomes, or detailed project case studies. Do not turn the positioning into unsupported proof claims.

## Product Principles

1. Serve collaborators, hiring teams, and peers without assuming that only one audience matters.
2. Make the owner's engineering approach understandable and connect visitors to real work, writing, profiles, and contact destinations.
3. Keep personal whereabouts factual and explicitly maintained; distinguish current location from travel history and plans.
4. Preserve real content and working capabilities during refinement, and identify new claims or unresolved product choices explicitly.

## Accessibility & Inclusion

The existing implementation includes keyboard navigation, named controls, visible focus treatments, skip links, reduced-motion behavior, and a static introduction and working links when JavaScript is unavailable. Preserve these capabilities in future refinements.

The repository includes accessibility and narrow-screen checks. Their presence is evidence of existing engineering safeguards, not a claim of independently verified conformance.
