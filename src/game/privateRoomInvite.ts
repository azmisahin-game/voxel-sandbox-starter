export type PrivateRoomCredentials = { roomId: string; token: string };

type CredentialStorage = Pick<Storage, "getItem" | "setItem">;

const STORAGE_KEY = "little-realms-private-room-v1";
const UUID_PATTERN = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const ROOM_ID_PATTERN = new RegExp("^little-realms-private-" + UUID_PATTERN + "$", "i");
const TOKEN_PATTERN = new RegExp("^" + UUID_PATTERN + "$", "i");

function isCredentials(value: unknown): value is PrivateRoomCredentials {
  if (!value || typeof value !== "object") return false;
  const credentials = value as Partial<PrivateRoomCredentials>;
  return typeof credentials.roomId === "string" && ROOM_ID_PATTERN.test(credentials.roomId)
    && typeof credentials.token === "string" && TOKEN_PATTERN.test(credentials.token);
}

/**
 * Keep a private-room address stable on the owner's browser profile.
 * The room is still hosted by the owner's active browser session; this only
 * preserves its address and invitation secret between sessions.
 */
export function getOrCreatePrivateRoomCredentials(
  storage: CredentialStorage | null,
  createId: () => string = () => globalThis.crypto.randomUUID(),
): PrivateRoomCredentials {
  if (storage) {
    try {
      const stored = storage.getItem(STORAGE_KEY);
      if (stored) {
        const parsed: unknown = JSON.parse(stored);
        if (isCredentials(parsed)) return parsed;
      }
    } catch {
      // Storage may be blocked or contain invalid JSON; create session credentials below.
    }
  }

  const credentials = {
    roomId: "little-realms-private-" + createId(),
    token: createId(),
  };
  if (storage) {
    try {
      storage.setItem(STORAGE_KEY, JSON.stringify(credentials));
    } catch {
      // The invitation remains usable for this session if persistence is unavailable.
    }
  }
  return credentials;
}
