# Security policy

Please report security issues privately to the repository maintainers rather than publishing exploit details in an issue.

## Single-player

The solo game stores world data locally. Imported world files are untrusted input and must be validated and size-limited before use.

## Multiplayer (planned)

The multiplayer service is not deployed yet. Before deployment it must implement the controls in [docs/MULTIPLAYER-DESIGN.md](docs/MULTIPLAYER-DESIGN.md), including:

- Secure WebSocket transport (WSS).
- Expiring, revocable invitation tokens; room IDs alone are not authorization.
- Host approval for every new guest.
- Server-authoritative movement, block edits and inventory.
- Rate limits, bounds checks, payload-size limits and room capacity enforcement.
- Minimal data collection and documented world deletion/retention.
- No public lobby, stranger matchmaking, text/voice chat or third-party tracking by default.

Never commit API keys, hosting credentials, signing secrets or invitation tokens. Never deploy paid infrastructure without explicit owner approval.
