# Security policy

Please report security issues privately to the repository maintainers rather than publishing exploit details in an issue.

## Single-player

The solo game stores world data locally. Imported world files are untrusted input and must be validated and size-limited before use.

## Direct multiplayer

The friends mode uses browser WebRTC data channels. It does not contact an application room server, signaling server, STUN service or TURN relay.

Current controls:
- WebRTC data channels use the browser's DTLS encryption.
- Invite offers and answer codes are temporary connection descriptions; do not post them publicly.
- The host approves each guest before allowing movement or block edits.
- Display names come from a fixed allow-list.
- The room is limited to four players.
- The host validates basic world bounds, movement rate/distance and block edit bounds before relaying guest actions.
- There is no public room directory, random matchmaking, chat, voice or direct messaging.
- The room exists in the host browser's memory; closing or refreshing the host tab ends it.

Known limitations:
- This is a trusted-friends prototype, not a secure authoritative public game server. The host is a browser client and a technically skilled participant could modify their own client.
- Direct connectivity is intended for the same Wi-Fi network. Guest Wi-Fi isolation, VPNs, router rules and browser behavior may prevent a connection.
- Cross-Internet play is not guaranteed and deliberately has no STUN/TURN fallback.
- Automatic reconnect, reconnect after refresh, large-world chunk transfer and physical-device security testing are not complete.
- Host approval reduces accidental entry but cannot verify a real-world identity.

Never commit API keys, service credentials, invite links or connection codes. Do not add ads, trackers, public chat, stranger matchmaking or external networking providers without an explicit product decision.
