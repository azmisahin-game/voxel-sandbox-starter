# Quality gates

A change is ready to merge only when the applicable checks pass.

## Automated checks

- `npm install`
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`

## Manual single-player acceptance

- [ ] Start screen opens and the user can enter the Creative preview.
- [ ] Keyboard movement and mouse look work on Windows.
- [ ] Touch movement, touch look, jump, mine and place buttons work on a physical iPad.
- [ ] UI controls do not trigger accidental page zoom or scroll.
- [ ] Block placement and removal update the visible world.
- [ ] Save then reload restores blocks and player position.
- [ ] Export then import restores the same world.
- [ ] No runtime errors during a ten-minute play session.
- [ ] Canvas size and memory remain stable after orientation changes.
- [ ] PWA launches from the home screen after install.
- [ ] Previously loaded app launches offline (after a successful online load).

## Multiplayer acceptance (before public deployment)

- [ ] Solo play still works when the multiplayer server is unavailable.
- [ ] A private room is absent from public room listings.
- [ ] A room ID without an unexpired invite token is rejected.
- [ ] Expired, revoked and over-used invitations are rejected.
- [ ] Guest is read-only until the host approves them.
- [ ] Four-player room cap is enforced by the server.
- [ ] Server validates movement, action distance, map bounds and block edits.
- [ ] Player movement and accepted block edits synchronize to all room clients.
- [ ] Message-rate and payload-size limits are enforced.
- [ ] Host can kick, lock and close the room.
- [ ] Reconnect restores only the correct player's session.
- [ ] World state survives room/server restart according to the persistence policy.
- [ ] No public chat, voice chat or stranger matchmaking is present.
- [ ] Two-client integration tests pass and the room is play-tested on iPad Safari and Windows.

Do not mark the iPad, offline or multiplayer device checks complete based solely on desktop CI.
