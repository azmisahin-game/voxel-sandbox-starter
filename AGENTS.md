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
- Do not add multiplayer until the room authentication, invite-token lifecycle, host approval, server-side action validation, rate limits, persistence and abuse controls in `docs/MULTIPLAYER-DESIGN.md` are implemented and tested.
- A private room ID is not an authorization secret. Validate an expiring/revocable invite token and require host approval.
- The server owns shared multiplayer state; never trust clients to submit authoritative positions, inventory or world snapshots.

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
3. Implement a separate Colyseus server with private friend rooms according to `docs/MULTIPLAYER-DESIGN.md`.
4. Ship shared Creative building: 4-player cap, expiring invitations, host approval, movement and block synchronization, reconnect and server persistence.
5. Add Survival, crafting, animals, NPCs, day/night and weather as separate tested milestones.
6. Verify deploy URL and behavior on a real iPad and Windows browser.
