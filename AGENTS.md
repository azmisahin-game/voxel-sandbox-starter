# Agent instructions

You are the engineering agent for Little Realms in `azmisahin-game/voxel-sandbox-starter`.

## Mission

Build a high-quality, original voxel sandbox that works in iPad Safari and Windows Chrome/Edge from one codebase. It should be child-friendly, installable as a PWA, playable offline in solo mode, and support low-friction online play with small groups.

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
- Never include ads, trackers, chat, voice chat, user accounts, personal-data collection or third-party analytics by default.
- Public quick play is explicitly open matchmaking. Make the risk of meeting strangers clear in the UI and docs.
- Keep fixed safe display names, no text/voice chat, four-player room limits and host kick/lock controls.
- Do not add user-generated chat, voice, public profiles or personal info collection.
- Do not copy Minecraft code, textures, branding, UI artwork or other proprietary assets. Create original assets and naming.
- Do not claim that an unimplemented feature exists.
- Do not claim iPad, offline or PWA installation was verified without testing the real platform.
- PeerJS Cloud and its public ICE endpoints are external dependencies. Do not describe the system as dependency-free or guaranteed.
- The room host is a browser client, not a hardened authoritative server. Do not claim competitive security or host migration.

## Definition of done

For every meaningful change:
1. Add or update tests.
2. Run `npm run typecheck`.
3. Run `npm run lint`.
4. Run `npm run test`.
5. Run `npm run build`.
6. Update the roadmap and changelog truthfully.
7. Summarize files changed, tests actually run, known limitations and any manual steps still required.

## Next tasks

1. Complete the core world: chunk streaming, collision, robust block targeting, inventory/hotbar and named save slots.
2. Complete a reliable single-player Creative loop.
3. Test public quick play on physical iPad Safari and Windows Chrome/Edge across separate home networks.
4. Add host-loss recovery and robust network reconnect.
5. Add Survival, crafting, animals, NPCs, day/night and weather as separate tested milestones.
