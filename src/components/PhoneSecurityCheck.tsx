import { useEffect, useRef } from "react";

type Turnstile = {
  render: (element: HTMLElement, options: Record<string, unknown>) => string;
  remove: (id: string) => void;
};
type ChallengeWindow = Window & { turnstile?: Turnstile };

export function PhoneSecurityCheck({ siteKey, onToken }: { siteKey: string; onToken: (token: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const callback = useRef(onToken);
  callback.current = onToken;
  useEffect(() => {
    const win = window as ChallengeWindow;
    let id: string | undefined;
    const render = () => {
      if (!host.current || !win.turnstile || id) return;
      id = win.turnstile.render(host.current, {
        sitekey: siteKey, action: "phone_login", theme: "light", size: "flexible",
        callback: (token: string) => callback.current(token),
        "expired-callback": () => callback.current(""),
        "error-callback": () => callback.current(""),
      });
    };
    let script = document.querySelector<HTMLScriptElement>("script[data-phone-security]");
    if (!script) {
      script = document.createElement("script");
      script.src = "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.async = true;
      script.dataset["phoneSecurity"] = "true";
      document.head.appendChild(script);
    }
    script.addEventListener("load", render);
    render();
    return () => {
      script?.removeEventListener("load", render);
      if (id) win.turnstile?.remove(id);
    };
  }, [siteKey]);
  return <div className="min-h-16" aria-label="Security check"><div ref={host} /></div>;
}