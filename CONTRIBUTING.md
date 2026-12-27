# Contributing

1. Read `AGENTS.md` and the product documents in `docs/`, including `docs/MULTIPLAYER-DESIGN.md` before touching networking.
2. Create a focused branch for one feature or fix.
3. Add tests for new game rules, room authorization, server validation and save-data behavior as applicable.
4. Run `npm install`, `npm run typecheck`, `npm run lint`, `npm run test`, and `npm run build`.
5. Update the roadmap and changelog truthfully.
6. Open a pull request with device/browser testing notes.

Keep solo player data local by default. Do not add analytics or third-party services without explicit product review. Do not deploy a billable server without owner approval. Do not add public chat, stranger matchmaking, copyrighted game assets or confusingly similar branding.
