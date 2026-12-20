"use client";

import { useEffect, useState } from "react";
import { canPromptInstall, detectPlatform, isStandalone, onInstallChange, promptInstall, type Platform } from "@/lib/install";
import Tip from "./Tip";
import { BookmarkIcon, CheckIcon, HomeScreenIcon } from "./icons";

const homeSteps: Record<Platform, string> = {
  ios: "In Safari, tap the Share button, then “Add to Home Screen”.",
  android: "Open the browser menu (⋮), then tap “Add to Home screen” or “Install app”.",
  mac: "In Safari, choose File › Add to Dock. In Chrome, use the install icon in the address bar.",
  other: "Use the install icon in the address bar, or the browser menu › “Install app”.",
};

export default function InstallCard({ toast }: { toast: (m: string) => void }) {
  const [platform, setPlatform] = useState<Platform>("other");
  const [installed, setInstalled] = useState(false);
  const [canPrompt, setCanPrompt] = useState(false);
  const [help, setHelp] = useState<"home" | "bookmark" | null>(null);

  useEffect(() => {
    const sync = () => {
      setPlatform(detectPlatform());
      setInstalled(isStandalone());
      setCanPrompt(canPromptInstall());
    };
    void Promise.resolve().then(sync);
    return onInstallChange(sync);
  }, []);

  const addHome = async () => {
    if (canPrompt) {
      if (await promptInstall()) toast("Receipter added to your home screen.");
      return;
    }
    setHelp(help === "home" ? null : "home");
  };

  const bookmarkKey = platform === "mac" || platform === "ios" ? "⌘ D" : "Ctrl D";
  const bookmarkStep =
    platform === "ios" || platform === "android"
      ? "Open the browser menu and tap the star or “Add bookmark”."
      : `Press ${bookmarkKey}, or click the star in the address bar.`;

  return (
    <div className="panel">
      <span className="title-tip">
        <span className="title-icon"><HomeScreenIcon size={20} /></span>
        <strong>Keep Receipter handy</strong>
        <Tip label="Keep Receipter handy" text="Add Receipter to your home screen to open it like an app, full screen and offline. Or bookmark it in your browser." />
      </span>
      {installed ? (
        <p className="installed muted">
          <CheckIcon size={18} /> Installed on this device
        </p>
      ) : (
        <>
          <div className="btn-grid">
            <button className={`btn${help === "home" ? " on" : ""}`} onClick={addHome}>
              <HomeScreenIcon /> Home screen
            </button>
            <button className={`btn${help === "bookmark" ? " on" : ""}`} onClick={() => setHelp(help === "bookmark" ? null : "bookmark")}>
              <BookmarkIcon /> Bookmark
            </button>
          </div>
          {help && (
            <p key={help} className="install-help fade-in">
              {help === "home" ? homeSteps[platform] : bookmarkStep}
            </p>
          )}
        </>
      )}
    </div>
  );
}
