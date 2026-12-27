# Multiplayer design — automatic public quick play

## Product decision

Little Realms offers:
- Solo play, available independently of the multiplayer connection.
- One-click public quick-play rooms for a small group of up to four players.

Quick play deliberately has no account requirement, invitation code, manual room creation, Cloudflare project, or paid subscription. It uses the free shared PeerJS Cloud signaling service to broker browser-to-browser WebRTC connections.

## Player experience

1. A player opens the game and chooses **Hemen çevrimiçi oyna**.
2. The client scans a sequence of app-specific room IDs. If an open room exists, it joins it. If not, the browser claims the first available room ID and hosts a new room.
3. The host browser automatically admits other clients until the room reaches four players.
4. Players receive the shared world snapshot and then exchange movement and block changes through WebRTC.
5. A full room is skipped and the joining player tries the next room slot.
6. The host can view players, kick guests, lock new joins or close the room.

There is a separate **Tek başıma oyna** path that does not connect to PeerJS.

## Network architecture

- GitHub Pages serves the static Vite/Three.js client.
- PeerJS Cloud provides the rendezvous/signaling handshake at its default hosted endpoint.
- Each room is identified by a fixed app-specific PeerJS ID. The first player to claim that ID becomes the browser host for that room.
- PeerJS creates WebRTC data connections. STUN and shared public TURN fallback settings are configured so different home networks can often connect without users changing router settings.
- Gameplay messages normally travel directly over WebRTC; if a TURN route is used, the relay handles that connection's data.
- The browser host owns the room's temporary world snapshot, validates basic player movement and block edits, and relays accepted updates to the other players.
- There are 12 room slots, each limited to four players. This is intended for a small hobby game, not a large public game network.

## Important limits

- Quick-play rooms are public. Any visitor to the game can be paired into any room with available space. Do not treat them as private rooms.
- Display names come from a fixed list. The game has no text chat, voice chat, direct messaging, public profile, email collection or friend search.
- The first visitor's browser tab is the room host. Closing that tab, losing its connection, or leaving ends that room.
- The shared room world is temporary and only exists in the active host browser. It is not a cloud save and is not restored after the host closes.
- PeerJS Cloud is a free shared service, not a dedicated SLA-backed production backend. It may be unavailable, congested or subject to changes outside this project.
- STUN/TURN cannot guarantee a connection through every restrictive firewall, VPN, symmetric NAT or network policy. If the network blocks PeerJS Cloud or TURN, online quick play can fail; solo play remains available.
- The client uses the host browser as the room authority. This is not a hardened competitive game server; a technically capable player could tamper with their client.

## Child-safety defaults

- No text chat, voice chat, direct messages or custom free-text display names.
- Fixed, friendly display names.
- Four players maximum per room.
- Host can kick guests and lock new joins.
- No ads, behavioral analytics, user accounts or open friend search.
- Public quick-play means strangers may appear in the same room. Parents should supervise use; the game must not ask children to share real names, contact details or location.

## Implemented

- PeerJS client integration using the free shared PeerJS Cloud service.
- Automatic scanning across up to 12 public room IDs.
- Host browser election by claiming the first available room ID.
- Automatic admission and four-player cap.
- Basic player presence and movement sync.
- Bounded shared-world transfer in chunks.
- Shared block place/remove updates with basic host-side validation.
- Host lock, kick and close controls.
- Separate solo/offline start option.

## Not yet verified

- Two independent physical devices connecting across different home networks.
- iPadOS Safari ↔ Windows Chrome/Edge interoperability.
- PeerJS Cloud / TURN fallback behavior on restrictive mobile and home networks.
- Recovery when a room host disappears.
- Sustained load and long-session stability.
- Automated end-to-end WebRTC matchmaking and security tests.

## Acceptance tests

- Solo play works when PeerJS Cloud is unavailable.
- Two devices on different home networks can join the same quick-play room.
- A room caps at four players; a full room causes the client to scan the next slot.
- Guest movement and approved block edits are synchronized.
- The host can kick guests and lock/close the room.
- Closing the host tab disconnects the room cleanly.
- No chat, voice, direct messaging, personal profile, ads or analytics are present.
- Physical iPad Safari and Windows Chrome/Edge playtests pass before calling the online mode ready.
