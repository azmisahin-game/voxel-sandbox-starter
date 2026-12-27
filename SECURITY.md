# Security policy

Please report security issues privately to the repository maintainers rather than publishing exploit details in an issue.

## Single-player

The solo game stores world data locally. Imported world files are untrusted input and must be validated and size-limited before use.

## Public quick play

The game uses PeerJS Cloud for free signaling and WebRTC data channels for gameplay. Rooms are public quick-play rooms, each with up to four people.

Current safeguards:
- No player accounts, email, contact details or location requests.
- Display names are selected from a fixed allow-list.
- No text chat, voice chat, direct messaging or free-form profile fields.
- Room host can kick guests and lock/close the room.
- The host browser bounds movement, checks block types/coordinates and rate-limits guest block edits.
- Basic message type and payload-size validation.
- WebRTC data channels use DTLS encryption.
- No ads, behavioral analytics or third-party tracking code is included.

Known limitations:
- Public rooms can include strangers; host approval is not part of the quick-play flow.
- The host is a browser client, not a secure authoritative server. A determined player can modify their own client.
- The host tab owns the room. Closing the tab or losing the host connection ends the room and drops guests.
- PeerJS Cloud and public STUN/TURN endpoints are shared third-party infrastructure. Their availability and connectivity are not guaranteed.
- Some restrictive networks, VPNs or symmetric NAT configurations may still prevent peer-to-peer or TURN connectivity.
- The shared room world is temporary and is not a cloud save.
- Automatic host migration, reconnect after room-host loss, and dedicated abuse moderation are not implemented.

Do not use public quick play to share personal details. Children should use the online mode with appropriate adult supervision. Never add chat, voice, user-generated display names, public profiles, analytics, or account collection without explicit review.
