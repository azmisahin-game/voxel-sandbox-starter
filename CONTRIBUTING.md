# Contributing

1. Read `AGENTS.md` and the product documents in `docs/`, including `docs/MULTIPLAYER-DESIGN.md` before touching networking.
2. Create a focused branch for one feature or fix.
3. Add tests for new game rules, room assignment, peer validation and save-data behavior as applicable.
4. Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test` and `npm run build`.
5. Update the roadmap and changelog truthfully.
6. Open a pull request with device/browser testing notes.

Keep solo player data local by default. Do not add analytics, chat, voice, account collection or third-party tracking. Public quick play must remain clearly disclosed as public matchmaking. Do not add copyrighted game assets or confusingly similar branding.
