/**
 * Whether a request came to this machine by name. `npm run dev` only listens
 * here, so other devices can't connect at all; this stops a website that
 * points its own name at 127.0.0.1 from reaching the editor through a browser.
 */
export function isThisMachine(host: string | null): boolean {
  return /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host ?? "");
}

/** The refusal to send, or null when the request may go ahead. */
export function refuseOtherMachines(request: Request): Response | null {
  if (isThisMachine(request.headers.get("host"))) return null;
  return Response.json(
    { error: "open the editor on localhost to save" },
    { status: 403 },
  );
}
