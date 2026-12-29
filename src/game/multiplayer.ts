import { Peer, type DataConnection } from "peerjs";
import { isBlockType } from "./blockTypes";
import { STAR_SHARD_SPOTS } from "./starShards";
import { terrainHeight } from "./terrain";
import { isArtStroke, MAX_SHARED_ART_STROKES, type ArtStroke } from "./artStudio";
import { getOrCreatePrivateRoomCredentials } from "./privateRoomInvite";
import type { CharacterAppearance } from "./CharacterAvatar";

export const SAFE_PLAYER_NAMES = [
  "Papatya",
  "Bulut",
  "Yıldız",
  "Minik Tilki",
  "Mavi Balina",
  "Karamel",
  "Gökkuşağı",
  "Fındık",
] as const;

export type PlayerPosition = {
  x: number;
  y: number;
  z: number;
  yaw: number;
};

export type RoomPlayer = {
  id: string;
  name: string;
  role: "host" | "guest";
  status: "pending" | "approved" | "disconnected" | "kicked";
  position: PlayerPosition | null;
  appearance?: CharacterAppearance;
};

export type RoomMessage = {
  type: string;
  [key: string]: unknown;
};

type BlockRecord = { x: number; y: number; z: number; type: string };
type HostConnection = {
  connection: DataConnection;
  playerId: string;
  lastMoveAt: number;
  lastEditAt: number;
  lastArtAt: number;
};

const APP_ID = "little-realms-azmisahin-game-v2";
const MAX_PLAYERS = 4;
const MAX_ROOM_SLOTS = 12;
export const MAX_MULTIPLAYER_BLOCKS = 9_000;
export const MULTIPLAYER_WORLD_CHUNK_SIZE = 120;
export const MAX_MULTIPLAYER_WORLD_CHUNKS = Math.ceil(MAX_MULTIPLAYER_BLOCKS / MULTIPLAYER_WORLD_CHUNK_SIZE);
const MAX_MESSAGE_LENGTH = 64_000;
const MAX_WORLD_COORDINATE = 21;
const ROOM_IDS = Array.from({ length: MAX_ROOM_SLOTS }, (_, index) =>
  `little-realms-azmisahin-game-2027-room-${String(index + 1).padStart(2, "0")}`,
);

// PeerJS Cloud brokers the initial handshake for free. Gameplay data travels
// directly over WebRTC when possible. Public PeerJS STUN/TURN fallbacks help
// devices behind different home routers connect without a user-managed server.
const PEER_OPTIONS = {
  debug: 0,
  config: {
    iceServers: [
      { urls: "stun:stun.l.google.com:19302" },
      {
        urls: ["turn:eu-0.turn.peerjs.com:3478", "turn:us-0.turn.peerjs.com:3478"],
        username: "peerjs",
        credential: "peerjsp",
      },
    ],
  },
};

function randomId(): string {
  return crypto.randomUUID();
}

function safePosition(value: unknown): value is PlayerPosition {
  if (!value || typeof value !== "object") return false;
  const position = value as Partial<PlayerPosition>;
  return [position.x, position.y, position.z, position.yaw].every(Number.isFinite)
    && Math.abs(position.x ?? 999) <= MAX_WORLD_COORDINATE
    && Math.abs(position.z ?? 999) <= MAX_WORLD_COORDINATE
    && (position.y ?? 999) >= -5
    && (position.y ?? 999) <= 40;
}

function safeBlock(value: unknown): value is BlockRecord {
  if (!value || typeof value !== "object") return false;
  const block = value as Partial<BlockRecord>;
  return Number.isInteger(block.x) && Number.isInteger(block.y) && Number.isInteger(block.z)
    && Math.abs(block.x ?? 999) <= MAX_WORLD_COORDINATE
    && Math.abs(block.z ?? 999) <= MAX_WORLD_COORDINATE
    && (block.y ?? -999) >= -4 && (block.y ?? 999) <= 32
    && typeof block.type === "string" && isBlockType(block.type);
}

function safeAppearance(value: unknown): value is CharacterAppearance {
  if (!value || typeof value !== "object") return false;
  const appearance = value as Partial<CharacterAppearance>;
  return Number.isInteger(appearance.palette) && (appearance.palette ?? -1) >= 0 && (appearance.palette ?? 99) < 8
    && Number.isInteger(appearance.hair) && (appearance.hair ?? -1) >= 0 && (appearance.hair ?? 99) < 3;
}

