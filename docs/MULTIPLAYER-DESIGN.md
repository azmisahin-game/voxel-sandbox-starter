# Multiplayer design — Friends-only co-op

## Product decision

Little Realms will support both:
- Solo play that remains fully usable without a network connection.
- Private cooperative play where a small group builds and explores one shared world.

The first multiplayer release is **Creative co-op**, not public matchmaking. Survival co-op follows after inventory, crafting, tools and world persistence have stable server-side rules.

## Player experience

1. The world owner chooses **Play with friends** from the world menu.
2. The server creates a private room and returns a shareable invitation.
3. Each invited friend opens the link on iPad Safari or Windows Chrome/Edge.
4. The guest enters a short, child-safe display name selected from a built-in list.
5. The room owner approves the waiting guest.
6. Everyone sees the same players and shared block changes.
7. The owner can lock the room, remove a guest, or close the session.

Initial cap: **4 players total** (the owner plus up to three friends). A room can be locked at any time. No public room browser, random matchmaking, text chat, voice chat, direct messages, or open friend search.

## Recommended networking architecture

Use **Colyseus with its TypeScript SDK** as the real-time multiplayer layer.

- GitHub Pages remains the static client host. It is not the game server.
- A separate Node.js/Colyseus process hosts authoritative private rooms over secure WebSockets (WSS).
- The client uses `@colyseus/sdk` and connects through a public `VITE_MULTIPLAYER_URL` build-time setting.
- The server, not a browser client, owns shared room state and validates player movement, block placement/removal, permissions, rate limits and world edits.
- Clients send small intentions (move, jump, break block, place block); they must not be trusted to submit arbitrary player positions, inventory, or complete world snapshots.
- The room server broadcasts validated state changes to everyone in that room.
- A server-side persistence adapter stores owner worlds and saves snapshots. Local IndexedDB and JSON export remain available as offline backup and transfer options.

Colyseus is a good fit because its room model isolates groups, it synchronizes shared state, and it provides private/locked room and join-by-ID flows. See the official links in the references section.

## Invitation security

A Colyseus private room is hidden from public matchmaking, but a room ID by itself is not a secret: anyone who obtains it may attempt to join by ID. Therefore **private visibility is not sufficient authorization**.

The implementation must:
- Generate invitation tokens using a cryptographically secure random source on the server.
- Bind each invitation to one room, with expiry, limited use count and revocation.
- Store only a hash of each invite token server-side.
- Validate the invite token during the room join authentication hook.
- Put every new guest in a pending/visitor state until the owner approves them.
- Keep guests unable to move, edit blocks or change settings before approval.
- Rate-limit invite validation and join attempts.
- Enforce `maxClients: 4` and explicit host-only controls on the server.
- Provide explicit leave, kick, lock and close-room actions.
- Use short reconnect windows and per-session reconnect credentials; never treat a room ID as a reconnect credential.
- Avoid logging invite tokens, player IP addresses, or personal details.

The room owner is the authority for approvals and moderation within that session. A parent can supervise by creating/hosting the room. Do not add public chat or user-generated names in the first multiplayer release.

## Child-safety defaults

- No public lobbies or room discovery.
- No random pairing with strangers.
- No text, voice or direct messaging.
- Display names come from a curated list of harmless names; no real names, email, phone or age are requested.
- Use a small set of preset emotes only if social expression is needed.
- Owner approval is required for each new guest.
- The owner can remove a player and lock the room immediately.
- No ads, behavioral tracking or third-party analytics.
- Keep network data minimal and document retention/deletion.

These are product safeguards, not a guarantee that an invite link cannot be shared. The host approval step remains mandatory.

## Phased delivery

### Multiplayer M1 — private Creative room
- Server skeleton and local development instructions.
- Create a private room, issue expiring invite, join by invite.
- Pending guest approval, owner/kick/lock/close controls.
- Four-player presence, display names from a fixed safe list.
- Server-validated player movement with interpolation.
- Disconnect/reconnect and room-full handling.
- Automated two-client room tests.

### Multiplayer M2 — shared building
- Server-validated block break/place messages.
- Shared world updates and deterministic edit ordering.
- Save the shared world on the server for the owner.
- Guest permissions and graceful host departure.
- Abuse controls: message rate, map bounds, action distance and payload sizes.

### Multiplayer M3 — cooperative Survival
- Server-owned inventory, tools, crafting, resources, health and world progression.
- Server-side NPC/animal state where needed.
- Save/restore and migration tests for all shared state.

## Hosting and cost decision

The Colyseus framework is open-source (MIT) and can be self-hosted on a Node.js server. Colyseus Cloud is an optional managed service; its published pricing currently starts at **US$15/month per location** and it has no free tier. Do not create a paid service, add a payment method, or deploy a billable server without the repository owner explicitly choosing that option.

The first implementation milestone should run locally and use a configurable server URL. Choose the production host only after the room tests and a basic iPad/Windows playtest pass.

## Acceptance tests

- A solo world still works with the multiplayer server unreachable.
- A private room does not appear in public room listings.
- A room ID without a valid invitation token cannot join.
- An expired, revoked or over-used invite is rejected.
- A guest remains read-only until the owner approves.
- A fifth player is rejected.
- One player's accepted movement and block edits appear for the others.
- Invalid, out-of-range and over-rate-limit actions are rejected server-side.
- Owner can kick a guest, lock the room and close the room.
- Reconnect restores only the correct player's seat.
- Owner's world can be restored after the room process restarts.
- No chat, voice, public lobby, or third-party account system is present.
- Test both iPadOS Safari and Windows Chrome/Edge with at least two real clients.

## Official references

- [Colyseus overview](https://docs.colyseus.io/)
- [Rooms and shared state](https://docs.colyseus.io/room)
- [Private, locked and unlisted room visibility](https://docs.colyseus.io/matchmaker/visibility)
- [Room join authentication](https://docs.colyseus.io/auth/room)
- [TypeScript client SDK](https://docs.colyseus.io/sdk)
- [Deployment guide](https://docs.colyseus.io/deployment)
- [Colyseus Cloud pricing](https://colyseus.io/pricing/)
