import type { Metadata } from "next";
import { HotelsScreen } from "@/components/hotels/HotelsScreen";
export const metadata: Metadata = { title: "Hotels & booking | RoomKhoj", description: "Find a hotel room and request your stay with RoomKhoj." };
export default function HotelsPage(){return <HotelsScreen/>;}
