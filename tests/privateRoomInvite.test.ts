import { describe, expect, it, vi } from "vitest";
import { getOrCreatePrivateRoomCredentials } from "../src/game/privateRoomInvite";

function memoryStorage(initial?: string) {
  const values = new Map<string, string>();
  if (initial !== undefined) values.set("little-realms-private-room-v1", initial);
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => { values.set(key, value); },
    read: (key: string) => values.get(key),
  };
}

describe("stable private room invitation", () => {
  it("creates and persists one room address and secret for reuse", () => {
    const storage = memoryStorage();
    const createId = vi.fn()
      .mockReturnValueOnce("12345678-1234-4234-8234-123456789abc")
      .mockReturnValueOnce("abcdefab-cdef-4abc-8def-abcdefabcdef");

    const first = getOrCreatePrivateRoomCredentials(storage, createId);
    const second = getOrCreatePrivateRoomCredentials(storage, createId);

    expect(first).toEqual({
      roomId: "little-realms-private-12345678-1234-4234-8234-123456789abc",
      token: "abcdefab-cdef-4abc-8def-abcdefabcdef",
    });
    expect(second).toEqual(first);
    expect(createId).toHaveBeenCalledTimes(2);
  });

  it("replaces an invalid or damaged saved invitation", () => {
    const storage = memoryStorage('{"roomId":"wrong","token":"wrong"}');
    const createId = vi.fn()
      .mockReturnValueOnce("12345678-1234-4234-8234-123456789abc")
      .mockReturnValueOnce("abcdefab-cdef-4abc-8def-abcdefabcdef");

    const result = getOrCreatePrivateRoomCredentials(storage, createId);
    expect(result.roomId).toBe("little-realms-private-12345678-1234-4234-8234-123456789abc");
    expect(storage.read("little-realms-private-room-v1")).toContain(result.roomId);
  });

  it("still creates session credentials when storage is unavailable", () => {
    const blockedStorage = {
      getItem: () => { throw new Error("blocked"); },
      setItem: () => { throw new Error("blocked"); },
    };
    const createId = vi.fn()
      .mockReturnValueOnce("12345678-1234-4234-8234-123456789abc")
      .mockReturnValueOnce("abcdefab-cdef-4abc-8def-abcdefabcdef");

    expect(getOrCreatePrivateRoomCredentials(blockedStorage, createId)).toEqual({
      roomId: "little-realms-private-12345678-1234-4234-8234-123456789abc",
      token: "abcdefab-cdef-4abc-8def-abcdefabcdef",
    });
  });
});
