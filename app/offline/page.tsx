"use client";

import React from "react";
import { RefreshCw, ShieldCheck, WifiOff } from "lucide-react";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-[#111111] flex items-center justify-center px-5 py-10">
      <div className="w-full max-w-md rounded-2xl border border-[#3D3232] bg-[#292323] p-7 text-center shadow-2xl">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#641E26] text-[#E9DED6]">
          <ShieldCheck className="h-6 w-6" />
        </div>

        <div className="mt-5 inline-flex items-center gap-1.5 rounded-full bg-[#1C1818] border border-[#3D3232] px-3 py-1 text-[12px] font-medium text-[#A88B78]">
          <WifiOff className="h-3.5 w-3.5 text-[#9B4546]" />
          You are offline
        </div>

        <h1 className="mt-3 text-[20px] font-bold tracking-tight text-[#E9DED6]">
          Connection Required
        </h1>
        <p className="mt-2 text-[14px] leading-relaxed text-[#A88B78]">
          RH MINDS requires an active internet connection to load live
          attendance, leave requests, and workforce updates. Private employee
          data is not cached offline.
        </p>

        <button
          type="button"
          onClick={() => window.location.reload()}
          className="mt-6 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-lg bg-[#641E26] px-4 py-2.5 text-[14px] font-medium text-[#E9DED6] transition-colors hover:bg-[#81343A]"
        >
          <RefreshCw className="h-4 w-4" />
          Retry Connection
        </button>
      </div>
    </div>
  );
}
