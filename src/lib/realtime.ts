import { EventEmitter } from "events";

export interface RealtimeEvent {
  type:
    | "message:new"
    | "notification:new"
    | "announcement:new"
    | "assignment:updated"
    | "calendar:updated"
    | "whiteboard:sync"
    | "classroom:join"
    | "classroom:leave"
    | "classroom:signal"
    | "classroom:chat"
    | "classroom:hand";
  targetUserIds?: string[]; // If omitted, broadcast to all connected authenticated clients
  payload: Record<string, unknown>;
  timestamp: string;
}

const globalForRealtime = globalThis as unknown as {
  aritmaBus: EventEmitter | undefined;
};

export const realtimeBus = globalForRealtime.aritmaBus ?? new EventEmitter();
realtimeBus.setMaxListeners(200);

if (process.env.NODE_ENV !== "production") {
  globalForRealtime.aritmaBus = realtimeBus;
}

export function emitRealtime(
  type: RealtimeEvent["type"],
  payload: Record<string, unknown>,
  targetUserIds?: string[]
) {
  const event: RealtimeEvent = {
    type,
    targetUserIds,
    payload,
    timestamp: new Date().toISOString(),
  };
  realtimeBus.emit("event", event);
}
