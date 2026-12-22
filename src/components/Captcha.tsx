"use client";
import { useEffect, useImperativeHandle, useRef, type Ref } from "react";
import { SITE } from "@/lib/site";
import type { CaptchaHandle } from "@/lib/forms";

// Cloudflare Turnstile "are you a person" check. Shows nothing until SITE.turnstileSiteKey is set.
// The form reads the answer with ref.current.token() and the Apps Script confirms it with Cloudflare.
type Api = {
  render: (el: HTMLElement, o: Record<string, unknown>) => string;
  reset: (id: string) => void;
  remove: (id: string) => void;
};
const api = () => (window as unknown as { turnstile?: Api }).turnstile;

let loading: Promise<void> | null = null;
function load(): Promise<void> {
  if (api()) return Promise.resolve();
  if (!loading) {
    loading = new Promise<void>((ok, bad) => {
      const s = document.createElement("script");
      s.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      s.async = true;
      s.onload = () => ok();
      s.onerror = () => { loading = null; bad(new Error("turnstile")); };
      document.head.appendChild(s);
    });
  }
  return loading;
}

export function Captcha({ ref }: { ref?: Ref<CaptchaHandle> }) {
  const box = useRef<HTMLDivElement>(null);
  const id = useRef<string | null>(null);
  const token = useRef("");

  useImperativeHandle(ref, () => ({
    token: () => token.current,
    reset: () => { token.current = ""; const a = api(); if (a && id.current) { try { a.reset(id.current); } catch {} } },
  }), []);

  useEffect(() => {
    if (!SITE.turnstileSiteKey) return;
    let dead = false;
    load().then(() => {
      const a = api();
      if (dead || !a || !box.current || id.current) return;
      id.current = a.render(box.current, {
        sitekey: SITE.turnstileSiteKey,
        theme: "light",
        callback: (t: string) => { token.current = t; },
        "expired-callback": () => { token.current = ""; },
        "error-callback": () => { token.current = ""; },
      });
    }).catch(() => {});
    return () => {
      dead = true;
      const a = api();
      if (a && id.current) { try { a.remove(id.current); } catch {} }
      id.current = null;
      token.current = "";
    };
  }, []);

  if (!SITE.turnstileSiteKey) return null;
  return <div ref={box} className="captcha" />;
}
