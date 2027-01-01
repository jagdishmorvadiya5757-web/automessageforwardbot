import { createServerFn } from "@tanstack/react-start";

export const getPhoneSecurityConfig = createServerFn({ method: "GET" }).handler(() => ({
  siteKey: process.env["TURNSTILE_SITE_KEY"] || "",
  configured: !!(process.env["TURNSTILE_SITE_KEY"] && process.env["TURNSTILE_SECRET_KEY"]),
  incomplete: !!(process.env["TURNSTILE_SITE_KEY"] || process.env["TURNSTILE_SECRET_KEY"])
    && !(process.env["TURNSTILE_SITE_KEY"] && process.env["TURNSTILE_SECRET_KEY"]),
}));