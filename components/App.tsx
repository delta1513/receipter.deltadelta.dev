"use client";

import { listenForInstallPrompt } from "@/lib/install";
import { useCallback, useEffect, useState } from "react";
import CameraTab from "./CameraTab";
import StorageTab from "./StorageTab";
import SettingsTab from "./SettingsTab";
import { CameraIcon, SettingsIcon, StorageIcon } from "./icons";
import { deleteExpiredReceipts, requestPersistence } from "@/lib/db";
import { startOcrQueue } from "@/lib/ocrQueue";
import { applyTheme, DEFAULT_SETTINGS, loadSettings, saveSettings } from "@/lib/settings";
import type { Settings } from "@/lib/types";

type Tab = "camera" | "storage" | "settings";
const WELCOME_KEY = "receipter.welcomed";

export default function App() {
  const [tab, setTab] = useState<Tab>("camera");
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [cameraKey, setCameraKey] = useState(0);
  const [version, setVersion] = useState(0);
  const [welcome, setWelcome] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);

  useEffect(() => {
    const s = loadSettings();
    const first = !localStorage.getItem(WELCOME_KEY);
    applyTheme(s.theme);
    queueMicrotask(() => {
      setSettings(s);
      if (first) setWelcome(true);
    });
    void requestPersistence();
    listenForInstallPrompt();
    if ("serviceWorker" in navigator && process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const idle = (window as unknown as { requestIdleCallback?: (f: () => void) => void }).requestIdleCallback ?? ((f: () => void) => setTimeout(f, 1500));
    idle(() => void startOcrQueue());
  }, []);

  // Delete receipts that are past their "Delete after" time: at start, on return to the app, and each hour.
  useEffect(() => {
    const purge = () =>
      void deleteExpiredReceipts()
        .then((n) => n && setVersion((v) => v + 1))
        .catch((e) => console.warn("[receipter] could not delete old receipts", e));
    const onVisible = () => document.visibilityState === "visible" && purge();
    purge();
    document.addEventListener("visibilitychange", onVisible);
    const timer = setInterval(purge, 60 * 60 * 1000);
    return () => {
      document.removeEventListener("visibilitychange", onVisible);
      clearInterval(timer);
    };
  }, []);

  const changeSettings = (s: Settings) => {
    setSettings(s);
    saveSettings(s);
    applyTheme(s.theme);
  };

  const toast = useCallback((msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg((m) => (m === msg ? null : m)), 3500);
  }, []);

  const dismissWelcome = () => {
    localStorage.setItem(WELCOME_KEY, "1");
    setWelcome(false);
  };

  const go = (t: Tab) => {
    if (t === "camera") setCameraKey((k) => k + 1); // cancels any camera step in progress
    setTab(t);
  };

  return (
    <div className="app">
      <main className="main">
        <div className="pane" hidden={tab !== "camera"}>
          <CameraTab key={cameraKey} active={tab === "camera"} onSaved={() => setVersion((v) => v + 1)} />
        </div>
        <div className="pane" hidden={tab !== "storage"}>
          <StorageTab active={tab === "storage"} version={version} onDataChanged={() => setVersion((v) => v + 1)} toast={toast} />
        </div>
        <div className="pane" hidden={tab !== "settings"}>
          <SettingsTab version={version} settings={settings} onChange={changeSettings} onDataChanged={() => setVersion((v) => v + 1)} toast={toast} />
        </div>
      </main>

      <nav className="tabbar" aria-label="Main">
        {([
          ["camera", "Camera", CameraIcon],
          ["storage", "Storage", StorageIcon],
          ["settings", "Settings", SettingsIcon],
        ] as const).map(([id, label, Icon]) => (
          <button key={id} className={tab === id ? "on" : ""} aria-current={tab === id ? "page" : undefined} onClick={() => go(id)}>
            <Icon size={26} />
            <span>{label}</span>
          </button>
        ))}
      </nav>

      {toastMsg && <div className="toast rise" role="status">{toastMsg}</div>}

      {welcome && (
        <div className="modal-backdrop fade-in" role="dialog" aria-modal="true" aria-label="Welcome">
          <div className="modal rise">
            <h2>Welcome to Receipter</h2>
            <p>Your receipts are stored on this device only. There is no account and nothing is uploaded.</p>
            <p>
              Because the app uses persistent browser storage, <strong>clearing your browser data will also delete your receipts</strong>.
            </p>
            <p>To keep a backup, use <strong>Export</strong> in Settings. You can restore it with <strong>Import</strong>.</p>
            <button className="btn primary large" onClick={dismissWelcome}>Got it</button>
          </div>
        </div>
      )}
    </div>
  );
}
