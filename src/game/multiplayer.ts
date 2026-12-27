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
  roomId: string;
  inviteToken: string;
};

type CreateRoomResponse = { roomId: string; hostSecret: string };
type JoinRoomResponse = {
  roomId: string;
  playerId: string;
  connectionTicket: string;
  status: "pending" | "approved";
};

const API_BASE = (import.meta.env.VITE_MULTIPLAYER_URL || "").trim().replace(/\/+$/, "");
const SAVED_HOST_ROOM_KEY = "little-realms:private-host-room:v1";
type SavedHostRoom = { roomId: string; hostSecret: string };

function readSavedHostRoom(): SavedHostRoom | null {
  try {
    const raw = localStorage.getItem(SAVED_HOST_ROOM_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const value = parsed as Partial<SavedHostRoom>;
    if (typeof value.roomId !== "string" || !/^[a-f0-9]{32}$/.test(value.roomId)
      || typeof value.hostSecret !== "string" || !/^[A-Za-z0-9_-]{40,80}$/.test(value.hostSecret)) {
      return null;
    }
    return { roomId: value.roomId, hostSecret: value.hostSecret };
  } catch {
    return null;
  }
}

function storeHostRoom(value: SavedHostRoom): void {
  try { localStorage.setItem(SAVED_HOST_ROOM_KEY, JSON.stringify(value)); }
  catch { /* The room still works for this tab; resuming may not be available. */ }
}

function clearStoredHostRoom(): void {
  try { localStorage.removeItem(SAVED_HOST_ROOM_KEY); } catch { /* Storage may be blocked. */ }
}

export function hasSavedHostRoom(): boolean {
  return readSavedHostRoom() !== null;
}

async function requestJson<T>(
  path: string,
  init: RequestInit,
): Promise<T> {
  if (!API_BASE) {
    throw new Error("Arkadaşlarla oynama sunucusu henüz bağlanmadı.");
  }
  let response: Response;
  try {
    response = await fetch(API_BASE + path, {
      ...init,
      cache: "no-store",
      credentials: "omit",
      headers: {
        "Content-Type": "application/json",
        ...init.headers,
      },
    });
  } catch {
    throw new Error("Oda sunucusuna ulaşılamadı. İnternet bağlantısını kontrol et.");
  }

  const result: unknown = await response.json().catch(() => null);
  if (!response.ok) {
    const message = result && typeof result === "object" && "error" in result
      ? String((result as { error: unknown }).error)
      : "İşlem tamamlanamadı.";
    throw new Error(message);
  }
  return result as T;
}

export function isMultiplayerConfigured(): boolean {
  return Boolean(API_BASE);
}

export function pickSafePlayerName(): string {
  const index = Math.floor(Math.random() * SAFE_PLAYER_NAMES.length);
  return SAFE_PLAYER_NAMES[index] ?? SAFE_PLAYER_NAMES[0];
}

export function readRoomInviteFromHash(): RoomInvite | null {
  if (!window.location.hash) return null;
  const params = new URLSearchParams(window.location.hash.slice(1));
  const roomId = params.get("room") || "";
  const inviteToken = params.get("invite") || "";
  if (!/^[a-f0-9]{32}$/.test(roomId) || !/^[A-Za-z0-9_-]{20,80}$/.test(inviteToken)) {
    return null;
  }
  window.history.replaceState(
    null,
    "",
    window.location.pathname + window.location.search,
  );
  return { roomId, inviteToken };
}

export class MultiplayerClient {
  private socket: WebSocket | null = null;
  private roomId = "";
  private hostSecret = "";
  private playerId = "";
  private approved = false;
  private host = false;
  private locked = false;
  onMessage: ((message: RoomMessage) => void) | null = null;

  get isConnected(): boolean {
    return this.socket?.readyState === WebSocket.OPEN;
  }

  get isApproved(): boolean {
    return this.approved && this.isConnected;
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
    world: { seed: number; blocks: Array<{ x: number; y: number; z: number; type: string }> },
    displayName: string,
  ): Promise<string> {
    this.reset();
    const created = await requestJson<CreateRoomResponse>("/api/rooms", {
      method: "POST",
      body: JSON.stringify(world),
    });
    this.roomId = created.roomId;
    this.hostSecret = created.hostSecret;
    this.host = true;
    storeHostRoom({ roomId: this.roomId, hostSecret: this.hostSecret });

    const joined = await requestJson<JoinRoomResponse>(
      "/api/rooms/" + this.roomId + "/join",
      {
        method: "POST",
        body: JSON.stringify({
          hostSecret: this.hostSecret,
          displayName,
        }),
      },
    );
    this.playerId = joined.playerId;
    this.connect(joined.connectionTicket);
    return this.createInviteLink();
  }

  async resumeHostRoom(displayName: string): Promise<void> {
    const saved = readSavedHostRoom();
    if (!saved) throw new Error("Bu cihazda devam ettirilecek özel oda bulunamadı.");
    this.reset();
    this.roomId = saved.roomId;
    this.hostSecret = saved.hostSecret;
    this.host = true;
    const joined = await requestJson<JoinRoomResponse>(
      "/api/rooms/" + this.roomId + "/join",
      {
        method: "POST",
        body: JSON.stringify({
          hostSecret: this.hostSecret,
          displayName,
        }),
      },
    );
    this.playerId = joined.playerId;
    this.connect(joined.connectionTicket);
  }

  async createInviteLink(): Promise<string> {
    if (!this.host || !this.roomId || !this.hostSecret) {
      throw new Error("Davet oluşturmak için oda sahibi olmalısın.");
    }
    const invite = await requestJson<{ inviteToken: string }>(
      "/api/rooms/" + this.roomId + "/invite",
      {
        method: "POST",
        headers: { Authorization: "Bearer " + this.hostSecret },
        body: "{}",
      },
    );
    const link = new URL(window.location.href);
    link.hash = new URLSearchParams({
      room: this.roomId,
      invite: invite.inviteToken,
    }).toString();
    return link.toString();
  }

  async joinRoom(
    invite: RoomInvite,
    displayName: string,
  ): Promise<void> {
    this.reset();
    this.roomId = invite.roomId;
    this.host = false;
    const joined = await requestJson<JoinRoomResponse>(
      "/api/rooms/" + this.roomId + "/join",
      {
        method: "POST",
        body: JSON.stringify({
          inviteToken: invite.inviteToken,
          displayName,
        }),
      },
    );
    this.playerId = joined.playerId;
    this.connect(joined.connectionTicket);
  }

  private connect(ticket: string): void {
    const socketUrl = API_BASE.replace(/^http:/, "ws:").replace(/^https:/, "wss:")
      + "/api/rooms/" + this.roomId + "/socket";
    const socket = new WebSocket(socketUrl);
    this.socket = socket;
    socket.addEventListener("open", () => {
      socket.send(JSON.stringify({ type: "auth", ticket }));
    });
    socket.addEventListener("message", (event: MessageEvent<string>) => {
      let message: RoomMessage;
      try {
        message = JSON.parse(event.data) as RoomMessage;
      } catch {
        return;
      }
      if (message.type === "room:approved") this.approved = true;
      if (message.type === "room:waiting") this.approved = false;
      if (message.type === "room:locked") this.locked = Boolean(message.locked);
      if (message.type === "players" && typeof message.locked === "boolean") this.locked = message.locked;
      if (message.type === "room:closed" || message.type === "room:kicked") {
        this.approved = false;
        this.socket = null;
        if (message.type === "room:closed" && this.host) clearStoredHostRoom();
      }
      this.onMessage?.(message);
    });
    socket.addEventListener("close", () => {
      this.approved = false;
      this.onMessage?.({ type: "connection:closed" });
    });
    socket.addEventListener("error", () => {
      this.onMessage?.({ type: "connection:error" });
    });
  }

  sendMove(position: PlayerPosition): void {
    this.send({ type: "player:move", position });
  }

  editBlock(action: "place" | "remove", block: { x: number; y: number; z: number; type: string }): void {
    this.send({ type: "block:edit", action, block });
  }

  approve(playerId: string): void {
    this.send({ type: "room:approve", playerId });
  }

  kick(playerId: string): void {
    this.send({ type: "room:kick", playerId });
  }

  setLocked(locked: boolean): void {
    this.send({ type: "room:lock", locked });
  }

  closeRoom(): void {
    this.send({ type: "room:close" });
    clearStoredHostRoom();
  }

  private send(value: object): void {
    if (this.socket?.readyState === WebSocket.OPEN) {
      this.socket.send(JSON.stringify(value));
    }
  }

  disconnect(): void {
    this.socket?.close(1000, "Oyuncu menüye döndü.");
    this.reset();
  }

  private reset(): void {
    this.socket?.close();
    this.socket = null;
    this.roomId = "";
    this.hostSecret = "";
    this.playerId = "";
    this.approved = false;
    this.host = false;
    this.locked = false;
  }
}
