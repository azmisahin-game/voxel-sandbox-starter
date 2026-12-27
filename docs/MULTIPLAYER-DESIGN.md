# Multiplayer design — private friends-only co-op

## Product decision

Little Realms supports two independent play paths:
- Solo play, which remains available offline and stores saves locally.
- Private Creative co-op, where a small invited group builds in one shared world.

Survival co-op will follow only after inventory, crafting, tools, resources and progression have stable server-side rules.

## Player experience

1. The world owner enters their world and chooses **Arkadaşlar → Özel oda oluştur**.
2. The room service stores a copy of the current block world and returns a private invitation link.
3. The owner sends that link directly to up to three friends.
4. A friend opens the link on iPad Safari or Windows Chrome/Edge and chooses **Davet bağlantısıyla katıl**.
5. The friend waits in the room's pending list.
6. The owner approves the friend. Only then can that player move in the shared world or edit blocks.
7. Everyone sees the approved players and shared block changes.
8. The owner can lock new joins, remove a guest, or close the room.

The room limit is **four players total**: the owner and up to three friends. There is no public room browser, random matchmaking, text chat, voice chat, direct messaging, open friend search, or stranger pairing.

## Implemented architecture

The current implementation uses Cloudflare Workers and SQLite-backed Durable Objects rather than a paid game-server service.

- GitHub Pages serves the static Vite/Three.js game client.
- A separate Cloudflare Worker exposes the room API and WebSocket endpoint.
- Each room has its own Durable Object instance and stores the shared seed, block world, membership, invitation hashes and short-lived connection-ticket hashes.
- The client connects only when a player chooses co-op. The multiplayer base URL is supplied at build time through VITE_MULTIPLAYER_URL.
- WebSockets use Cloudflare's Hibernation API so idle sockets do not keep the Durable Object continuously active.
- Player positions are carried in hibernation-safe WebSocket attachments and broadcast to room members. The server checks allowed world bounds, update rate and maximum movement distance. This is a bounded movement check, not a complete authoritative physics simulation.
- Block place/remove actions are validated by the room service, persisted to the room object and broadcast to approved players.
- Solo IndexedDB saves and JSON export/import remain separate and continue to work when the room service is unavailable.

The Worker source is server/src/index.js and its deployment configuration is wrangler.jsonc. The manual no-cost setup is in FREE-MULTIPLAYER-SETUP.md.

## Invitation and room security

- Room IDs are random identifiers and are not treated as passwords.
- The owner secret, invite token and one-time connection tickets are generated with cryptographically secure randomness.
- Only SHA-256 hashes of the owner secret, invite tokens and connection tickets are stored in room state.
- An invitation expires after 24 hours and can be used up to three times.
- A connection ticket expires after 60 seconds and can be used once.
- The server checks the invitation before creating a pending guest seat.
- A guest remains pending and cannot move or edit until the owner approves.
- The server enforces four active seats, a fixed safe display-name list, room bounds, block types, edit rate limits and message-size limits.
- Only the host can approve, kick, lock or close the room.
- A room can be locked or closed. There is not yet a separate per-link revocation button.
- A room is automatically deleted after 30 days without activity. If the owner closes it, stored room data is deleted after a 24-hour grace period.
- The host can manually resume the same room on the same browser/device. A host bearer key is stored in that device's local storage; guest auto-reconnect is not implemented yet.
- The application does not request real names, email addresses, phone numbers, ages or location data. It does not implement chat or analytics.

An invitation link can still be forwarded by its recipient, so the owner's approval remains mandatory. These safeguards reduce exposure but do not guarantee that an invitation stays private.

## Child-safety defaults

- No public lobbies or room discovery.
- No random pairing with strangers.
- No text, voice or direct messaging.
- Display names are selected from a curated list; user-entered names are not accepted by the room service.
- Owner approval is required for each guest.
- The owner can remove a guest, lock future joins or close the room.
- No ads, behavioral tracking or third-party analytics are part of the game.
- Room data has a defined expiry, and no application-level IP-address storage is implemented.

## Current implementation status

The first room-service and client integration is written, but the service has **not yet been deployed to the owner's Cloudflare account**. The online feature is therefore not live until the Free-plan setup steps have been completed and a two-device test has passed.

Implemented in code:
- Private room creation with a four-player cap.
- Hashed, expiring and limited-use invitation tokens.
- One-time connection tickets.
- Pending guests and host approval.
- Host lock, kick and close controls.
- Shared world snapshot, server-validated block edits and basic player position updates.
- 30-day inactivity-based room retention and 24-hour deletion after host close.
- Same-device host resume using a locally stored owner key.
- A fixed, child-safe display-name list and no chat protocol.

Not yet verified:
- Cloudflare deployment and production URL configuration.
- Two independent browser clients connecting over WSS.
- Real iPad Safari and Windows Chrome/Edge playtesting.
- Automatic guest reconnect/rejoin after network loss.
- Dedicated automated security and room integration tests.
- Server-authoritative collision/physics and anti-cheat beyond movement bounds/rate checks.

## Hosting and cost decision

The intended deployment is Cloudflare Workers Free with SQLite-backed Durable Objects. No paid hosting, managed game-server subscription, custom domain or billing plan is required by the design. GitHub Pages remains the static client host.

Free service quotas are finite. Exceeding a free Durable Objects limit can cause room operations to fail until the daily limit resets. Do not upgrade or add a paid plan to work around a limit without an explicit cost decision by the owner.

See FREE-MULTIPLAYER-SETUP.md for the current free-tier limits and the one-time deployment procedure.

## Acceptance tests

- Solo play remains usable with the Worker unavailable.
- A room ID alone cannot be used to join.
- An expired, over-used or invalid invite is rejected.
- A pending guest cannot move or edit blocks.
- Host approval enables a guest.
- A fifth player is rejected.
- Accepted player movement and block changes appear for the other approved players.
- Invalid block types, out-of-bounds edits and over-rate-limit actions are rejected.
- The owner can kick a guest, lock the room and close the room.
- Closed rooms and rooms inactive for 30 days are eventually deleted.
- The host can resume the same room from the original browser/device.
- No chat, voice, public lobby, open matchmaking or third-party tracking is present.
- Test on iPadOS Safari and Windows Chrome/Edge with at least two real clients.
