# Agent instructions

You are the engineering agent for Little Realms in `azmisahin-game/voxel-sandbox-starter`.

## Mission

Build a high-quality, original voxel sandbox that works in iPad Safari and Windows Chrome/Edge from one codebase. It should be child-friendly, local-first, installable as a PWA, and publishable on GitHub Pages.

## Start here

Read these first:
- `README.md`
- `docs/PROJECT-VISION.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `docs/QUALITY-GATES.md`
- `docs/DEVICE-TESTING.md`

## Working rules

- Inspect the repository and current CI status before editing.
- Make small, reviewable changes; do not replace existing working code without evidence.
- Prefer complete, testable vertical slices over large unfinished feature dumps.
- Keep world data independent of rendering objects.
- Validate all imported save data and version the save schema.
- Keep the iPad touch layout first-class; do not treat it as a desktop afterthought.
- Never include ads, trackers, public chat, third-party account requirements, or external API keys by default.
- Never copy Minecraft code, textures, branding, UI artwork, or other proprietary assets. Create original assets and naming.
- Do not claim that an unimplemented feature exists.
- Do not claim iPad, offline or PWA installation was verified without testing the real platform.
- Do not add cloud save or multiplayer without a separately designed secure backend.

## Definition of done

For every meaningful change:
1. Add or update tests.
2. Run `npm run typecheck`.
3. Run `npm run lint`.
4. Run `npm run test`.
5. Run `npm run build`.
6. Update `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, and `CHANGELOG.md` where appropriate.
7. Summarize files changed, tests actually run, known limitations, and any manual GitHub settings still required.

## Initial next tasks

1. Make the first playable build pass CI.
2. Improve block placement/mining feedback and player collision.
3. Replace the small starter island with a chunk-based world system without regressing iPad performance.
4. Implement proper save slots and inventory persistence.
5. Add Creative mode as a complete loop before starting Survival mechanics.
6. Add Survival, crafting, animals, NPCs, and environmental systems as independently tested milestones.
7. Verify deploy URL and real device behavior after the GitHub Pages workflow is enabled.
