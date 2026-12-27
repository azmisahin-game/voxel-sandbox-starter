# Multiplayer design — invitation-only friend rooms

## Product decision

Little Realms offers:
- Solo creative play with local world and drawing saves.
- Invitation-only browser-hosted rooms for up to four players.

The main menu does not start public random matchmaking. A room owner creates a private invitation link and shares it with the intended group. There are no accounts or paid server requirements.

## Player experience

1. A player opens the game and chooses **Arkadaşlarınla özel oda aç**.
2. The browser claims a random PeerJS room ID and creates a random secret token.
3. The player panel shows an invitation URL and copy button.
4. A friend opens the full URL and chooses **Davet bağlantısıyla katıl**.
5. The joining browser sends the token during the initial WebRTC data-channel handshake. The host rejects clients that do not present the correct token.
6. The host transfers the shared world snapshot and the most recent shared-art strokes.
7. Up to four players, including the host, can explore, build and draw together.
8. The host can view the player list, remove a guest, lock future joins or close the room.

There is a separate **Tek başıma oyna** path that does not connect to PeerJS.

## Network architecture

- GitHub Pages serves the static Vite/Three.js client.
- PeerJS Cloud provides the rendezvous/signaling handshake at its default hosted endpoint.
- Each private room uses a random PeerJS ID and random token.
- The invitation is encoded in the URL fragment. The browser sends the token only in the peer handshake; it is not part of the ordinary page request.
- PeerJS creates WebRTC data connections. STUN and shared public TURN fallbacks help different home networks connect.
- Gameplay messages normally travel directly over WebRTC; if a TURN route is used, the relay handles that connection's data.
- The browser host owns the room's temporary world snapshot, validates basic player movement, block edits and art payloads, and relays accepted updates.
- The shared canvas accepts palette colors only, at most 24 normalized points per stroke, and a maximum of 40 retained strokes.
- New guests receive the latest 40 strokes. A player can remove only their own accepted stroke. Only the host can clear the whole canvas.
- Each room is limited to four players. The browser host is the room authority.

## Important limits

- The invitation link is a bearer secret, not verified friend identity. Anyone who obtains or is forwarded the complete link can join while the room is open. Share it only with intended friends.
- Display names come from a fixed list. The game has no text chat, voice chat, direct messaging, public profile, email collection or friend search.
- The shared canvas is still user-generated content, although it provides no text field or image upload. Use invitation links only with people the group trusts.
- The first player's browser tab is the room host. Closing that tab, losing its connection or leaving ends that room.
- The shared room world and art history are temporary and only exist in the active host browser. They are not a cloud save.
- PeerJS Cloud is a free shared service, not a dedicated SLA-backed production backend. It may be unavailable, congested or subject to changes outside this project.
- STUN/TURN cannot guarantee a connection through every restrictive firewall, VPN, symmetric NAT or network policy. If the network blocks PeerJS Cloud or TURN, online play can fail; solo play remains available.
- The client uses the host browser as room authority. This is not a hardened competitive game server.
- Legacy public quick-play code remains in the multiplayer module but is not exposed from the game menu.

## Child-safety defaults

- No text chat, voice chat, direct messages, image upload or custom free-text display names.
- Fixed, friendly display names.
- Invitation-link access and four players maximum per room.
- Host can remove guests and lock new joins.
- No ads, behavioral analytics, user accounts or open friend search.
- The invitation must be shared carefully because anyone with the link can enter.
- Shared drawing remains limited to an invite-only room and should be used with trusted friends.

## Implemented

- PeerJS client integration using the free shared PeerJS Cloud service.
- Random private room identifiers and secret invitation tokens.
- Invitation URL parsing, copy button and initial token verification.
- Four-player cap.
- Player presence and movement sync.
- Bounded shared-world transfer in chunks.
- Shared block place/remove updates.
- Shared star-shard collection.
- Shared art strokes, 40-stroke snapshot, player-owned undo and host-only clear.
- Host lock, kick and close controls.
- Separate solo world and drawing history.

## Not yet verified

- Two independent physical devices connecting across different home networks.
- iPadOS Safari ↔ Windows Chrome/Edge interoperability.
- PeerJS Cloud / TURN fallback behavior on restrictive mobile and home networks.
- Recovery when a room host disappears.
- Sustained load and long-session stability.
- Automated end-to-end WebRTC invitation and shared-art tests.

## Acceptance tests

- Solo play works when PeerJS Cloud is unavailable.
- Host creates an invite room and copies the link.
- A second browser opens the invite and joins the same room.
- A client without the correct token is rejected.
- A room caps at four players.
- Guest movement, glide, block changes and art strokes synchronize.
- A late-joining guest receives the retained art snapshot.
- A player can undo only their own stroke; only host can clear the canvas.
- The host can kick guests and lock/close the room.
- Closing the host tab disconnects the room cleanly.
- No chat, voice, direct messaging, personal profile, ads or analytics are present.
- Physical iPad Safari and Windows Chrome/Edge playtests pass before calling the online mode ready.
