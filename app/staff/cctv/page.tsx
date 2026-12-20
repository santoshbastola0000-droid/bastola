"use client";

import { useEffect, useRef, useState } from "react";
import { privateApi } from "@/http/api/privateApi";

export default function OfficeCamera() {
  const video = useRef<HTMLVideoElement>(null);
  const [watch, setWatch] = useState(false);
  const [status, setStatus] = useState("Stopped");

  useEffect(() => {
    if (!watch) return;
    const player = video.current;
    if (!player || !window.RTCPeerConnection) {
      setStatus("WebRTC is unavailable in this browser");
      setWatch(false);
      return;
    }
    const pc = new RTCPeerConnection();
    const controller = new AbortController();
    const stop = (message: string) => {
      if (controller.signal.aborted) return;
      setStatus(message);
      setWatch(false);
    };
    const hide = () => {
      if (document.hidden) stop("Stopped");
    };
    document.addEventListener("visibilitychange", hide);
    const timeout = window.setTimeout(() => stop("Connection timed out"), 22000);
    pc.ontrack = ({ track }) => {
      player.srcObject = new MediaStream([track]);
      track.onended = () => stop("Stream ended");
    };
    pc.onconnectionstatechange = () => {
      if (pc.connectionState === "connected") {
        window.clearTimeout(timeout);
        setStatus("Connected");
      }
      if (["failed", "disconnected"].includes(pc.connectionState)) stop("Connection lost");
    };
    async function connect() {
      pc.addTransceiver("video", { direction: "recvonly" });
      await pc.setLocalDescription(await pc.createOffer());
      if (pc.iceGatheringState !== "complete") {
        await new Promise<void>((resolve) => {
          pc.onicegatheringstatechange = () => {
            if (pc.iceGatheringState === "complete") resolve();
          };
          controller.signal.addEventListener("abort", () => resolve(), { once: true });
        });
      }
      if (controller.signal.aborted) return;
      const { data } = await privateApi.post("/staff-tracking/cctv/view",
        { offer: pc.localDescription?.sdp }, { signal: controller.signal });
      const answer = data?.answer ?? data?.data?.answer;
      if (!controller.signal.aborted) await pc.setRemoteDescription({ type: "answer", sdp: answer });
    }
    void connect().catch(error => {
      stop(error?.response?.status === 403 ? "Access denied" :
        error?.response?.data?.message === "Camera not configured" ?
          "Camera not configured" : "Camera unavailable. Try again.");
    });
    return () => {
      controller.abort();
      window.clearTimeout(timeout);
      document.removeEventListener("visibilitychange", hide);
      pc.close();
      player.srcObject = null;
    };
  }, [watch]);

  return (
    <main className="mx-auto max-w-4xl space-y-4 p-5">
      <h1 className="text-2xl font-semibold">Office CCTV</h1>
      <video ref={video} className="aspect-video w-full rounded-xl bg-black" autoPlay muted playsInline controls disablePictureInPicture controlsList="nodownload noremoteplayback" />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span role="status">{status}</span>
        <button className="rounded-lg bg-red-600 px-5 py-2 font-medium text-white"
          onClick={() => {
            setStatus(watch ? "Stopped" : "Connecting…");
            setWatch(!watch);
          }}>{watch ? "Stop" : "Watch live"}</button>
      </div>
    </main>
  );
}
