# Free private multiplayer setup

The private-room code is in this repository. The game client still works offline in solo mode. The multiplayer server is a separate Cloudflare Worker with SQLite-backed Durable Objects; it is not a paid Colyseus service.

## Cost rule

Use the **Cloudflare Workers Free plan** only. Do not upgrade to Workers Paid, add a paid subscription, or attach a billing plan for this project. The Worker uses SQLite-backed Durable Objects, which are available on the Free plan.

The Free plan has limits, not unlimited capacity. Current published Durable Objects allowances include 100,000 requests/day, 13,000 GB-seconds/day, 5 million SQLite rows read/day, 100,000 rows written/day, 5 GB of stored data per account, and a 1 GB SQLite storage limit per Durable Object. Incoming WebSocket messages count toward request usage at a 20:1 ratio; outgoing WebSocket messages and protocol ping frames are not charged as requests. Idle connections use the WebSocket Hibernation API to reduce duration usage. If a free daily allowance is exceeded, Durable Object operations can fail until the quota resets at 00:00 UTC. This is a small private game service, not a public game network.

Official references:
- https://developers.cloudflare.com/durable-objects/platform/pricing/
- https://developers.cloudflare.com/durable-objects/best-practices/websockets/
- https://developers.cloudflare.com/workers/platform/pricing/

## 1. Deploy the room server

Do this from a Windows PC. Do not send anyone your Cloudflare password or API token.

1. Create or sign in to a Cloudflare account and keep the account on the Free plan.
2. Open PowerShell and go to a local copy of this repository.
3. Run:

   ~~~powershell
   npx wrangler@latest login
   npx wrangler@latest deploy
   ~~~

4. The first deployment creates the Worker and its SQLite-backed Durable Object namespace. The terminal prints a URL similar to https://little-realms-private-rooms.YOUR_SUBDOMAIN.workers.dev. Copy that public URL.

The repository includes wrangler.jsonc; it defines the Worker name, the Room Durable Object, SQLite migration, and allowed game origins. No API key is embedded in the client or repository.

## 2. Connect the game site

In GitHub, open this repository's **Settings → Secrets and variables → Actions → Variables** and add:

- Name: VITE_MULTIPLAYER_URL
- Value: the Worker URL printed by Wrangler, for example https://little-realms-private-rooms.YOUR_SUBDOMAIN.workers.dev

This is a public endpoint URL, not a secret. Do not put a Cloudflare API token in this variable.

Then open **Actions → Deploy GitHub Pages → Run workflow** to rebuild the game with the room-server address. New pushes to main will use the same repository variable.

For local development, create an uncommitted .env.local file in the repository root with:

~~~dotenv
VITE_MULTIPLAYER_URL=https://little-realms-private-rooms.YOUR_SUBDOMAIN.workers.dev
~~~

Do not commit .env.local.

## 3. Play with friends

1. Open the game and enter the world.
2. Press **Arkadaşlar** and choose **Özel oda oluştur**.
3. Copy the invitation link and send it directly to up to three friends.
4. A friend opens the link on iPad Safari or Windows Chrome/Edge and chooses **Davet bağlantısıyla katıl**.
5. The friend waits in the lobby. The world owner approves them from the player list.
6. Approved players share the same block edits and see one another's simple avatars.

The room owner can lock future joins, remove a guest, or close the room. There is no public room list, public chat, voice chat, or random matchmaking. Display names are selected from a fixed list.

## 4. Important current limits

- A room supports four players total: the owner and up to three guests.
- Invitation tokens expire after 24 hours and each link can be used up to three times. The room ID alone does not grant access.
- A guest cannot move or edit blocks until the owner approves them.
- The room's block world is stored in its Durable Object. Solo saves remain local to each device.
- The host can resume the same room on the same browser/device after reopening the game: enter the world, open **Arkadaşlar**, then choose **Önceki özel dünyama dön**. The host key is kept in that browser's local storage; do not clear site data on the host device while the room is in use. After resuming, use **Yeni davet bağlantısı oluştur** to invite friends again.
- Automatic guest reconnect, Survival co-op, inventory/crafting synchronization, chat and named player accounts are not included yet.
- The server code and client UI have not yet been deployed to a Cloudflare account or tested with two physical devices. The owner must perform the one-time Free-plan deployment above.
- Rooms expire after 30 days without activity. When the owner closes a room, its data is deleted after a 24-hour grace period.
- If Cloudflare's free limits are exceeded, the room may stop accepting or processing messages until the limits reset. Do not upgrade to a paid plan to work around this without first deciding that a cost is acceptable.

## 5. Manual smoke test

Use two separate browsers/devices:

1. Host creates a room and copies the link.
2. Guest opens the link and requests to join.
3. Host sees the pending guest and approves them.
4. Both players can see the other player's simple avatar.
5. Break one block and place one block; both clients should show the same world.
6. Host locks the room and verify a new invite cannot join.
7. Host closes the room; connected guests should be disconnected.

Test iPad Safari and Windows Chrome/Edge before treating multiplayer as ready for everyday play.
