import { RoomBrowseScreen } from "@/components/rooms/RoomBrowseScreen";
import { SharedRoomScreen } from "@/components/rooms/SharedRoomScreen";
import { fetchSharedRoom } from "@/lib/shared-room-link";

export default async function RoomsPage({ searchParams }: { searchParams: Promise<{ room?: string | string[] }> }) {
  const { room } = await searchParams;
  if (room === undefined) return <RoomBrowseScreen/>;
  const result = typeof room === "string" ? await fetchSharedRoom(room) : { kind: "invalid" } as const;
  return <SharedRoomScreen result={result}/>;
}
