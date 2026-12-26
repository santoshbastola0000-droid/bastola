"use client";

import { type ComponentType, useEffect, useState } from "react";
import { BackButton } from "@/components/common/BackButton";

export default function PublicProfilePage() {
  const [ProfileClient, setProfileClient] =
    useState<ComponentType | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let active = true;

    import("./ProfileClient")
      .then((module) => {
        if (active) {
          setProfileClient(() => module.default);
        }
      })
      .catch((error) => {
        console.error("Profile client chunk failed to load", error);
        if (active) setLoadFailed(true);
      });

    return () => {
      active = false;
    };
  }, []);

  if (loadFailed) {
    return (
      <main className="mx-auto flex min-h-[60vh] max-w-xl flex-col items-center justify-center px-6 text-center">
        <BackButton className="mb-4"/><h1 className="text-xl font-bold">Profile load हुन सकेन</h1>
        <p className="mt-2 text-sm text-muted-foreground">
          Profile component load गर्दा समस्या आयो। Page refresh गरेर फेरि प्रयास गर्नुहोस्।
        </p>
      </main>
    );
  }

  if (!ProfileClient) {
    return (
      <div className="mx-auto min-h-[500px] max-w-5xl p-4">
        <BackButton/><p className="mt-12 text-center text-sm text-muted-foreground">Loading profile...</p>
      </div>
    );
  }

  return <ProfileClient />;
}
