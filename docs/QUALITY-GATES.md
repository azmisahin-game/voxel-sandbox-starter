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
- [ ] Pırıltı appears near the spawn and opens the correct dialogue when approached.
- [ ] Collecting one of the five star shards updates the counter and hides that shard.
- [ ] Solo shard progress survives reload; multiplayer discoveries appear for every player in the room.
- [ ] Player cannot walk through a tree trunk or a block placed at body height.
- [ ] Third-person camera remains behind the character and responds to mouse/touch orbit.
- [ ] Character legs/arms animate while moving; the wind-cape opens during glide.
- [ ] Holding jump while airborne provides forward glide and slows descent on Windows and iPad touch controls.
- [ ] Ambient/effect audio starts after the user gesture and can be muted.
- [ ] Keyboard movement and mouse camera work on Windows.
- [ ] Touch movement, touch look, jump, mine and place buttons work on a physical iPad.
- [ ] All eight hotbar slots fit on mobile widths.
- [ ] Save then reload restores blocks and player position.
- [ ] Export then import restores the same world.
- [ ] No runtime errors during a ten-minute play session.
- [ ] Canvas size and memory remain stable after orientation changes.
- [ ] PWA launches from the home screen after install.
- [ ] Previously loaded solo app launches offline.

## Private co-op acceptance

- [ ] Solo mode works when PeerJS Cloud is unavailable.
- [ ] Host can create a private room and copy the invitation URL.
- [ ] An invited browser can open the URL and join with its room token.
- [ ] A client without the correct token is rejected.
- [ ] A room holds at most four players total.
- [ ] Each approved player receives a unique palette color within the room.
- [ ] Player movement, gliding poses and block changes synchronize to all room clients.
- [ ] Host can kick guests, lock new joins and close the room.
- [ ] Closing the host tab disconnects the room without corrupting solo saves.
- [ ] No chat, voice, direct messaging, personal profile, ads or analytics are present.
- [ ] Test on physical iPad Safari and Windows Chrome/Edge across separate networks.

Do not mark iPad, offline or multiplayer device checks complete based solely on desktop CI.
