# Agent instructions

You are the engineering agent for Little Realms in `azmisahin-game/voxel-sandbox-starter`.

## Mission

Build a high-quality, original voxel sandbox that works in iPad Safari and Windows Chrome/Edge from one codebase. It should be child-friendly, installable as a PWA, playable offline in solo mode, and support private co-op with trusted friends when the multiplayer server is deployed.

## Start here

Read these first:
- `README.md`
- `docs/PROJECT-VISION.md`
- `docs/ARCHITECTURE.md`
- `docs/ROADMAP.md`
- `docs/QUALITY-GATES.md`
- `docs/DEVICE-TESTING.md`
- `docs/MULTIPLAYER-DESIGN.md`

## Working rules

- Inspect the repository and current CI status before editing.
- Make small, reviewable changes; do not replace existing working code without evidence.
- Prefer complete, testable vertical slices over large unfinished feature dumps.
- Keep world data independent of rendering objects.
- Validate all imported save data and version the save schema.
- Keep the iPad touch layout first-class; do not treat it as a desktop afterthought.
- Never include ads, trackers, public chat, voice chat, stranger matchmaking, third-party account requirements, or external API keys by default.
- Never copy Minecraft code, textures, branding, UI artwork, or other proprietary assets. Create original assets and naming.
- Do not claim that an unimplemented feature exists.
- Do not claim iPad, offline or PWA installation was verified without testing the real platform.
- Never deploy a billable multiplayer host or enable a paid service without explicit owner approval.
- Do not expose server secrets in the Vite client bundle.
- Preserve the invitation, one-time ticket, host approval, room capacity, block validation, rate limits and room-data retention controls in `docs/MULTIPLAYER-DESIGN.md` when extending multiplayer.
- A private room ID is not an authorization secret. Validate the expiring, limited-use invite token and require host approval.
- Validate all client movement and block actions on the room service. Movement is currently only bounded/rate-checked, not full authoritative physics; do not claim otherwise. Inventory/crafting authority is not implemented.

## Definition of done

For every meaningful change:
1. Add or update tests.
2. Run `npm run typecheck`.
3. Run `npm run lint`.
4. Run `npm run test`.
5. Run `npm run build`.
6. Update `docs/ROADMAP.md`, `docs/QUALITY-GATES.md`, and `CHANGELOG.md` where appropriate.
7. Summarize files changed, tests actually run, known limitations, and any manual GitHub settings still required.

## Next tasks

1. Complete the core world: chunk streaming, collision, robust block targeting, inventory/hotbar, named save slots.
2. Complete a reliable single-player Creative loop.
3. Deploy the Cloudflare Worker on the Free plan and connect its URL to the GitHub Pages build.
4. Run two-client room, invite/approval, movement and shared-block tests on Windows and iPad.
5. Add reconnect, stronger server-side movement/physics validation and automated room security tests.
6. Add Survival, crafting, animals, NPCs, day/night and weather as separate tested milestones.
