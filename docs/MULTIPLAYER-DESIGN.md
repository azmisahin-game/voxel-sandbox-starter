# Multiplayer design — invitation-only friend rooms

## Product decision

Little Realms offers:
- Solo play, available independently of the multiplayer connection.
- Invitation-only browser-hosted rooms for a small group of up to four players.

The main menu no longer starts public random matchmaking. A room owner creates a private invitation link and shares it with the intended group. There are no accounts or paid server requirements.

## Player experience

1. A player opens the game and chooses **Arkadaşlarınla özel oda aç**.
2. The browser claims a random PeerJS room ID and creates a random secret token.
3. When the room is ready, the player panel shows an invitation URL and a copy button.
4. A friend opens the full URL and chooses **Davet bağlantısıyla katıl**.
5. The joining browser sends the token during the initial WebRTC data-channel handshake. The host rejects clients that do not present the correct token.
6. The host transfers the shared world snapshot. Up to four players, including the host, can explore and build together.
7. The host can view the player list, remove a guest, lock future joins or close the room.

There is a separate **Tek başıma oyna** path that does not connect to PeerJS.

## Network architecture

- GitHub Pages serves the static Vite/Three.js client.
- PeerJS Cloud provides the rendezvous/signaling handshake at its default hosted endpoint.
- Each private room uses a random PeerJS ID and random token rather than a fixed public room slot.
- The invitation is encoded in the URL fragment. The browser sends the token only in the peer handshake; it is not part of the ordinary page request.
- PeerJS creates WebRTC data connections. STUN and shared public TURN fallback settings help different home networks connect without users changing router settings.
- Gameplay messages normally travel directly over WebRTC; if a TURN route is used, the relay handles that connection's data.
- The browser host owns the room's temporary world snapshot, validates basic player movement and block edits, and relays accepted updates to the other players.
- Each room is limited to four players. The host browser is the room authority.

## Important limits

- The invitation link is a bearer secret, not verified friend identity. Anyone who obtains or is forwarded the complete link can join while the room is open. Share it only with intended friends.
- Display names come from a fixed list. The game has no text chat, voice chat, direct messaging, public profile, email collection or friend search.
- The first player's browser tab is the room host. Closing that tab, losing its connection or leaving ends that room.
- The shared room world is temporary and only exists in the active host browser. It is not a cloud save and is not restored after the host closes.
- PeerJS Cloud is a free shared service, not a dedicated SLA-backed production backend. It may be unavailable, congested or subject to changes outside this project.
- STUN/TURN cannot guarantee a connection through every restrictive firewall, VPN, symmetric NAT or network policy. If the network blocks PeerJS Cloud or TURN, online play can fail; solo play remains available.
- The client uses the host browser as the room authority. This is not a hardened competitive game server; a technically capable player could tamper with their client.
- Legacy public quick-play code remains in the multiplayer module but is not exposed by the current game menu.

## Child-safety defaults

- No text chat, voice chat, direct messages or custom free-text display names.
- Fixed, friendly display names.
- Invitation-link access and four players maximum per room.
- Host can remove guests and lock new joins.
- No ads, behavioral analytics, user accounts or open friend search.
- The invitation must be shared carefully because anyone with the link can enter.

## Implemented

- PeerJS client integration using the free shared PeerJS Cloud service.
- Random private room identifiers and secret invitation tokens.
- Invitation URL parsing, copy button and initial token verification.
- Automatic room admission for players with the correct link.
- Four-player cap.
- Basic player presence and movement sync.
- Bounded shared-world transfer in chunks.
- Shared block place/remove updates with basic host-side validation.
- Host lock, kick and close controls.
- Separate solo start option.

## Not yet verified

- Two independent physical devices connecting across different home networks.
- iPadOS Safari ↔ Windows Chrome/Edge interoperability.
- PeerJS Cloud / TURN fallback behavior on restrictive mobile and home networks.
- Recovery when a room host disappears.
- Sustained load and long-session stability.
- Automated end-to-end WebRTC invitation and security tests.

## Acceptance tests

- Solo play works when PeerJS Cloud is unavailable.
- Host creates an invite room and copies the link.
- A second browser opens the invite and joins the same room.
- A client without the correct token is rejected.
- A room caps at four players.
- Guest movement, glide state and approved block edits are synchronized.
- The host can kick guests and lock/close the room.
- Closing the host tab disconnects the room cleanly.
- No chat, voice, direct messaging, personal profile, ads or analytics are present.
- Physical iPad Safari and Windows Chrome/Edge playtests pass before calling the online mode ready.
