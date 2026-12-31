"use client";

import { useState } from "react";
import Link from "next/link";
import { NavBar } from "@/components/common/navbar";
import { AvailabilityCard } from "@/components/office/RoomAvailability";
import { RoomListingDetails } from "@/components/office/RoomListingDetails";
import { useUserStore } from "@/stores/user-store";
import type { SharedRoomResult } from "@/lib/shared-room-link";

export function SharedRoomScreen({ result }: { result: SharedRoomResult }) {
  const user = useUserStore(state => state.user);
  const [details, setDetails] = useState(false);
  const room = result.kind === "available" ? result.room : null;

  function openDetails() {
    if (!room) return;
    if (!user) {
      sessionStorage.setItem("roomkhoj_post_auth_redirect", "/rooms?room=" + encodeURIComponent(room.id));
      window.dispatchEvent(new Event("roomkhoj:open-login"));
      return;
    }
    setDetails(true);
  }

  return <><NavBar solid/><main className="min-h-screen bg-background px-3 pt-20 pb-28 sm:px-5">
    <div className="mx-auto max-w-xl space-y-4">
      <Link href="/rooms" className="inline-flex min-h-10 items-center text-sm font-semibold text-primary">← सबै कोठा हेर्नुहोस्</Link>
      {room ? <>
        <h1 className="text-xl font-bold">तपाईंलाई पठाइएको कोठा</h1>
        <AvailabilityCard room={room} hideContact onSelect={openDetails}/>
        {user && details && <RoomListingDetails room={room} onClose={() => setDetails(false)}/>}
      </> : <section className="rounded-xl border border-border bg-card p-5 text-card-foreground">
        <h1 className="text-lg font-bold">{result.kind === "invalid" ? "कोठाको लिंक मिलेन" : result.kind === "error" ? "अहिले विवरण लोड हुन सकेन" : "यो कोठा अहिले उपलब्ध छैन"}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{result.kind === "error" ? "कृपया पुनः प्रयास गर्नुहोस्।" : "अन्य उपलब्ध कोठा खोज्न तलको बटन थिच्नुहोस्।"}</p>
        {result.kind === "error" && <button onClick={() => window.location.reload()} className="mt-3 mr-2 rounded-lg border px-4 py-2 text-sm font-semibold">फेरि प्रयास गर्नुहोस्</button>}
        <Link href="/rooms" className="mt-3 inline-block rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground">उपलब्ध कोठाहरू</Link>
      </section>}
    </div>
  </main></>;
}