function safeName(value: unknown): value is string {
  return typeof value === "string" && SAFE_PLAYER_NAMES.includes(value as (typeof SAFE_PLAYER_NAMES)[number]);
}

function parseMessage(value: unknown): RoomMessage | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const message = value as RoomMessage;
  if (typeof message.type !== "string") return null;
  try {
    if (JSON.stringify(message).length > MAX_MESSAGE_LENGTH) return null;
  } catch {
    return null;
  }
  return message;
}

function sendChannel(connection: DataConnection, value: object): void {
  if (connection.open) {
    try {
      connection.send(value);
    } catch {
      // A connection can close between the open check and send.
    }
  }
}

export function pickSafePlayerName(): string {
  const index = Math.floor(Math.random() * SAFE_PLAYER_NAMES.length);
  return SAFE_PLAYER_NAMES[index] ?? SAFE_PLAYER_NAMES[0];
}

export function isMultiplayerConfigured(): boolean {
  return typeof RTCPeerConnection !== "undefined";
}

/**
 * Quick-play matchmaking over PeerJS Cloud.
 * Each public room is hosted by the first player's browser and holds up to four
 * people. The room is ephemeral: closing its host tab ends that room.
 */
export class MultiplayerClient {
  private peer: Peer | null = null;
  private guestConnection: DataConnection | null = null;
  private hostConnections = new Map<string, HostConnection>();
  private players = new Map<string, RoomPlayer>();
  private host = false;
  private approved = false;
  private locked = false;
  private playerId = "";
  private playerName = "";
  private roomSeed = 1337;
  private blocks: BlockRecord[] = [];
  private collectedShards = new Set<string>();
  private artStrokes: ArtStroke[] = [];
  private appearance: CharacterAppearance = { palette: 0, hair: 0 };
  private roomSlot = 0;
  private privateRoomToken: string | null = null;
  onMessage: ((message: RoomMessage) => void) | null = null;

  get isConnected(): boolean {
    if (this.host) return Boolean(this.peer?.open);
    return Boolean(this.guestConnection?.open);
  }

  get isApproved(): boolean {
    return this.host || (this.approved && this.isConnected);
  }

  get isHost(): boolean {
    return this.host;
  }

  get isLocked(): boolean {
    return this.locked;
  }

  get currentPlayerId(): string {
    return this.playerId;
  }

  async createPrivateRoom(
    world: { seed: number; blocks: Array<BlockRecord> },
    displayName: string,
    appearance: CharacterAppearance = { palette: 0, hair: 0 },
  ): Promise<void> {
    this.reset();
    if (!isMultiplayerConfigured()) {
      throw new Error("Bu tarayıcı çevrimiçi oyunu desteklemiyor. Güncel Safari, Chrome veya Edge kullan.");
    }

    this.playerId = randomId();
    this.playerName = safeName(displayName) ? displayName : pickSafePlayerName();
    this.appearance = safeAppearance(appearance) ? appearance : { palette: 0, hair: 0 };
    this.roomSeed = Number.isInteger(world.seed) ? world.seed : 1337;
    this.blocks = world.blocks.filter(safeBlock).slice(0, MAX_MULTIPLAYER_BLOCKS);
    let credentialStorage: Pick<Storage, "getItem" | "setItem"> | null = null;
    try { credentialStorage = window.localStorage; } catch {
      // A private browsing policy may disable local storage; the invitation still works for this session.
    }
    const credentials = getOrCreatePrivateRoomCredentials(credentialStorage);
    this.privateRoomToken = credentials.token;
    const roomId = credentials.roomId;

    const candidate = new Peer(roomId, PEER_OPTIONS);
    this.peer = candidate;
    await new Promise<void>((resolve, reject) => {
      let settled = false;
      candidate.on("open", () => {
        if (settled) return;
        settled = true;
        this.host = true;
        this.approved = true;
        this.roomSlot = -1;
        this.players.set(this.playerId, {
          id: this.playerId,
          name: this.playerName,
          role: "host",
          status: "approved",
          position: null,
          appearance: { ...this.appearance },
        });
        candidate.on("connection", (connection) => this.attachHostConnection(connection));
        candidate.on("disconnected", () => {
          this.onMessage?.({
            type: "connection:error",
            message: "Özel oda bağlantısı koptu. Sayfayı yenileyerek yeniden açabilirsin.",
          });
        });
        this.publishPlayers();
        const invite = new URL(window.location.href);
        invite.hash = new URLSearchParams({
          join: roomId,
          key: this.privateRoomToken ?? "",
        }).toString();
        this.onMessage?.({ type: "room:host-ready", private: true, inviteUrl: invite.toString() });
        resolve();
      });
      candidate.on("error", (error) => {
        if (settled) return;
        settled = true;
        candidate.destroy();
        this.peer = null;
        reject(new Error(`Özel oda açılamadı: ${error.type}`));
      });
    });
  }

