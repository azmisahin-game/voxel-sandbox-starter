# Security policy

Please report security issues privately to the repository maintainers rather than publishing exploit details in an issue.

## Single-player

The solo game stores world data locally. Imported world files are untrusted input and must be validated and size-limited before use.

## Multiplayer

The private room Worker is implemented in server/src/index.js, but it is not yet deployed to a production account. Before inviting real players, complete the deployment and two-device checks in docs/FREE-MULTIPLAYER-SETUP.md.

Current controls:
- Secure WebSocket endpoint when deployed on the Cloudflare Workers HTTPS origin.
- Random room identifiers are not treated as authorization.
- Owner secret, invitation tokens and one-use connection tickets use cryptographically secure random values; only their SHA-256 hashes are stored.
- Invitations expire after 24 hours and are limited to three uses; connection tickets expire after 60 seconds and are one-use.
- Guests are pending until the owner approves them.
- The server enforces room capacity, safe display-name allow-list, block types, world bounds, movement rate/distance limits, block edit rate limits and message size.
- Host-only approval, kick, lock and close controls.
- Room data expires after 30 days without activity, or 24 hours after the owner closes the room.
- The host resume key is stored in the host browser's local storage on that device; it is a bearer secret and is not synchronized to other devices.
- No public room listing, random matchmaking, chat, voice, direct messages, or user-entered display names.
- The app does not store player IP addresses or request contact details. Cloudflare's platform may process connection metadata as part of providing the service.

Known gaps:
- Automatic guest reconnect/rejoin is not implemented; host manual resume on the same device is implemented.
- Movement validation is a bounded speed check, not authoritative collision/physics.
- There are not yet dedicated automated room security or two-client integration tests.
- Per-invite revocation is not exposed; lock the room or close it to stop new joins.
- Clearing site data on the host device removes the saved resume key; keep a separate world export backup.
- Production deployment and physical iPad/Windows acceptance testing remain outstanding.

Never commit API keys, hosting credentials, signing secrets or invitation tokens. Keep the Cloudflare account on the Free plan. Do not enable or deploy paid infrastructure without explicit owner approval.
