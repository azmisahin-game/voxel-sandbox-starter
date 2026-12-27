import { DurableObject } from "cloudflare:workers";

const SAFE_NAMES = [
  "Papatya", "Bulut", "Yıldız", "Minik Tilki",
  "Mavi Balina", "Karamel", "Gökkuşağı", "Fındık",
];
const BLOCK_TYPES = new Set(["grass", "dirt", "stone", "wood", "leaves"]);
const DEFAULT_ORIGINS = [
  "https://azmisahin-game.github.io",
  "http://localhost:5173",
  "http://127.0.0.1:5173",
];
const MAX_PLAYERS = 4;
const MAX_BLOCKS = 6000;
const MAX_MESSAGE_BYTES = 8192;
const ROOM_INACTIVITY_TTL_MS = 30 * 24 * 60 * 60 * 1000;
const ROOM_ACTIVITY_PERSIST_MS = 5 * 60 * 1000;

function allowedOrigins(env) {
  return (env.ALLOWED_ORIGINS || DEFAULT_ORIGINS.join(","))
    .split(",").map((value) => value.trim()).filter(Boolean);
}

function originAllowed(request, env) {
  const origin = request.headers.get("Origin");
  return !origin || allowedOrigins(env).includes(origin);
}

function corsHeaders(request, env) {
  const headers = new Headers({
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization",
    "Access-Control-Max-Age": "86400",
    "Vary": "Origin",
  });
  const origin = request.headers.get("Origin");
  if (origin && allowedOrigins(env).includes(origin)) {
    headers.set("Access-Control-Allow-Origin", origin);
  }
  return headers;
}

function json(request, env, value, status = 200) {
  const headers = corsHeaders(request, env);
  headers.set("Content-Type", "application/json; charset=utf-8");
  headers.set("Cache-Control", "no-store");
  return new Response(JSON.stringify(value), { status, headers });
}

function token(bytes = 32) {
  const data = crypto.getRandomValues(new Uint8Array(bytes));
  let binary = "";
  for (const byte of data) binary += String.fromCharCode(byte);
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replaceAll("=", "");
}

async function hash(value) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function safeName(value) {
  return typeof value === "string" && SAFE_NAMES.includes(value);
}

function blockIsValid(block) {
  return Boolean(block)
    && Number.isInteger(block.x) && Number.isInteger(block.y) && Number.isInteger(block.z)
    && Math.abs(block.x) <= 15 && Math.abs(block.z) <= 15
    && block.y >= -4 && block.y <= 30
    && BLOCK_TYPES.has(block.type);
}

function worldIsValid(blocks, seed) {
  if (!Array.isArray(blocks) || blocks.length > MAX_BLOCKS || !Number.isInteger(seed)) return false;
  const keys = new Set();
  for (const block of blocks) {
    if (!blockIsValid(block)) return false;
    const key = block.x + "," + block.y + "," + block.z;
    if (keys.has(key)) return false;
    keys.add(key);
  }
  return true;
}

function blockKey(block) {
  return block.x + "," + block.y + "," + block.z;
}

function playerSummary(player) {
  return {
    id: player.id,
    name: player.name,
    role: player.role,
    status: player.status,
    position: player.position,
  };
}

function send(ws, value) {
  try {
    ws.send(JSON.stringify(value));
  } catch {
    // A disconnected peer is cleaned up by its close callback.
  }
}

