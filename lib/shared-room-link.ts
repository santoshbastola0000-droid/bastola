import type { AvailableRoom } from "@/components/office/RoomAvailability";

export type SharedRoomResult =
  | { kind: "available"; room: AvailableRoom }
  | { kind: "unavailable" | "invalid" | "error" };

export const isRoomId = (id: string): boolean =>
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id);

export async function fetchSharedRoom(
  id: string,
  fetcher: typeof fetch = fetch,
  backend = process.env.NEXT_PUBLIC_BACKEND_URL || "https://api.roomkhoj.com",
): Promise<SharedRoomResult> {
  if (!isRoomId(id)) return { kind: "invalid" };
  try {
    const response = await fetcher(backend.replace(/\/$/, "") + "/office/availability/" + encodeURIComponent(id), { cache: "no-store", signal: AbortSignal.timeout(8000) });
    if (response.status === 404 || response.status === 410) return { kind: "unavailable" };
    if (!response.ok) return { kind: "error" };
    const payload = await response.json();
    const room = payload?.data ?? payload;
    if (!room || typeof room.id !== "string" || room.id.toLowerCase() !== id.toLowerCase() || room.status !== "AVAILABLE" || room.availabilityExpired === true) {
      return { kind: "unavailable" };
    }
    // Only copy the public listing fields; do not pass owner contact or exact address.
    const profile = room.matchProfile;
    return { kind: "available", room: {
      id: room.id, code: room.code, title: room.title,
      location: room.location, details: room.details, price: room.price,
      status: room.status, createdAt: room.createdAt, tiktokUrl: room.tiktokUrl,
      hasVideo: room.hasVideo, ownerName: "",
      matchProfile: profile ? {
        city: profile.city, area: profile.area, roomType: profile.roomType,
        capacity: profile.capacity, facilities: profile.facilities,
        occupancy: profile.occupancy, parkingVehicles: profile.parkingVehicles,
      } : undefined,
    } };
  } catch {
    return { kind: "error" };
  }
}