  async joinPrivateRoom(
    roomId: string,
    token: string,
    displayName: string,
    appearance: CharacterAppearance = { palette: 0, hair: 0 },
  ): Promise<void> {
    if (!/^little-realms-private-[a-f0-9-]{36}$/i.test(roomId) || !/^[a-f0-9-]{36}$/i.test(token)) {
      throw new Error("Davet bağlantısı geçersiz veya eksik.");
    }
    this.reset();
    if (!isMultiplayerConfigured()) {
      throw new Error("Bu tarayıcı çevrimiçi oyunu desteklemiyor. Güncel Safari, Chrome veya Edge kullan.");
    }

    this.playerId = randomId();
    this.playerName = safeName(displayName) ? displayName : pickSafePlayerName();
    this.appearance = safeAppearance(appearance) ? appearance : { palette: 0, hair: 0 };
    const peer = new Peer(`lr-player-${randomId()}`, PEER_OPTIONS);
    this.peer = peer;

    await new Promise<void>((resolve, reject) => {
      let settled = false;
      let timeout = 0;
      let connection: DataConnection | null = null;

      const fail = (reason: string) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(timeout);
        connection?.close();
        peer.destroy();
        if (this.peer === peer) this.peer = null;
        this.guestConnection = null;
        this.approved = false;
        reject(new Error(reason));
      };

      peer.on("open", () => {
        connection = peer.connect(roomId, {
          reliable: true,
          serialization: "json",
          metadata: { app: APP_ID, version: 1 },
        });
        this.guestConnection = connection;
        timeout = window.setTimeout(() => fail("Özel oda yanıt vermedi. Davet sahibinden yeni bağlantı iste."), 15_000);

        connection.on("open", () => {
          sendChannel(connection!, {
            type: "hello",
            app: APP_ID,
            token,
            playerId: this.playerId,
            displayName: this.playerName,
            appearance: this.appearance,
          });
        });

        connection.on("data", (raw: unknown) => {
          const message = parseMessage(raw);
          if (!message) return;
          if (message.type === "room:full" || message.type === "error") {
            fail(typeof message.message === "string" ? message.message : "Özel odaya katılınamadı.");
            return;
          }
          if (message.type === "room:approved") {
            if (typeof message.playerId === "string") this.playerId = message.playerId;
            this.host = false;
            this.approved = true;
            settled = true;
            window.clearTimeout(timeout);
            this.roomSlot = -1;
            resolve();
          }
          this.onMessage?.(message);
        });

        connection.on("error", () => fail("Özel oda bağlantısı kurulamadı."));
        connection.on("close", () => {
          if (!settled) {
            fail("Özel oda bağlantısı kapandı. Davet sahibinden yeni bağlantı iste.");
          } else if (this.approved && !this.host) {
            this.approved = false;
            this.onMessage?.({ type: "connection:closed" });
          }
        });
      });

      peer.on("error", (error) => fail(`Davet bağlantısı kurulamadı: ${error.type}`));
    });
  }

  async quickPlay(
    world: { seed: number; blocks: Array<BlockRecord> },
    displayName: string,
  ): Promise<void> {
    this.reset();
    if (!isMultiplayerConfigured()) {
      throw new Error("Bu tarayıcı çevrimiçi oyunu desteklemiyor. Güncel Safari, Chrome veya Edge kullan.");
    }
    this.playerId = randomId();
    this.playerName = safeName(displayName) ? displayName : pickSafePlayerName();
    this.roomSeed = Number.isInteger(world.seed) ? world.seed : 1337;
    this.blocks = world.blocks.filter(safeBlock).slice(0, MAX_MULTIPLAYER_BLOCKS);
    await this.tryRoomSlot(0);
  }

  private tryRoomSlot(slot: number): Promise<void> {
    if (slot >= ROOM_IDS.length) {
      return Promise.reject(new Error("Şu an bütün oyun odaları dolu. Biraz sonra yeniden dene."));
    }

    return new Promise((resolve, reject) => {
      const roomId = ROOM_IDS[slot]!;
      const candidate = new Peer(roomId, PEER_OPTIONS);
      this.peer = candidate;
      let settled = false;

      candidate.on("open", () => {
        if (settled) return;
        settled = true;
        this.host = true;
        this.approved = true;
        this.roomSlot = slot;
        this.players.set(this.playerId, {
          id: this.playerId,
          name: this.playerName,
          role: "host",
          status: "approved",
          position: null,
        });
        candidate.on("connection", (connection) => this.attachHostConnection(connection));
        candidate.on("disconnected", () => {
          this.onMessage?.({
            type: "connection:error",
            message: "Oyun bağlantısı koptu. Sayfayı yenileyerek tekrar eşleşebilirsin.",
          });
        });
        this.publishPlayers();
        this.onMessage?.({ type: "room:host-ready", roomSlot: slot + 1 });
        resolve();
      });

      candidate.on("error", (error) => {
        if (settled) return;
        if (error.type === "unavailable-id") {
          settled = true;
          candidate.destroy();
          this.peer = null;
          this.joinExistingRoom(slot).then(resolve, reject);
          return;
        }
        settled = true;
        candidate.destroy();
        this.peer = null;
        reject(new Error("Çevrimiçi eşleştirme hizmetine bağlanılamadı. Tek kişilik oyun devam edebilir."));
      });
    });
  }

  private joinExistingRoom(slot: number): Promise<void> {
    return new Promise((resolve, reject) => {
      const peer = new Peer(`lr-player-${randomId()}`, PEER_OPTIONS);
      this.peer = peer;
      let advancing = false;
      let settled = false;
      let connectionTimeout = 0;

      const advance = (reason?: Error) => {
        if (advancing || settled) return;
        advancing = true;
        window.clearTimeout(connectionTimeout);
        this.guestConnection?.close();
        this.guestConnection = null;
        peer.destroy();
        if (this.peer === peer) this.peer = null;
        this.tryRoomSlot(slot + 1).then(resolve, (error: unknown) => {
          reject(error instanceof Error ? error : reason ?? new Error("Oyun odası bulunamadı."));
        });
      };

      peer.on("open", () => {
        const connection = peer.connect(ROOM_IDS[slot]!, {
          reliable: true,
          serialization: "json",
          metadata: { app: APP_ID, version: 1 },
        });
        this.guestConnection = connection;
        connectionTimeout = window.setTimeout(
          () => advance(new Error("Oda yanıt vermedi.")),
          12_000,
        );

        connection.on("open", () => {
          sendChannel(connection, {
            type: "hello",
            app: APP_ID,
            playerId: this.playerId,
            displayName: this.playerName,
          });
        });

        connection.on("data", (raw: unknown) => {
          const message = parseMessage(raw);
          if (!message) return;
          if (message.type === "room:full" || message.type === "error") {
            advance(new Error("Bu oda yeni oyuncu kabul etmiyor."));
            return;
          }
          if (message.type === "room:approved") {
            if (typeof message.playerId === "string") this.playerId = message.playerId;
            this.host = false;
            this.approved = true;
            settled = true;
            window.clearTimeout(connectionTimeout);
            this.roomSlot = slot;
          }
          this.onMessage?.(message);
        });

        connection.on("error", () => {
          if (!settled) advance(new Error("Oyun odası bağlantısı kurulamadı."));
        });

        connection.on("close", () => {
          if (!settled) {
            advance(new Error("Oda bağlantısı kurulamadı."));
          } else if (this.approved && !this.host) {
            this.approved = false;
            this.onMessage?.({ type: "connection:closed" });
          }
        });
      });

      peer.on("error", (error) => {
        if (settled || advancing) return;
        advancing = true;
        peer.destroy();
        if (this.peer === peer) this.peer = null;
        reject(new Error(`Çevrimiçi bağlantı kurulamadı: ${error.type}`));
      });
    });
  }

  private attachHostConnection(connection: DataConnection): void {
    if (connection.metadata?.app !== APP_ID) {
      connection.close();
      return;
    }

    connection.on("data", (raw: unknown) => {
      const message = parseMessage(raw);
      if (!message) return;
      this.handleHostMessage(connection, message);
    });

    connection.on("close", () => this.removeHostConnection(connection.peer));
    connection.on("error", () => this.removeHostConnection(connection.peer));
  }

  private handleHostMessage(connection: DataConnection, message: RoomMessage): void {
    const session = this.hostConnections.get(connection.peer);

    if (message.type === "hello") {
      if (this.privateRoomToken && message.token !== this.privateRoomToken) {
        sendChannel(connection, { type: "error", message: "Bu davet bağlantısı geçerli değil." });
        connection.close();
        return;
      }
      if (session) return;
      if (this.locked) {
        sendChannel(connection, { type: "error", message: "Bu oyun odası yeni oyunculara kapalı." });
        connection.close();
        return;
      }
      if (this.players.size >= MAX_PLAYERS) {
        sendChannel(connection, { type: "room:full" });
        connection.close();
        return;
      }

      const playerId = typeof message.playerId === "string" && /^[a-f0-9-]{20,64}$/i.test(message.playerId)
        ? message.playerId : randomId();
      const requestedName = safeName(message.displayName) ? message.displayName : pickSafePlayerName();
      const requestedAppearance = safeAppearance(message.appearance)
        ? message.appearance
        : { palette: 0, hair: 0 };
      const occupiedPalettes = new Set(
        [...this.players.values()].map((player) => player.appearance?.palette).filter((palette) => palette !== undefined),
      );
      let palette = requestedAppearance.palette;
      if (occupiedPalettes.has(palette)) {
        const available = Array.from({ length: 8 }, (_, index) => index).find((index) => !occupiedPalettes.has(index));
        if (available !== undefined) palette = available;
      }
      const appearance: CharacterAppearance = { palette, hair: requestedAppearance.hair };
      const occupiedNames = new Set([...this.players.values()].map((player) => player.name));
      const name = occupiedNames.has(requestedName)
        ? SAFE_PLAYER_NAMES.find((candidate) => !occupiedNames.has(candidate)) ?? requestedName
        : requestedName;
      this.hostConnections.set(connection.peer, {
        connection,
        playerId,
        lastMoveAt: 0,
        lastEditAt: 0,
        lastArtAt: 0,
      });
      this.players.set(playerId, {
        id: playerId,
        name,
        role: "guest",
        status: "approved",
        position: null,
        appearance,
      });

      this.sendWorldSnapshot(connection, playerId);
      this.publishPlayers();
      return;
    }

    if (!session) return;
    const player = this.players.get(session.playerId);
    if (!player || player.status !== "approved") return;

    if (message.type === "shard:collect") {
      if (typeof message.id === "string") this.acceptShard(message.id, player.position);
      return;
    }

    if (message.type === "player:move") {
      if (!safePosition(message.position)) return;
      const now = Date.now();
      if (now - session.lastMoveAt < 90) return;
      if (player.position) {
        const elapsed = Math.max((now - session.lastMoveAt) / 1000, 0.1);
        const distance = Math.hypot(
          Number(message.position.x) - player.position.x,
          Number(message.position.y) - player.position.y,
          Number(message.position.z) - player.position.z,
        );
        if (distance > 9 * elapsed + 0.8) return;
      }
      player.position = {
        x: message.position.x,
        y: message.position.y,
        z: message.position.z,
        yaw: Math.max(-Math.PI * 4, Math.min(Math.PI * 4, message.position.yaw)),
      };
      session.lastMoveAt = now;
      this.publishPlayers();
      return;
    }

    if (message.type === "art:stroke") {
      const now = Date.now();
      if (now - session.lastArtAt < 80 || !isArtStroke(message.stroke)) return;
      session.lastArtAt = now;
      this.acceptArtStroke(message.stroke, session.playerId, connection);
      return;
    }

    if (message.type === "art:undo") {
      if (typeof message.id !== "string") return;
      this.acceptArtUndo(message.id, session.playerId);
      return;
    }

    if (message.type === "block:edit") {
      const action = message.action;
      const block = message.block;
      const now = Date.now();
      if (now - session.lastEditAt < 100 || (action !== "place" && action !== "remove") || !safeBlock(block)) return;
      const position = player.position;
      if (!position || Math.hypot(
        block.x - position.x,
        block.y - position.y,
        block.z - position.z,
      ) > 8.5) return;

      const key = (item: BlockRecord) => `${item.x},${item.y},${item.z}`;
      const index = this.blocks.findIndex((item) => key(item) === key(block));
      if (action === "remove") {
        if (index < 0) return;
        this.blocks.splice(index, 1);
      } else {
        if (index >= 0 || this.blocks.length >= MAX_MULTIPLAYER_BLOCKS) return;
        this.blocks.push({ ...block });
      }
      session.lastEditAt = now;
      this.onMessage?.({ type: "block:edit", action, block });
      for (const other of this.hostConnections.values()) {
        if (other.connection !== connection && this.players.get(other.playerId)?.status === "approved") {
          sendChannel(other.connection, { type: "block:edit", action, block });
        }
      }
    }
    // No arbitrary message relay, chat, voice or direct-message protocol.
  }

  private sendWorldSnapshot(connection: DataConnection, playerId: string): void {
    const chunkSize = MULTIPLAYER_WORLD_CHUNK_SIZE;
    const totalChunks = Math.max(1, Math.ceil(this.blocks.length / chunkSize));
    sendChannel(connection, {
      type: "room:approved",
      playerId,
      seed: this.roomSeed,
      totalChunks,
      roomSlot: this.roomSlot + 1,
      collectedShards: [...this.collectedShards],
      artStrokes: this.artStrokes,
    });
    for (let index = 0; index < totalChunks; index += 1) {
      sendChannel(connection, {
        type: "world:chunk",
        index,
        totalChunks,
        blocks: this.blocks.slice(index * chunkSize, (index + 1) * chunkSize),
      });
    }
  }

  private removeHostConnection(peerId: string): void {
    const session = this.hostConnections.get(peerId);
    if (!session) return;
    this.hostConnections.delete(peerId);
    this.players.delete(session.playerId);
    this.publishPlayers();
  }

  private publishPlayers(): void {
    const allPlayers = [...this.players.values()].map((player) => ({ ...player }));
    this.onMessage?.({ type: "players", players: allPlayers, locked: this.locked });
    for (const session of this.hostConnections.values()) {
      if (session.connection.open) {
        sendChannel(session.connection, { type: "players", players: allPlayers, locked: this.locked });
      }
    }
  }

  sendMove(position: PlayerPosition): void {
    if (this.host) {
      const hostPlayer = this.players.get(this.playerId);
      if (hostPlayer) hostPlayer.position = position;
      this.publishPlayers();
    } else if (this.guestConnection) {
      sendChannel(this.guestConnection, { type: "player:move", position });
    }
  }

  collectShard(id: string): void {
    if (!STAR_SHARD_SPOTS.some((spot) => spot.id === id) || this.collectedShards.has(id)) return;
    if (this.host) {
      this.acceptShard(id, this.players.get(this.playerId)?.position ?? null);
    } else if (this.isApproved && this.guestConnection) {
      sendChannel(this.guestConnection, { type: "shard:collect", id });
    }
  }

  private acceptShard(id: string, position: PlayerPosition | null): void {
    const spot = STAR_SHARD_SPOTS.find((item) => item.id === id);
    if (!spot || !position || this.collectedShards.has(id)) return;
    const shardY = terrainHeight(spot.x, spot.z, this.roomSeed) + 1.45;
    if (Math.hypot(position.x - spot.x, position.y - shardY, position.z - spot.z) > 3.25) return;
    this.collectedShards.add(id);
    this.onMessage?.({ type: "shard:collected", id });
    for (const session of this.hostConnections.values()) {
      if (session.connection.open) sendChannel(session.connection, { type: "shard:collected", id });
    }
  }

  private acceptArtStroke(stroke: ArtStroke, authorId: string, source?: DataConnection): void {
    if (this.artStrokes.some((existing) => existing.id === stroke.id)) return;
    const accepted: ArtStroke = {
      id: stroke.id,
      color: stroke.color,
      width: stroke.width,
      points: stroke.points.map((point) => ({ x: point.x, y: point.y })),
      authorId,
    };
    this.artStrokes.push(accepted);
    while (this.artStrokes.length > MAX_SHARED_ART_STROKES) this.artStrokes.shift();
    this.onMessage?.({ type: "art:stroke", stroke: accepted });
    for (const session of this.hostConnections.values()) {
      if (session.connection !== source && session.connection.open) {
        sendChannel(session.connection, { type: "art:stroke", stroke: accepted });
      }
    }
  }

  private acceptArtUndo(id: string, authorId: string): void {
    const index = this.artStrokes.findIndex((stroke) => stroke.id === id && stroke.authorId === authorId);
    if (index < 0) return;
    this.artStrokes.splice(index, 1);
    this.onMessage?.({ type: "art:undo", id });
    for (const session of this.hostConnections.values()) {
      if (session.connection.open) sendChannel(session.connection, { type: "art:undo", id });
    }
  }

  sendArtStroke(stroke: ArtStroke): void {
    if (!isArtStroke(stroke)) return;
    if (this.host) {
      this.acceptArtStroke(stroke, this.playerId);
    } else if (this.isApproved && this.guestConnection) {
      sendChannel(this.guestConnection, { type: "art:stroke", stroke });
    }
  }

  undoArtStroke(id: string): void {
    if (!/^[a-f0-9-]{36}$/i.test(id)) return;
    if (this.host) {
      this.acceptArtUndo(id, this.playerId);
    } else if (this.isApproved && this.guestConnection) {
      sendChannel(this.guestConnection, { type: "art:undo", id });
    }
  }

  clearArtBoard(): void {
    if (!this.host) return;
    this.artStrokes = [];
    this.onMessage?.({ type: "art:clear" });
    for (const session of this.hostConnections.values()) {
      if (session.connection.open) sendChannel(session.connection, { type: "art:clear" });
    }
  }

  editBlock(action: "place" | "remove", block: BlockRecord): void {
    if (this.host) {
      const key = (item: BlockRecord) => `${item.x},${item.y},${item.z}`;
      const index = this.blocks.findIndex((item) => key(item) === key(block));
      if (action === "remove" && index >= 0) this.blocks.splice(index, 1);
      if (action === "place" && index < 0 && this.blocks.length < MAX_MULTIPLAYER_BLOCKS) this.blocks.push({ ...block });
      for (const session of this.hostConnections.values()) {
        if (this.players.get(session.playerId)?.status === "approved") {
          sendChannel(session.connection, { type: "block:edit", action, block });
        }
      }
    } else if (this.isApproved && this.guestConnection) {
      sendChannel(this.guestConnection, { type: "block:edit", action, block });
    }
  }

  approve(_playerId: string): void {
    // Quick-play rooms automatically approve players; there is no approval step.
  }

  kick(playerId: string): void {
    if (!this.host) return;
    const entry = [...this.hostConnections.entries()].find(([, item]) => item.playerId === playerId);
    if (!entry) return;
    const [peerId, session] = entry;
    sendChannel(session.connection, { type: "room:kicked" });
    session.connection.close();
    this.hostConnections.delete(peerId);
    this.players.delete(playerId);
    this.publishPlayers();
  }

  setLocked(locked: boolean): void {
    if (!this.host) return;
    this.locked = locked;
    for (const session of this.hostConnections.values()) {
      sendChannel(session.connection, { type: "room:locked", locked });
    }
    this.publishPlayers();
  }

  closeRoom(): void {
    if (!this.host) return;
    for (const session of this.hostConnections.values()) {
      sendChannel(session.connection, { type: "room:closed" });
      session.connection.close();
    }
    this.hostConnections.clear();
    this.players.clear();
    this.host = false;
    this.approved = false;
    this.blocks = [];
    this.artStrokes = [];
  }

  disconnect(): void {
    if (this.host) this.closeRoom();
    else this.guestConnection?.close();
    this.reset();
  }

  private reset(): void {
    this.peer?.destroy();
    this.peer = null;
    this.guestConnection = null;
    for (const session of this.hostConnections.values()) session.connection.close();
    this.hostConnections.clear();
    this.players.clear();
    this.host = false;
    this.approved = false;
    this.locked = false;
    this.playerId = "";
    this.playerName = "";
    this.roomSeed = 1337;
    this.blocks = [];
    this.collectedShards.clear();
    this.artStrokes = [];
    this.roomSlot = 0;
    this.appearance = { palette: 0, hair: 0 };
    this.privateRoomToken = null;
  }
}
