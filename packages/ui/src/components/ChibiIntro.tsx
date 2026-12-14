"use client";

import { useEffect, useReducer, useRef, useState } from "react";
import { introStorage, markIntroSeen, transition } from "../intro";

type Media = { mp4: string; webm: string; poster: string; label: string };
type Props = Media & {
  storageKey: string;
  skipLabel: string;
  soundOnLabel: string;
  soundOffLabel: string;
  onFinish: () => void;
};

const cover = "absolute inset-0 h-full w-full object-cover";
const button = "rounded-full bg-black/80 px-5 py-3 font-bold text-white focus-visible:ring-4 focus-visible:ring-yellow-300";

function useIdleMotion() {
  const [mode, setMode] = useState<"waiting" | "reduce" | "ready">("waiting");
  useEffect(() => {
    const query = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    let cancel = () => {};
    function schedule() {
      cancel();
      if (query?.matches) {
        setMode("reduce");
        return;
      }
      setMode("waiting");
      const ready = () => setMode("ready");
      // Idle callbacks can run before the first paint. Give the poster a frame first.
      let frame = window.requestAnimationFrame(() => {
        frame = window.requestAnimationFrame(() => {
          if (window.requestIdleCallback) {
            const id = window.requestIdleCallback(ready, { timeout: 1000 });
            cancel = () => window.cancelIdleCallback(id);
          } else {
            const id = window.setTimeout(ready, 0);
            cancel = () => window.clearTimeout(id);
          }
        });
      });
      cancel = () => window.cancelAnimationFrame(frame);
    }
    schedule();
    query?.addEventListener?.("change", schedule);
    return () => {
      cancel();
      query?.removeEventListener?.("change", schedule);
    };
  }, []);
  return mode;
}

function Sources({ mp4, webm }: Media) {
  return <>
    <source src={mp4} type="video/mp4" />
    <source src={webm} type="video/webm" />
  </>;
}

/**
 * Shows the first launch until playback stops or the user skips it.
 * @param props The media, labels, launch marker and finish handler.
 * @returns The overlay or nothing after completion.
 */
export function ChibiIntro(props: Props) {
  const [state, send] = useReducer(transition, { kind: "idle" });
  const mode = useIdleMotion();
  const video = useRef<HTMLVideoElement>(null);
  const skip = useRef<HTMLButtonElement>(null);
  const notified = useRef(false);
  const [sound, setSound] = useState(false);
  const active = state.kind === "loading" || state.kind === "playing";
  const showVideo = mode === "ready" && active;
  const done = !active && state.kind !== "idle" && state.kind !== "poster";

  useEffect(() => {
    skip.current?.focus();
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") send("skip");
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);
  useEffect(() => {
    send(mode === "reduce" ? "reducedMotion" : "mounted");
  }, [mode]);
  useEffect(() => {
    if (!showVideo || !video.current) return;
    video.current.play().catch(() => send("error"));
  }, [showVideo]);
  useEffect(() => {
    if (state.kind === "poster") {
      const id = window.setTimeout(() => send("tick"), 2500);
      return () => window.clearTimeout(id);
    }
    if (active) {
      const id = window.setTimeout(() => send("stalled"), 6000);
      return () => window.clearTimeout(id);
    }
  }, [state, active]);
  const { storageKey, onFinish } = props;
  useEffect(() => {
    if (done && !notified.current) {
      notified.current = true;
      markIntroSeen(introStorage(), storageKey);
      onFinish();
    }
  }, [done, storageKey, onFinish]);

  if (done) return null;
  return (
    <div className="fixed inset-0 z-50 bg-black" role="dialog" aria-label={props.label}>
      <img className={cover} src={props.poster} alt="" />
      {showVideo && (
        <video ref={video} className={cover} muted playsInline preload="auto" poster={props.poster}
          onTimeUpdate={() => send("videoReady")} onEnded={() => send("ended")} onError={() => send("error")}>
          <Sources {...props} />
        </video>
      )}
      <div className="absolute right-4 top-4 flex gap-3">
        {showVideo && (
          <button type="button" className={button} aria-pressed={sound} onClick={() => {
            if (!video.current) return;
            video.current.muted = sound;
            setSound(!sound);
          }}>{sound ? props.soundOffLabel : props.soundOnLabel}</button>
        )}
        <button type="button" ref={skip} className={button} onClick={() => send("skip")}>{props.skipLabel}</button>
      </div>
    </div>
  );
}

/**
 * Shows a silent loading scene when motion is allowed.
 * @param props The media and accessible label.
 * @returns A poster with an optional loop.
 */
export function ChibiLoadingLoop(props: Media) {
  const mode = useIdleMotion();
  return (
    <div role="status" aria-label={props.label} className="relative aspect-video w-full overflow-hidden">
      <img className={cover} src={props.poster} alt="" />
      {mode === "ready" && (
        <video className={cover} poster={props.poster} autoPlay loop muted playsInline aria-hidden="true">
          <Sources {...props} />
        </video>
      )}
    </div>
  );
}