async function readJson(request, maxLength = 1_500_000) {
  const raw = await request.text();
  if (raw.length > maxLength) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

export class Room extends DurableObject {
  async fetch(request) {
    const url = new URL(request.url);
    if (!originAllowed(request, this.env)) {
      return json(request, this.env, { error: "Bu kaynaktan bağlantıya izin verilmiyor." }, 403);
    }

    if (url.pathname === "/create" && request.method === "POST") {
      return this.createRoom(request, url.searchParams.get("roomId"));
    }
    if (url.pathname === "/invite" && request.method === "POST") return this.createInvite(request);
    if (url.pathname === "/join" && request.method === "POST") return this.joinRoom(request);
    if (url.pathname === "/socket" && request.headers.get("Upgrade") === "websocket") {
      return this.connectSocket(request);
    }
    return json(request, this.env, { error: "Bulunamadı." }, 404);
  }

  async createRoom(request, roomId) {
    if (!roomId || !/^[a-f0-9]{32}$/.test(roomId)) {
      return json(request, this.env, { error: "Oda kimliği geçersiz." }, 400);
    }
    if (await this.ctx.storage.get("room")) {
      return json(request, this.env, { error: "Oda zaten var." }, 409);
    }
    const body = await readJson(request);
    if (!body || !worldIsValid(body.blocks, body.seed)) {
      return json(request, this.env, { error: "Dünya verisi geçersiz veya çok büyük." }, 400);
    }

    const hostSecret = token(32);
    const createdAt = Date.now();
    const room = {
      roomId,
      createdAt,
      lastActivityAt: createdAt,
      hostSecretHash: await hash(hostSecret),
      hostPlayerId: null,
      locked: false,
      closed: false,
      seed: body.seed,
      blocks: body.blocks,
      players: {},
      invites: {},
      tickets: {},
    };
    await this.ctx.storage.put("room", room);
    await this.ctx.storage.setAlarm(createdAt + ROOM_INACTIVITY_TTL_MS);
    return json(request, this.env, { roomId, hostSecret, playerLimit: MAX_PLAYERS }, 201);
  }

  async createInvite(request) {
    const room = await this.ctx.storage.get("room");
    if (!room || room.closed) return json(request, this.env, { error: "Oda bulunamadı." }, 404);
    const hostSecret = request.headers.get("Authorization")?.replace(/^Bearer\s+/i, "") || "";
    if (!hostSecret || await hash(hostSecret) !== room.hostSecretHash) {
      return json(request, this.env, { error: "Oda sahibi doğrulanamadı." }, 403);
    }
    if (room.locked) return json(request, this.env, { error: "Oda şu anda kilitli." }, 423);

    const inviteToken = token(24);
    const expiresAt = Date.now() + 24 * 60 * 60 * 1000;
    room.invites[await hash(inviteToken)] = { expiresAt, usesRemaining: 3 };
    room.lastActivityAt = Date.now();
    await this.ctx.storage.put("room", room);
    await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
    return json(request, this.env, { inviteToken, expiresAt });
  }

  async joinRoom(request) {
    const room = await this.ctx.storage.get("room");
    if (!room || room.closed) return json(request, this.env, { error: "Bu oda artık açık değil." }, 404);
    const body = await readJson(request, 4096);
    if (!body || !safeName(body.displayName)) {
      return json(request, this.env, { error: "Listeden güvenli bir oyuncu adı seç." }, 400);
    }

    const hostSecret = typeof body.hostSecret === "string" ? body.hostSecret : "";
    const isHost = Boolean(hostSecret) && await hash(hostSecret) === room.hostSecretHash;
    if (!isHost) {
      if (room.locked) return json(request, this.env, { error: "Oda sahibi yeni katılımları durdurdu." }, 423);
      const inviteToken = typeof body.inviteToken === "string" ? body.inviteToken : "";
      const inviteHash = inviteToken ? await hash(inviteToken) : "";
      const invite = room.invites[inviteHash];
      if (!invite || invite.expiresAt < Date.now() || invite.usesRemaining < 1) {
        return json(request, this.env, { error: "Davet bağlantısı geçersiz veya süresi dolmuş." }, 403);
      }
      const count = Object.values(room.players).filter((player) =>
        player.status === "pending" || player.status === "approved" || player.status === "disconnected"
      ).length;
      if (count >= MAX_PLAYERS) return json(request, this.env, { error: "Oda dolu." }, 409);
      invite.usesRemaining -= 1;
    }

    let playerId;
    if (isHost) {
      playerId = room.hostPlayerId || crypto.randomUUID();
      room.hostPlayerId = playerId;
    } else {
      playerId = crypto.randomUUID();
    }
    room.players[playerId] = {
      id: playerId,
      name: body.displayName,
      role: isHost ? "host" : "guest",
      status: isHost ? "approved" : "pending",
      position: null,
    };

    const connectionTicket = token(24);
    room.tickets[await hash(connectionTicket)] = {
      playerId,
      expiresAt: Date.now() + 60_000,
    };
    room.lastActivityAt = Date.now();
    await this.ctx.storage.put("room", room);
    await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
    return json(request, this.env, {
      roomId: room.roomId,
      playerId,
      connectionTicket,
      status: isHost ? "approved" : "pending",
    }, 201);
  }

  connectSocket(request) {
    const pair = new WebSocketPair();
    const [client, server] = Object.values(pair);
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({
      authenticated: false,
      playerId: null,
      lastMoveAt: 0,
      lastEditAt: 0,
      lastPosition: null,
    });
    return new Response(null, {
      status: 101,
      webSocket: client,
      headers: corsHeaders(request, this.env),
    });
  }

  async webSocketMessage(ws, message) {
    const size = typeof message === "string"
      ? new TextEncoder().encode(message).length
      : message.byteLength;
    if (size > MAX_MESSAGE_BYTES) {
      ws.close(1009, "Mesaj çok büyük.");
      return;
    }

    let data;
    try {
      const text = typeof message === "string" ? message : new TextDecoder().decode(message);
      data = JSON.parse(text);
    } catch {
      ws.close(1008, "Geçersiz mesaj.");
      return;
    }
    if (!data || typeof data.type !== "string") {
      ws.close(1008, "Geçersiz mesaj.");
      return;
    }

    const attachment = ws.deserializeAttachment() || {};
    if (!attachment.authenticated) {
      await this.authenticateSocket(ws, data);
      return;
    }

    const room = await this.ctx.storage.get("room");
    if (!room || room.closed) {
      send(ws, { type: "room:closed" });
      ws.close(1000, "Oda kapandı.");
      return;
    }
    const player = room.players[attachment.playerId];
    if (!player || player.status === "kicked") {
      ws.close(1008, "Bu odadan çıkarıldın.");
      return;
    }

    if (data.type === "player:move") {
      await this.handleMove(ws, attachment, room, player, data.position);
      return;
    }
    if (data.type === "block:edit") {
      await this.handleBlockEdit(ws, attachment, room, player, data);
      return;
    }
    if (data.type.startsWith("room:")) {
      await this.handleRoomControl(ws, attachment, room, player, data);
      return;
    }

    // There is deliberately no chat, voice or arbitrary user-message protocol.
    send(ws, { type: "error", message: "Bu işlem desteklenmiyor." });
  }

  async authenticateSocket(ws, data) {
    if (data.type !== "auth" || typeof data.ticket !== "string") {
      ws.close(1008, "Önce oda biletiyle doğrulanmalısın.");
      return;
    }
    const room = await this.ctx.storage.get("room");
    if (!room || room.closed) {
      ws.close(1008, "Oda bulunamadı.");
      return;
    }
    const ticketHash = await hash(data.ticket);
    const ticket = room.tickets[ticketHash];
    if (!ticket || ticket.expiresAt < Date.now()) {
      ws.close(1008, "Bağlantı biletinin süresi doldu.");
      return;
    }
    delete room.tickets[ticketHash];
    const player = room.players[ticket.playerId];
    if (!player || player.status === "kicked") {
      ws.close(1008, "Oyuncu artık bu odada değil.");
      return;
    }

    for (const existing of this.ctx.getWebSockets()) {
      if (existing === ws) continue;
      const current = existing.deserializeAttachment();
      if (current?.authenticated && current.playerId === player.id) {
        existing.close(4001, "Yeni bağlantı açıldı.");
      }
    }

    ws.serializeAttachment({
      authenticated: true,
      playerId: player.id,
      lastMoveAt: Date.now(),
      lastEditAt: 0,
      lastPosition: player.position,
    });
    room.lastActivityAt = Date.now();
    await this.ctx.storage.put("room", room);
    await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);

    if (player.status === "approved") {
      send(ws, {
        type: "room:approved",
        playerId: player.id,
        blocks: room.blocks,
        seed: room.seed,
      });
    } else {
      send(ws, { type: "room:waiting", playerId: player.id });
    }
    await this.broadcastPlayers(room);
  }

  async handleMove(ws, attachment, room, player, position) {
    if (player.status !== "approved" || !position
      || ![position.x, position.y, position.z, position.yaw].every(Number.isFinite)
      || Math.abs(position.x) > 16 || Math.abs(position.z) > 16
      || position.y < -5 || position.y > 32) {
      return;
    }
    const now = Date.now();
    const elapsed = Math.max((now - attachment.lastMoveAt) / 1000, 0.1);
    if (now - attachment.lastMoveAt < 450) return;

    const previous = attachment.lastPosition || player.position || position;
    const distance = Math.hypot(
      position.x - previous.x,
      position.y - previous.y,
      position.z - previous.z,
    );
    if (distance > 9 * elapsed + 0.8) return;

    const accepted = {
      x: position.x,
      y: position.y,
      z: position.z,
      yaw: Math.max(-Math.PI * 4, Math.min(Math.PI * 4, position.yaw)),
    };
    player.position = accepted;
    attachment.lastMoveAt = now;
    attachment.lastPosition = accepted;
    ws.serializeAttachment(attachment);
    // Position is kept in the hibernation-safe socket attachment, not written to SQLite every tick.
    // Refresh room expiry at most once every five minutes while players are moving.
    if (now - (room.lastActivityAt || room.createdAt) >= ROOM_ACTIVITY_PERSIST_MS) {
      room.lastActivityAt = now;
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(now + ROOM_INACTIVITY_TTL_MS);
    }
    await this.broadcastPlayers(room);
  }

  async handleBlockEdit(ws, attachment, room, player, data) {
    if (player.status !== "approved" || Date.now() - attachment.lastEditAt < 100) return;
    const block = data.block;
    if (!block || !Number.isInteger(block.x) || !Number.isInteger(block.y)
      || !Number.isInteger(block.z) || Math.abs(block.x) > 15
      || Math.abs(block.z) > 15 || block.y < -4 || block.y > 30) return;

    const playerPosition = attachment.lastPosition;
    if (!playerPosition || Math.hypot(
      block.x - playerPosition.x,
      block.y - playerPosition.y,
      block.z - playerPosition.z,
    ) > 8.5) return;

    const key = blockKey(block);
    const index = room.blocks.findIndex((item) => blockKey(item) === key);
    if (data.action === "remove") {
      if (index < 0) return;
      room.blocks.splice(index, 1);
    } else if (data.action === "place") {
      if (!BLOCK_TYPES.has(block.type) || index >= 0 || room.blocks.length >= MAX_BLOCKS) return;
      room.blocks.push({ x: block.x, y: block.y, z: block.z, type: block.type });
    } else {
      return;
    }

    attachment.lastEditAt = Date.now();
    ws.serializeAttachment(attachment);
    room.lastActivityAt = Date.now();
    await this.ctx.storage.put("room", room);
    await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
    const message = { type: "block:edit", action: data.action, block };
    for (const peer of this.ctx.getWebSockets()) {
      const state = peer.deserializeAttachment();
      if (!state?.authenticated) continue;
      const member = room.players[state.playerId];
      if (member?.status === "approved") send(peer, message);
    }
  }

  async handleRoomControl(ws, attachment, room, player, data) {
    if (player.role !== "host" || player.id !== room.hostPlayerId) {
      send(ws, { type: "error", message: "Bu işlem yalnızca oda sahibine açık." });
      return;
    }
    if (data.type === "room:approve") {
      const target = room.players[data.playerId];
      if (!target || target.role !== "guest" || target.status !== "pending") return;
      target.status = "approved";
      room.lastActivityAt = Date.now();
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
      for (const peer of this.ctx.getWebSockets()) {
        const state = peer.deserializeAttachment();
        if (state?.authenticated && state.playerId === target.id) {
          send(peer, {
            type: "room:approved",
            playerId: target.id,
            blocks: room.blocks,
            seed: room.seed,
          });
        }
      }
      await this.broadcastPlayers(room);
      return;
    }
    if (data.type === "room:kick") {
      const target = room.players[data.playerId];
      if (!target || target.role === "host") return;
      target.status = "kicked";
      room.lastActivityAt = Date.now();
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
      for (const peer of this.ctx.getWebSockets()) {
        const state = peer.deserializeAttachment();
        if (state?.authenticated && state.playerId === target.id) {
          send(peer, { type: "room:kicked" });
          peer.close(4003, "Oda sahibi seni çıkardı.");
        }
      }
      await this.broadcastPlayers(room);
      return;
    }
    if (data.type === "room:lock") {
      room.locked = Boolean(data.locked);
      room.lastActivityAt = Date.now();
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(room.lastActivityAt + ROOM_INACTIVITY_TTL_MS);
      for (const peer of this.ctx.getWebSockets()) send(peer, { type: "room:locked", locked: room.locked });
      return;
    }
    if (data.type === "room:close") {
      room.closed = true;
      room.closedAt = Date.now();
      await this.ctx.storage.put("room", room);
      await this.ctx.storage.setAlarm(room.closedAt + 24 * 60 * 60 * 1000);
      for (const peer of this.ctx.getWebSockets()) {
        send(peer, { type: "room:closed" });
        peer.close(1000, "Oda sahibi dünyayı kapattı.");
      }
    }
  }

  async broadcastPlayers(room) {
    const livePositions = new Map();
    for (const connection of this.ctx.getWebSockets()) {
      const state = connection.deserializeAttachment();
      if (state?.authenticated && state.lastPosition) {
        livePositions.set(state.playerId, state.lastPosition);
      }
    }
    for (const peer of this.ctx.getWebSockets()) {
      const state = peer.deserializeAttachment();
      if (!state?.authenticated) continue;
      const visible = Object.values(room.players).filter((player) =>
        player.status === "approved"
        || player.id === state.playerId
        || (room.players[state.playerId]?.role === "host" && player.status === "pending")
      );
      send(peer, {
        type: "players",
        players: visible.map((player) => playerSummary({
          ...player,
          position: livePositions.get(player.id) || player.position,
        })),
        locked: room.locked,
      });
    }
  }

  async alarm() {
    const room = await this.ctx.storage.get("room");
    if (!room) {
      await this.ctx.storage.deleteAll();
      return;
    }
    if (!room.closed) {
      const expiryAt = (room.lastActivityAt || room.createdAt) + ROOM_INACTIVITY_TTL_MS;
      if (Date.now() < expiryAt) {
        await this.ctx.storage.setAlarm(expiryAt);
        return;
      }
    }
    for (const peer of this.ctx.getWebSockets()) {
      send(peer, { type: "room:closed" });
      try { peer.close(1000, "Özel dünyanın saklama süresi sona erdi."); } catch { /* Already closed. */ }
    }
    await this.ctx.storage.deleteAll();
  }

  async webSocketClose(ws, code, reason) {
    const state = ws.deserializeAttachment();
    if (code >= 1000 && code < 5000 && ![1004, 1005, 1006, 1015].includes(code)) {
      try { ws.close(code, reason); } catch { /* Already closed. */ }
    } else {
      try { ws.close(); } catch { /* Already closed. */ }
    }
    if (!state?.authenticated) return;
    const room = await this.ctx.storage.get("room");
    const player = room?.players[state.playerId];
    if (!room || !player || player.status === "kicked" || room.closed) return;
    player.status = "disconnected";
    await this.ctx.storage.put("room", room);
    await this.broadcastPlayers(room);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders(request, env) });
    }
    if (!originAllowed(request, env)) {
      return json(request, env, { error: "Bu kaynaktan bağlantıya izin verilmiyor." }, 403);
    }
    if (url.pathname === "/api/rooms" && request.method === "POST") {
      const roomId = crypto.randomUUID().replaceAll("-", "");
      const id = env.ROOMS.idFromName(roomId);
      const stub = env.ROOMS.get(id);
      const internal = new Request("https://room.internal/create?roomId=" + roomId, request);
      return stub.fetch(internal);
    }
    const match = url.pathname.match(/^\/api\/rooms\/([a-f0-9]{32})\/(invite|join|socket)$/);
    if (match) {
      const stub = env.ROOMS.get(env.ROOMS.idFromName(match[1]));
      const internal = new Request("https://room.internal/" + match[2], request);
      return stub.fetch(internal);
    }
    return json(request, env, {
      service: "Little Realms private rooms",
      status: "ready",
      multiplayer: "invitation-only",
    });
  },
};
