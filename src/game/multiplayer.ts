import { isBlockType } from "./blockTypes";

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
};

export type RoomMessage = {
  type: string;
  [key: string]: unknown;
};

export type RoomInvite = {
  sessionId: string;
  offer: RTCSessionDescriptionInit;
};

type BlockRecord = { x: number; y: number; z: number; type: string };
type EncodedDescription = {
  sessionId: string;
  description: { type: RTCSdpType; sdp: string };
};
type HostSession = {
  pc: RTCPeerConnection;
  channel: RTCDataChannel;
  playerId: string | null;
  lastMoveAt: number;
  lastEditAt: number;
};
type GuestSession = {
  pc: RTCPeerConnection;
  channel: RTCDataChannel | null;
};

const MAX_PLAYERS = 4;
const MAX_BLOCKS = 5_000;
const MAX_MESSAGE_LENGTH = 64_000;
const MAX_INVITE_LENGTH = 24_000;
const MAX_WORLD_COORDINATE = 15;
const HOST_NAME = "Ev sahibi";

function randomId(): string {
  return crypto.randomUUID();
}

function encodeCode(value: unknown): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeCode(value: string): unknown {
  if (!value || value.length > MAX_INVITE_LENGTH || !/^[A-Za-z0-9_-]+$/.test(value)) {
    throw new Error("Kod geçersiz veya çok uzun.");
  }
  const base64 = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = base64 + "=".repeat((4 - (base64.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  return JSON.parse(new TextDecoder().decode(bytes)) as unknown;
}

function waitForIceGathering(pc: RTCPeerConnection): Promise<void> {
  if (pc.iceGatheringState === "complete") return Promise.resolve();
  return new Promise((resolve, reject) => {
    const finish = (error?: Error) => {
      window.clearTimeout(timeout);
      pc.removeEventListener("icegatheringstatechange", check);
      if (error) reject(error);
      else resolve();
    };
    const check = () => {
      if (pc.iceGatheringState === "complete") finish();
    };
    const timeout = window.setTimeout(
      () => finish(new Error("Yerel bağlantı bilgisi hazırlanamadı. Wi-Fi bağlantını kontrol et.")),
      12_000,
    );
    pc.addEventListener("icegatheringstatechange", check);
  });
}

function safePosition(value: unknown): value is PlayerPosition {
  if (!value || typeof value !== "object") return false;
  const position = value as Partial<PlayerPosition>;
  return [position.x, position.y, position.z, position.yaw].every(Number.isFinite)
    && Math.abs(position.x ?? 999) <= 15
    && Math.abs(position.z ?? 999) <= 15
    && (position.y ?? 999) >= -5
    && (position.y ?? 999) <= 40;
}

function safeBlock(value: unknown): value is BlockRecord {
  if (!value || typeof value !== "object") return false;
  const block = value as Partial<BlockRecord>;
  return Number.isInteger(block.x) && Number.isInteger(block.y) && Number.isInteger(block.z)
    && Math.abs(block.x ?? 999) <= MAX_WORLD_COORDINATE
    && Math.abs(block.z ?? 999) <= MAX_WORLD_COORDINATE
    && (block.y ?? -999) >= -4 && (block.y ?? 999) <= 30
    && typeof block.type === "string" && isBlockType(block.type);
}

function safeName(value: unknown): value is string {
  return typeof value === "string" && SAFE_PLAYER_NAMES.includes(value as (typeof SAFE_PLAYER_NAMES)[number]);
}

function sendChannel(channel: RTCDataChannel, value: object): void {
  if (channel.readyState !== "open") return;
  const serialized = JSON.stringify(value);
  if (serialized.length <= MAX_MESSAGE_LENGTH) channel.send(serialized);
}

function parseMessage(raw: unknown): RoomMessage | null {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE_LENGTH) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object" || typeof (parsed as RoomMessage).type !== "string") return null;
    return parsed as RoomMessage;
  } catch {
    return null;
  }
}

export function pickSafePlayerName(): string {
  const index = Math.floor(Math.random() * SAFE_PLAYER_NAMES.length);
  return SAFE_PLAYER_NAMES[index] ?? SAFE_PLAYER_NAMES[0];
}

export function isMultiplayerConfigured(): boolean {
  return typeof RTCPeerConnection !== "undefined" && typeof RTCDataChannel !== "undefined";
}

/** Direct, host-led WebRTC rooms. No room server, account, STUN or TURN service is used.
 * This intentionally supports same-local-network play only; it does not promise Internet NAT traversal.
 */
export function readRoomInviteFromHash(): RoomInvite | null {
  const params = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const encoded = params.get("direct") || "";
  if (!encoded) return null;
  try {
    const parsed = decodeCode(encoded) as Partial<EncodedDescription>;
    if (typeof parsed.sessionId !== "string" || !/^[a-f0-9-]{20,64}$/i.test(parsed.sessionId)
      || !parsed.description || parsed.description.type !== "offer"
      || typeof parsed.description.sdp !== "string" || parsed.description.sdp.length > MAX_INVITE_LENGTH) {
      return null;
    }
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    return {
      sessionId: parsed.sessionId,
      offer: { type: "offer", sdp: parsed.description.sdp },
    };
  } catch {
    return null;
  }
}

export function hasSavedHostRoom(): boolean {
  return false;
}

export class MultiplayerClient {
  private host = false;
  private locked = false;
  private approved = false;
  private playerId = "";
  private playerName = "";
  private roomSeed = 1337;
  private blocks: BlockRecord[] = [];
  private hostSessions = new Map<string, HostSession>();
  private players = new Map<string, RoomPlayer>();
  private guestSession: GuestSession | null = null;
  onMessage: ((message: RoomMessage) => void) | null = null;

  get isConnected(): boolean {
    if (this.host) return true;
    return this.guestSession?.channel?.readyState === "open";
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

  async createRoom(
    world: { seed: number; blocks: Array<BlockRecord> },
    displayName: string,
  ): Promise<string> {
    this.reset();
    if (!isMultiplayerConfigured()) {
      throw new Error("Bu tarayıcı doğrudan arkadaş bağlantısını desteklemiyor. Güncel Safari, Chrome veya Edge kullan.");
    }
    this.host = true;
    this.approved = true;
    this.playerId = randomId();
    this.playerName = safeName(displayName) ? displayName : HOST_NAME;
    this.roomSeed = Number.isInteger(world.seed) ? world.seed : 1337;
    this.blocks = world.blocks.filter(safeBlock).slice(0, MAX_BLOCKS);
    this.players.set(this.playerId, {
      id: this.playerId,
      name: this.playerName,
      role: "host",
      status: "approved",
      position: null,
    });
    const invite = await this.createInviteLink();
    this.publishPlayers();
    return invite;
  }

  async resumeHostRoom(_displayName: string): Promise<void> {
    throw new Error("Sunucusuz odalar yalnızca oda sahibi oyunda açık kaldığı sürece yaşar. Yeni bir oda oluştur.");
  }

  async createInviteLink(): Promise<string> {
    if (!this.host) throw new Error("Önce sunucusuz bir oda oluştur.");
    if (this.locked) throw new Error("Oda kilitli. Önce odanın kilidini aç.");
    const liveInvites = [...this.hostSessions.values()].filter((session) =>
      session.pc.connectionState !== "closed" && session.pc.connectionState !== "failed"
    ).length;
    if (liveInvites >= MAX_PLAYERS - 1) {
      throw new Error("Bu oda dört kişilik. Yeni davet için yer yok.");
    }

    const sessionId = randomId();
    // An empty ICE-server list is deliberate: peers connect directly on the same Wi-Fi.
    const pc = new RTCPeerConnection({ iceServers: [] });
    const channel = pc.createDataChannel("little-realms", { ordered: true });
    const session: HostSession = {
      pc,
      channel,
      playerId: null,
      lastMoveAt: 0,
      lastEditAt: 0,
    };
    this.hostSessions.set(sessionId, session);

    channel.addEventListener("message", (event: MessageEvent<unknown>) => {
      const message = parseMessage(event.data);
      if (message) this.handleHostMessage(sessionId, message);
    });
    channel.addEventListener("close", () => this.markPeerDisconnected(sessionId));
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "failed" || pc.connectionState === "closed") {
        this.markPeerDisconnected(sessionId);
      }
    });

    try {
      await pc.setLocalDescription(await pc.createOffer());
      await waitForIceGathering(pc);
      const local = pc.localDescription;
      if (!local?.sdp) throw new Error("Davet bilgisi oluşturulamadı.");
      const code = encodeCode({
        sessionId,
        description: { type: local.type, sdp: local.sdp },
      });
      const link = new URL(window.location.href);
      link.hash = new URLSearchParams({ direct: code }).toString();
      return link.toString();
    } catch (error) {
      this.hostSessions.delete(sessionId);
      pc.close();
      throw error;
    }
  }

  async joinRoom(invite: RoomInvite, displayName: string): Promise<string> {
    this.reset();
    if (!isMultiplayerConfigured()) {
      throw new Error("Bu tarayıcı doğrudan arkadaş bağlantısını desteklemiyor.");
    }
    this.host = false;
    this.playerId = randomId();
    this.playerName = safeName(displayName) ? displayName : pickSafePlayerName();
    const pc = new RTCPeerConnection({ iceServers: [] });
    const guest: GuestSession = { pc, channel: null };
    this.guestSession = guest;

    pc.addEventListener("datachannel", (event: RTCDataChannelEvent) => {
      guest.channel = event.channel;
      event.channel.addEventListener("open", () => {
        sendChannel(event.channel, {
          type: "hello",
          playerId: this.playerId,
          displayName: this.playerName,
        });
      });
      event.channel.addEventListener("message", (messageEvent: MessageEvent<unknown>) => {
        const message = parseMessage(messageEvent.data);
        if (!message) return;
        if (message.type === "room:approved") this.approved = true;
        if (message.type === "room:waiting") this.approved = false;
        if (message.type === "room:kicked" || message.type === "room:closed") {
          this.approved = false;
          guest.channel?.close();
          guest.pc.close();
        }
        this.onMessage?.(message);
      });
      event.channel.addEventListener("close", () => {
        this.approved = false;
        this.onMessage?.({ type: "connection:closed" });
      });
    });
    pc.addEventListener("connectionstatechange", () => {
      if (pc.connectionState === "failed") {
        this.onMessage?.({
          type: "connection:error",
          message: "Cihazlar birbirini bulamadı. İki cihazın da aynı Wi-Fi ağına bağlı olduğundan emin olun.",
        });
      }
    });

    try {
      await pc.setRemoteDescription(invite.offer);
      await pc.setLocalDescription(await pc.createAnswer());
      await waitForIceGathering(pc);
      const local = pc.localDescription;
      if (!local?.sdp) throw new Error("Katılım kodu oluşturulamadı.");
      return encodeCode({
        sessionId: invite.sessionId,
        description: { type: local.type, sdp: local.sdp },
      });
    } catch (error) {
      this.disconnect();
      throw error;
    }
  }

  async acceptAnswer(answerCode: string): Promise<void> {
    if (!this.host) throw new Error("Katılım kodunu yalnızca oda sahibi kabul edebilir.");
    let parsed: Partial<EncodedDescription>;
    try {
      parsed = decodeCode(answerCode.trim()) as Partial<EncodedDescription>;
    } catch {
      throw new Error("Katılım kodu okunamadı. Arkadaşının gönderdiği kodun tamamını yapıştır.");
    }
    if (typeof parsed.sessionId !== "string" || !parsed.description
      || parsed.description.type !== "answer" || typeof parsed.description.sdp !== "string") {
      throw new Error("Bu kod bir arkadaş katılım kodu değil.");
    }
    const session = this.hostSessions.get(parsed.sessionId);
    if (!session) throw new Error("Bu davete ait bağlantı bulunamadı. Yeni bir davet bağlantısı oluştur.");
    await session.pc.setRemoteDescription({
      type: "answer",
      sdp: parsed.description.sdp,
    });
  }

  private handleHostMessage(sessionId: string, message: RoomMessage): void {
    const session = this.hostSessions.get(sessionId);
    if (!session) return;

    if (message.type === "hello") {
      if (session.playerId) return;
      if (this.locked) {
        sendChannel(session.channel, { type: "error", message: "Oda yeni katılımlara kapalı." });
        session.channel.close();
        return;
      }
      const activeGuests = [...this.players.values()].filter((player) =>
        player.role === "guest" && (player.status === "pending" || player.status === "approved")
      ).length;
      if (activeGuests >= MAX_PLAYERS - 1) {
        sendChannel(session.channel, { type: "error", message: "Oda dolu. En fazla dört kişi oynayabilir." });
        session.channel.close();
        return;
      }
      const playerId = typeof message.playerId === "string" && /^[a-f0-9-]{20,64}$/i.test(message.playerId)
        ? message.playerId : randomId();
      const name = safeName(message.displayName) ? message.displayName : pickSafePlayerName();
      session.playerId = playerId;
      this.players.set(playerId, {
        id: playerId,
        name,
        role: "guest",
        status: "pending",
        position: null,
      });
      sendChannel(session.channel, { type: "room:waiting", playerId });
      this.publishPlayers();
      return;
    }

    const player = session.playerId ? this.players.get(session.playerId) : null;
    if (!player || player.status !== "approved") return;

    if (message.type === "player:move") {
      if (!safePosition(message.position)) return;
      const now = Date.now();
      if (now - session.lastMoveAt < 100) return;
      const next = message.position;
      if (player.position) {
        const elapsed = Math.max((now - session.lastMoveAt) / 1000, 0.1);
        const distance = Math.hypot(next.x - player.position.x, next.y - player.position.y, next.z - player.position.z);
        if (distance > 9 * elapsed + 0.8) return;
      }
      player.position = {
        x: next.x,
        y: next.y,
        z: next.z,
        yaw: Math.max(-Math.PI * 4, Math.min(Math.PI * 4, next.yaw)),
      };
      session.lastMoveAt = now;
      this.publishPlayers();
      return;
    }

    if (message.type === "block:edit") {
      const action = message.action;
      const block = message.block;
      const now = Date.now();
      if (now - session.lastEditAt < 100 || (action !== "place" && action !== "remove") || !safeBlock(block)) return;
      const position = player.position;
      if (!position || Math.hypot(block.x - position.x, block.y - position.y, block.z - position.z) > 8.5) return;
      const key = (value: BlockRecord) => `${value.x},${value.y},${value.z}`;
      const index = this.blocks.findIndex((value) => key(value) === key(block));
      if (action === "remove") {
        if (index < 0) return;
        this.blocks.splice(index, 1);
      } else {
        if (index >= 0 || this.blocks.length >= MAX_BLOCKS) return;
        this.blocks.push({ ...block });
      }
      session.lastEditAt = now;
      this.onMessage?.({ type: "block:edit", action, block });
      for (const other of this.hostSessions.values()) {
        if (other !== session && other.playerId && this.players.get(other.playerId)?.status === "approved") {
          sendChannel(other.channel, { type: "block:edit", action, block });
        }
      }
    }
    // There is deliberately no chat, voice, arbitrary relay or public matchmaking protocol.
  }

  private markPeerDisconnected(sessionId: string): void {
    const session = this.hostSessions.get(sessionId);
    if (!session) return;
    this.hostSessions.delete(sessionId);
    if (!session.playerId) return;
    const player = this.players.get(session.playerId);
    if (player && player.status !== "kicked") {
      player.status = "disconnected";
      player.position = null;
      this.publishPlayers();
    }
  }

  private publishPlayers(): void {
    const allPlayers = [...this.players.values()].map((player) => ({ ...player }));
    this.onMessage?.({ type: "players", players: allPlayers, locked: this.locked });
    for (const session of this.hostSessions.values()) {
      if (!session.playerId || session.channel.readyState !== "open") continue;
      const visible = allPlayers.filter((player) =>
        player.status === "approved" || player.id === session.playerId
      );
      sendChannel(session.channel, { type: "players", players: visible, locked: this.locked });
    }
  }

  sendMove(position: PlayerPosition): void {
    if (this.host) {
      this.hostPosition = position;
      const hostPlayer = this.players.get(this.playerId);
      if (hostPlayer) hostPlayer.position = position;
      this.publishPlayers();
    } else if (this.guestSession?.channel) {
      sendChannel(this.guestSession.channel, { type: "player:move", position });
    }
  }

  editBlock(action: "place" | "remove", block: BlockRecord): void {
    if (this.host) {
      const key = (value: BlockRecord) => `${value.x},${value.y},${value.z}`;
      const index = this.blocks.findIndex((value) => key(value) === key(block));
      if (action === "remove" && index >= 0) this.blocks.splice(index, 1);
      if (action === "place" && index < 0 && this.blocks.length < MAX_BLOCKS) this.blocks.push({ ...block });
      for (const session of this.hostSessions.values()) {
        if (session.playerId && this.players.get(session.playerId)?.status === "approved") {
          sendChannel(session.channel, { type: "block:edit", action, block });
        }
      }
    } else if (this.isApproved && this.guestSession?.channel) {
      sendChannel(this.guestSession.channel, { type: "block:edit", action, block });
    }
  }

  approve(playerId: string): void {
    if (!this.host) return;
    const player = this.players.get(playerId);
    if (!player || player.role !== "guest" || player.status !== "pending") return;
    const session = [...this.hostSessions.values()].find((item) => item.playerId === playerId);
    if (!session || session.channel.readyState !== "open") return;
    player.status = "approved";
    const chunkSize = 180;
    const totalChunks = Math.max(1, Math.ceil(this.blocks.length / chunkSize));
    sendChannel(session.channel, {
      type: "room:approved",
      playerId,
      seed: this.roomSeed,
      totalChunks,
    });
    for (let index = 0; index < totalChunks; index += 1) {
      sendChannel(session.channel, {
        type: "world:chunk",
        index,
        totalChunks,
        blocks: this.blocks.slice(index * chunkSize, (index + 1) * chunkSize),
      });
    }
    this.publishPlayers();
  }

  kick(playerId: string): void {
    if (!this.host) return;
    const player = this.players.get(playerId);
    if (!player || player.role !== "guest") return;
    player.status = "kicked";
    player.position = null;
    const entry = [...this.hostSessions.entries()].find(([, item]) => item.playerId === playerId);
    if (entry) {
      const [sessionId, session] = entry;
      this.hostSessions.delete(sessionId);
      sendChannel(session.channel, { type: "room:kicked" });
      session.channel.close();
      session.pc.close();
    }
    this.publishPlayers();
  }

  setLocked(locked: boolean): void {
    if (!this.host) return;
    this.locked = locked;
    for (const session of this.hostSessions.values()) {
      sendChannel(session.channel, { type: "room:locked", locked });
    }
    this.publishPlayers();
  }

  closeRoom(): void {
    if (!this.host) return;
    for (const session of this.hostSessions.values()) {
      sendChannel(session.channel, { type: "room:closed" });
      session.channel.close();
      session.pc.close();
    }
    this.hostSessions.clear();
    this.host = false;
    this.approved = false;
    this.players.clear();
    this.blocks = [];
  }

  disconnect(): void {
    if (this.host) this.closeRoom();
    this.guestSession?.channel?.close();
    this.guestSession?.pc.close();
    this.reset();
  }

  private reset(): void {
    for (const session of this.hostSessions.values()) {
      session.channel.close();
      session.pc.close();
    }
    this.hostSessions.clear();
    this.guestSession?.channel?.close();
    this.guestSession?.pc.close();
    this.guestSession = null;
    this.players.clear();
    this.blocks = [];
    this.roomSeed = 1337;
    this.playerId = "";
    this.playerName = "";
    this.host = false;
    this.locked = false;
    this.approved = false;
  }
}
