/** `next dev` also listens on the local network; only this machine may write.
 *  Returns the refusal to send, or null when the request may go ahead. */
export function refuseOtherMachines(request: Request): Response | null {
  const host = request.headers.get("host") ?? "";
  if (/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(host)) return null;
  return Response.json(
    { error: "open the editor on localhost to save" },
    { status: 403 },
  );
}
