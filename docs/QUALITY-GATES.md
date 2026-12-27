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

## Public quick-play acceptance

- [ ] Solo mode works when PeerJS Cloud is unavailable.
- [ ] Entering quick play automatically claims or joins a public room without invite codes.
- [ ] Two devices on separate home networks can join the same quick-play room.
- [ ] A room caps at four players; a full room causes the client to try the next slot.
- [ ] Player movement and block changes synchronize to all room clients.
- [ ] Host can kick guests, lock new joins and close a room.
- [ ] Closing the host tab disconnects the room without corrupting solo saves.
- [ ] No chat, voice, direct messaging, personal profile, ads or analytics are present.
- [ ] Test on physical iPad Safari and Windows Chrome/Edge.

Do not mark iPad, offline or multiplayer device checks complete based solely on desktop CI.
