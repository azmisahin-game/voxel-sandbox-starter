# Quality gates

A change is ready to merge only when the applicable checks pass.

## Automated checks

- `npm install`
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`

## Manual single-player acceptance

- [ ] Start screen opens and the user can enter Creative mode.
- [ ] Meadow, sun-dune and frost-peak regions are visibly distinct.
- [ ] The lagoon, crystal landmark, ruins, clouds and day/night cycle render correctly.
- [ ] Wildlife sits on the terrain and animates without obvious clipping.
- [ ] Pırıltı appears near spawn and opens the correct dialogue when approached.
- [ ] Collecting a star shard updates the counter and hides that shard.
- [ ] Solo shard progress and solo drawing history survive reload.
- [ ] All twelve block types can be selected and placed, including transparent glass and glowstone.
- [ ] Twelve-slot hotbar remains usable on narrow touch screens.
- [ ] Player cannot walk through a tree trunk or a block placed at body height.
- [ ] Third-person camera follows behind the character and responds to mouse/touch orbit.
- [ ] Outfit palette and hairstyle choices persist after reload.
- [ ] Different players in a room receive distinct outfit palettes.
- [ ] Character legs/arms animate while moving; the wind cape opens during glide.
- [ ] Holding jump while airborne provides forward glide and slows descent.
- [ ] Ambient/effect audio starts after a user gesture and can be muted.
- [ ] Shared drawing studio opens without moving the player; palette, eraser, undo and PNG export work.
- [ ] Canvas redraws correctly after the panel opens and after device orientation changes.
- [ ] Keyboard movement and mouse camera work on Windows.
- [ ] Touch movement, touch look, jump, mine and place buttons work on a physical iPad.
- [ ] Save then reload restores blocks and player position.
- [ ] Export then import restores the same world.
- [ ] No runtime errors during a ten-minute play session.
- [ ] Canvas size and memory remain stable after orientation changes.
- [ ] PWA launches from the home screen after install.
- [ ] Previously loaded solo app launches offline.

## Private co-op acceptance

- [ ] Host creates a private room and copies the invitation URL.
- [ ] An invited browser opens the URL and joins with its room token.
- [ ] A client without the correct token is rejected.
- [ ] A room holds at most four players total.
- [ ] Each approved player receives a distinct room palette.
- [ ] Player movement, gliding, blocks and shared drawing strokes synchronize to all room clients.
- [ ] A joining guest receives the last 40 drawing strokes.
- [ ] A player can undo only their own drawing stroke.
- [ ] Only the host can clear the shared canvas.
- [ ] Host can kick guests, lock new joins and close the room.
- [ ] Closing the host tab disconnects the room without corrupting solo saves.
- [ ] No chat, voice, direct messaging, personal profile, ads or analytics are present.
- [ ] Test on physical iPad Safari and Windows Chrome/Edge across separate networks.

Do not mark iPad, offline or multiplayer device checks complete based solely on desktop CI.


## Rapier character-physics acceptance

- [ ] Rapier initializes locally; its WASM runtime does not require a third-party CDN request.
- [ ] The player capsule stays grounded on generated terrain while walking.
- [ ] The capsule slides along walls instead of losing an entire frame of movement.
- [ ] Tree trunks, canopies, placed blocks and ceilings block the full capsule.
- [ ] A grounded player can step up a single block; an airborne player cannot teleport onto it.
- [ ] Jump, fall, landing and glide preserve floor contact and ceiling clearance.
- [ ] Placed, removed, imported and remotely edited blocks update only affected collider columns when possible.
- [ ] Keyboard and touch controls retain the same action mapping.
- [ ] Physical Android, iPad and Windows acceptance is completed before calling movement production-ready.
