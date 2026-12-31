# Game Club

## Anonymous multiplayer seat recovery

Private rooms assign a 256-bit seat token and a separate private recovery code. The browser stores its own credentials locally; the server stores their SHA-256 hashes. Refresh the game URL to automatically resume the same seat or select **Resume games** from the homepage. Use **Private recovery code** to copy the code and **Recover from another device** to transfer the seat. Recovery rotates both credentials and invalidates the old device. Never share a private recovery code with others.

A single active browser document controls a seat. Other players can continue turn-based games until the disconnected player's turn arrives. The host can enable a temporary bot after 60 seconds following disconnect detection; the original player immediately recovers the current seat and state on authenticated resume. Real-time racing pauses on a missing human rider until they resume or the host enables a temporary bot. When no humans remain connected, gameplay is suspended. Host privileges migrate after 60 seconds to a connected human, and bots cannot permanently remove a player's reservation. Leaving explicitly offers temporary departure or permanent surrender.

Presence is detected from authenticated polling (20-second inactivity threshold) or racing WebSocket disconnect/heartbeat. Inactive unfinished rooms expire after 24 hours with no connected humans; completed results remain for up to seven days in memory. Completed turn-based matches retain up to five recent result snapshots in the same room while the room exists. Action IDs, match IDs and revisions protect against accidental duplicate/stale actions.

**Free hosting limitation:** Game rooms and credential hashes are held in the running server process. As explicitly selected by the owner, this release adds no paid datastore or hosting upgrades. If Render restarts, spins down, replaces, or redeploys the service, in-progress rooms and results can be lost. The 24-hour and seven-day windows are maximum retention periods while the same process stays alive, not durable-storage guarantees. Previously created rooms cannot be migrated from the old in-memory service on deployment.

## Testing

- `npm test` — existing engine, HTTP and racing WebSocket regression tests plus multiplayer recovery integration.
- `npm install --no-save playwright@1.51.1`, `npx playwright install --with-deps chromium`, `node test-recovery-browser.cjs` — four real browsers across desktop/mobile, refresh, temporary outage, takeover, closing/reopening, cross-device recovery and intentional departure.
- Test-only environment timings are enabled solely when `NODE_ENV=test`. Production uses 20-second detection, a 60-second recovery window, 24-hour inactivity and seven-day results retention.
