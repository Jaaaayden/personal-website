import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  const dev = phase === PHASE_DEVELOPMENT_SERVER;
  return {
    // Emit a self-contained server bundle (.next/standalone) for Docker.
    // Run with `node server.js`; public/ and .next/static/ are not included
    // and must be copied in alongside it (the Dockerfile does this).
    output: "standalone",
    // No need to advertise the framework in every response.
    poweredByHeader: false,
    // Routes named page.dev.tsx / route.dev.ts (the blog editor) exist under
    // `npm run dev` only. The production build never sees them.
    pageExtensions: [...(dev ? ["dev.tsx", "dev.ts"] : []), "tsx", "ts"],
  };
}
