# Multiplayer design — serverless local co-op

## Product decision

Little Realms has two independent play paths:
- Solo play, available offline after the app shell has been cached, with local saves.
- Private Creative co-op over a local network, using direct browser-to-browser WebRTC data channels.

The co-op path deliberately does not use a hosted game server, signaling server, STUN/TURN infrastructure, account, paid service or third-party multiplayer SDK.

## Player experience

1. The host and friends connect their iPad/Windows devices to the same Wi-Fi network.
2. The host enters a world and chooses **Arkadaşlar → Özel oda oluştur**.
3. The host sends the generated invitation link to a friend.
4. The friend opens the link in the game and chooses **Davet bağlantısıyla katıl**.
5. The friend's browser creates a connection response code. The friend copies that code and sends it back to the host.
6. The host pastes the response code into the room panel and chooses **Arkadaşımı odaya bağla**.
7. After the direct connection opens, the friend appears in the pending list. The host approves them before they can move or edit blocks.
8. Up to three friends can join the four-person room. The host can lock new joins, remove a guest or close the room.

This first direct-connection version uses a manual offer/answer exchange because no external signaling service is available. It is functional only when the network allows peer devices to communicate directly.

## Network architecture

- GitHub Pages serves the static client. It is used only to download the game app, not to relay multiplayer traffic.
- `src/game/multiplayer.ts` creates one `RTCPeerConnection` per invited guest.
- Every peer connection is configured with an empty ICE server list. There is no STUN discovery and no TURN relay.
- The host creates a data channel and shares its SDP offer in the invite link.
- A guest creates an SDP answer. The host applies that answer after the guest sends the response code back.
- All gameplay messages move directly between the host browser and guest browsers over the WebRTC data channel.
- The host is the room coordinator. It tracks player presence, controls approval, validates bounded movement and checks block edits before relaying them to other approved peers.
- The host's browser must remain open and online. The room does not survive the host tab closing, refreshing or losing its connection.
- Solo IndexedDB saves remain separate. The shared room is currently held in the host client memory and is not a cloud save.

## Important limitation: same Wi-Fi only

Without a signaling service and without STUN/TURN, peers cannot reliably discover or relay connections across separate home networks. The no-service mode is therefore intended for devices on the same local Wi-Fi network. Some routers isolate wireless clients; guest Wi-Fi, VPNs, school networks and access-point isolation can also prevent direct peer traffic.

Do not describe this mode as global online multiplayer. A future cross-Internet mode would require at least a rendezvous/signaling path, and some networks also require a TURN relay. Those services are not part of this no-dependency build.

## Child-safety defaults

- No public room browser or random matchmaking.
- No text chat, voice chat or direct messages.
- Display names are selected from a fixed, child-safe list.
- Host approval is required before a guest can move or build.
- The host can remove guests, lock new joins or close the room.
- No ads, behavioral analytics or player accounts are part of the app.
- The app does not intentionally collect contact details or location data.

An invite can be forwarded, so host approval is still important. These are privacy-minded defaults, not a guarantee that every person using an invite is known to the host.

## Current implementation status

Implemented in code:
- Direct WebRTC host and guest connections without external ICE servers.
- Invitation link containing the host offer.
- Guest response code and host acceptance UI.
- Four-player room cap.
- Safe display-name list and host approval.
- Basic player presence and position updates.
- Shared block placement/removal messages.
- Host lock, kick and close controls.
- No chat, voice, public lobbies or random matchmaking.

Not yet verified:
- Two-browser connection over a real home Wi-Fi network.
- iPad Safari ↔ Windows Chrome/Edge interoperability.
- Home router behavior and Wi-Fi client isolation handling.
- Reconnection after a guest browser refresh.
- Large-world transfer and long-session stability.
- Dedicated automated WebRTC integration/security tests.

## Acceptance tests

- Solo play remains usable when no peer connection is made.
- No external multiplayer endpoint is contacted by the client.
- Two devices on the same Wi-Fi can exchange an invite and answer code.
- A guest cannot move or edit before host approval.
- A fifth player is rejected.
- Approved players see each other's presence and accepted block edits.
- The host can kick a guest, lock the room and close the room.
- Closing or refreshing the host tab ends the room.
- No chat, voice, public lobby, stranger matchmaking or third-party tracking is present.
- Test on a physical iPad and Windows browser before everyday use.
