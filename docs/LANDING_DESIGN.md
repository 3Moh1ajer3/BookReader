# Roham landing design

The portal landing now follows a research studio identity: warm paper (#f2f4ed), forest ink (#15392f), and lime accents (#c5ea85). Persian editorial typography, an original sculptural hero, anti-stealer focus areas, a three-dimensional book composition, a filterable threat briefing, and a consultation invitation form the page progression. Header/footer share the identity throughout the portal. Both light/dark modes and mobile navigation remain supported; reduced-motion preferences disable decorative movement.

## Sources and interactions

- Published news is read through the existing `fetchContentStore` PHP connector. No synthetic clients, statistics or testimonials were added.
- News cards open their specific slug; the blog has a direct navigation link.
- Library, courses, services, anti-stealer, consultation, early-access and account controls use existing product flows.
- News filters narrow the loaded collection; loading and empty states are explicit.

## Asset provenance

Final asset: `public/images/roham-research-core.webp`, 1200 x 1200, approximately 171 KiB. Generated using the built-in ImageGen tool, then encoded as WebP for the project. The original generated PNG was retained in the tool's default generated-images directory. This artwork is a conceptual representation of layered defense, not a product photograph.

Final generation prompt:

> Use case: stylized-concept. Asset type: premium cybersecurity research studio website hero artwork, square 1536x1536 composition intended to be cropped responsively, no text. Create an extraordinary photorealistic 3D sculptural security research object: a floating open torus built from closely spaced concentric translucent deep forest-green glass ribbons and brushed pale titanium, with an inner luminous soft acid-lime light core; an elegant orbiting band intersects the main circular form at an oblique angle, like a scientific optical instrument or protective field. Delicate machined grooves and layered material surfaces, precise contemporary industrial design, not a literal padlock or a shield icon. Warm very pale ivory #f1f3eb seamless studio background and floor with a beautiful subtle soft contact shadow. Three-quarter view, main sculpture fills 80 percent of square with generous quiet breathing room. Materials deep forest green #123f32, transparent jade glass, soft lime #c9ed83 highlights, pale ceramic titanium. High-end design studio / editorial technology art direction. Grounded, tactile, physically plausible, sophisticated and minimal, beautiful dramatic depth, soft directional daylight, very crisp sculptural details. NO text, NO numbers, NO labels, NO watermark, NO screens, NO hacker figures, NO blue/purple cyber neon, NO busy particles. Asset represents research and layered defense conceptually, not a literal product.

## Local review

Run `npm run dev`, then open the printed Local URL. Review widths around 375, 768, 1024 and 1440 px; check light/dark modes, keyboard focus and the mobile menu; open a research card, a news item, the library and consultation modal. Run `npm run lint` and `npm run build` for code/static-export verification.

## Content positioning

Roham is a cybersecurity and cyber defense lab. The main product is the anti-stealer, still in development and coming soon. The hero leads with digital identity and the specific session/cookie/keylogger problem, with product information and release-notification actions. Do not claim an existing public/beta release, measured protection rates, memory usage, implementation languages, fixed release dates or guaranteed protection without confirmed product evidence.

The reader and news/blog are community resources. Consulting, corporate training and tailored security work are current services; onsite courses are explicitly coming soon. The empty course catalog cannot offer enrollment. The release-notification form awaits server confirmation before displaying success; it promises updates rather than a guaranteed beta invitation. Metadata and the product detail route use the same positioning.

## Access Lab interaction (current hero)

The hero uses the lab name as its main heading and a code-native `SessionTheftDemo` instead of the generated sculpture. Four scenes explain signed-in access, session cookies as an access pass, possible account access without a password, and the defensive goal of the Windows-only anti-stealer in development. Scene buttons, next/restart, and optional timed playback work with touch and keyboard; playback starts only on request. CSS uses transform/opacity transitions and respects reduced-motion preferences. The demo is conceptual, uses no real accounts or cookies, and makes no measured product-protection claim. On mobile it fills its own row rather than shrinking a desktop graphic.

Services now describe consultation, tailored team training and solving organization-specific security needs with an agreed scope. No invulnerability, insurance, certification or fixed delivery promise is made. The release-notification form supports Windows only.

## Current positioning and media behavior

Roham is a broad research and cyber defense group: research, product development, education, community resources and organizational work. The current anti-stealer is Windows-only and addresses access theft across websites and installed applications, including messaging apps, plus session/cookie theft and keylogging. Do not describe the lab or product as browser-only.

The home media panel has exactly two choices: news and blog, both from the current PHP response. No bundled posts or stale browser cache fill an empty or failed response. Radar/blog start empty and distinguish loading, empty and unavailable states. The normalized database table is authoritative even when empty; legacy recovery is a migration concern. Public seed_if_empty is retired (410).

Access Lab plays automatically in view, cycles short large messages, pauses offscreen/in a hidden tab and offers pause/manual steps. Reduced-motion users get manual scenes. It depicts the concept, not measured performance of the unreleased product. Services focus on decisions, team capability and solving custom technical problems.
