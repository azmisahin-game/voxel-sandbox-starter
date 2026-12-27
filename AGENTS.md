# Agent instructions

You are the engineering agent for Little Realms in `azmisahin-game/voxel-sandbox-starter`.

## Mission

Build a high-quality, original voxel sandbox that works in iPad Safari and Windows Chrome/Edge from one codebase. It should be child-friendly, installable as a PWA, playable offline in solo mode, and support private co-op with trusted friends where their devices share a local network.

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
- Multiplayer must not require a hosted room server, signaling provider, STUN/TURN endpoint or cloud account by default. The current no-service implementation is same-local-network only; never claim it guarantees cross-Internet play.
- Do not add a paid service or external multiplayer provider without an explicit product decision.
- Never copy Minecraft code, textures, branding, UI artwork or other proprietary assets. Create original assets and naming.
- Do not claim that an unimplemented feature exists.
- Do not claim iPad, offline or PWA installation was verified without testing the real platform.
- Preserve invitation pairing, host approval, room capacity, block validation and rate limits when extending direct multiplayer.
- The host is a browser client, not a trusted authoritative server. Treat this as a trusted-friends prototype, not a public competitive game.
- Do not add open text or voice chat; there is intentionally no arbitrary chat protocol.

## Definition of done

For every meaningful change:
1. Add or update tests.
2. Run `npm run typecheck`.
3. Run `npm run lint`.
4. Run `npm run test`.
5. Run `npm run build`.
6. Update `docs/ROADMAP.md`, `docs/QUALITY-GATES.md` and `CHANGELOG.md` where appropriate.
7. Summarize files changed, tests actually run, known limitations and any manual steps still required.

## Next tasks

1. Complete the core world: chunk streaming, collision, robust block targeting, inventory/hotbar and named save slots.
2. Complete a reliable single-player Creative loop.
3. Test same-Wi-Fi direct connections on iPad and Windows, then harden reconnect and world transfer.
4. Add Survival, crafting, animals, NPCs, day/night and weather as separate tested milestones.
5. Only consider cross-Internet multiplayer after an explicit decision about a signaling/relay dependency.
