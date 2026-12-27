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

## Direct multiplayer acceptance

- [ ] Solo play works even when no friend is connected.
- [ ] Client makes no request to a multiplayer server, signaling service, STUN or TURN endpoint.
- [ ] Two devices on the same Wi-Fi can exchange an invite link and answer code.
- [ ] Guest cannot move or edit blocks until the host approves.
- [ ] Four-player room cap is enforced.
- [ ] Player movement and accepted block edits appear on the other connected devices.
- [ ] Host can kick a guest, lock new joins and close the room.
- [ ] Closing or refreshing the host tab ends the room cleanly.
- [ ] No public chat, voice chat, public rooms or stranger matchmaking is present.
- [ ] Two-client integration tests pass and the room is play-tested on iPad Safari and Windows.

Do not mark iPad, offline or multiplayer device checks complete based solely on desktop CI.
