# Changelog

All notable project changes will be recorded here.

## [0.1.0] - Unreleased

- Initial Vite, TypeScript and Three.js foundation.
- Starter procedural island with instanced voxel blocks.
- Keyboard/mouse and touch input foundation.
- Basic block mining and placement.
- Local world save/load and JSON backup import/export.
- PWA shell, GitHub Actions CI and GitHub Pages deployment workflow.
- Initial automated tests and device test plan.
- Added a private-room Cloudflare Worker using SQLite-backed Durable Objects on the free-tier path.
- Added invite-token hashing/expiry, one-use connection tickets, host approval, room controls, shared block edits and basic player presence.
- Added client UI for creating private rooms and joining invitation links; online play remains unavailable until the Worker is deployed and verified.
- Documented no-cost deployment, quota limits, room-data retention and outstanding device/security tests.
