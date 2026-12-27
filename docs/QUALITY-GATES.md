# Quality gates

A change is ready to merge only when the applicable checks pass.

## Automated checks

- `npm install`
- `npm run typecheck`
- `npm run lint`
- `npm run test`
- `npm run build`

## Manual acceptance

- [ ] Start screen opens and the user can enter the creative preview.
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

Do not mark the iPad or offline checks complete based solely on desktop CI.
