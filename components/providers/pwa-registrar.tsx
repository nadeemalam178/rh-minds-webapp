"use client";

import React, { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";

export function PwaRegistrar() {
  const [waitingWorker, setWaitingWorker] = useState<ServiceWorker | null>(
    null
  );

  useEffect(() => {
    if (
      typeof window === "undefined" ||
      !("serviceWorker" in navigator)
    ) {
      return;
    }

    let refreshing = false;
    const handleControllerChange = () => {
      if (refreshing) return;
      refreshing = true;
      window.location.reload();
    };

    navigator.serviceWorker.addEventListener(
      "controllerchange",
      handleControllerChange
    );

    navigator.serviceWorker
      .register("/sw.js", { scope: "/" })
      .then((registration) => {
        if (registration.waiting) {
          setWaitingWorker(registration.waiting);
        }

        registration.addEventListener("updatefound", () => {
          const newWorker = registration.installing;
          if (!newWorker) return;

          newWorker.addEventListener("statechange", () => {
            if (
              newWorker.state === "installed" &&
              navigator.serviceWorker.controller
            ) {
              setWaitingWorker(newWorker);
            }
          });
        });
      })
      .catch(() => {
        // Non-fatal in unsupported contexts
      });

    return () => {
      navigator.serviceWorker.removeEventListener(
        "controllerchange",
        handleControllerChange
      );
    };
  }, []);

  if (!waitingWorker) return null;

  const handleUpdate = () => {
    waitingWorker.postMessage({ type: "SKIP_WAITING" });
  };

  return (
    <div className="fixed bottom-20 left-4 right-4 z-50 mx-auto max-w-md lg:bottom-5 lg:left-auto lg:right-5">
      <div className="flex items-center justify-between gap-3 rounded-xl border border-[#81343A] bg-[#292323] px-4 py-3 text-[#E9DED6] shadow-2xl">
        <p className="text-[13px] font-medium">
          A new version of RH MINDS is ready.
        </p>
        <button
          type="button"
          onClick={handleUpdate}
          className="inline-flex min-h-[36px] shrink-0 items-center gap-1.5 rounded-lg bg-[#641E26] px-3 py-1.5 text-[12px] font-semibold text-[#E9DED6] hover:bg-[#81343A]"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Update
        </button>
      </div>
    </div>
  );
}
