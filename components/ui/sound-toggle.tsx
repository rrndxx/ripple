"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";

import { Button } from "@/components/ui/button";
import { isSoundEnabled, setSoundEnabled } from "@/lib/sound";

export function SoundToggle() {
  const [enabled, setEnabled] = useState(isSoundEnabled());

  useEffect(() => {
    const onChanged = (event: Event) => {
      const customEvent = event as CustomEvent<{ enabled: boolean }>;
      setEnabled(Boolean(customEvent.detail?.enabled));
    };

    window.addEventListener("sound-setting-changed", onChanged as EventListener);

    return () => {
      window.removeEventListener("sound-setting-changed", onChanged as EventListener);
    };
  }, []);

  return (
    <div className="fixed bottom-4 right-4 z-50">
      <Button
        type="button"
        size="icon"
        variant="outline"
        className="animate-rise-in rounded-full border-blue-200 bg-white/95 shadow-md"
        onClick={() => setSoundEnabled(!enabled)}
        aria-label={enabled ? "Mute sounds" : "Enable sounds"}
        title={enabled ? "Sound On" : "Sound Off"}
      >
        {enabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
      </Button>
    </div>
  );
}
