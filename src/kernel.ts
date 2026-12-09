import "dotenv/config";
import Kernel from "@onkernel/sdk";

let client: Kernel | undefined;
export const kernel = (): Kernel => (client ??= new Kernel()); // reads KERNEL_API_KEY on first use

// For recording demos: DEMO_PAUSE_SEC=15 waits after printing the live view link
// (so you can open it) and again before closing the browser. Keep 0 for benchmarks.
const PAUSE = Number(process.env.DEMO_PAUSE_SEC || 0) * 1000;
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export type Session = {
  id: string;
  cdpWsUrl: string;
  liveViewUrl?: string;
  replayId?: string;
};

export async function openSession(): Promise<Session> {
  const b = await kernel().browsers.create({ timeout_seconds: 300 });
  const s: Session = { id: b.session_id, cdpWsUrl: b.cdp_ws_url, liveViewUrl: b.browser_live_view_url };
  if (process.env.KERNEL_RECORD === "1") {
    const r = await kernel().browsers.replays.start(s.id);
    s.replayId = r.replay_id;
  }
  if (PAUSE) {
    console.log("live view:", s.liveViewUrl);
    console.log(`(demo pause: open the live view now, starting in ${PAUSE / 1000}s)`);
    await sleep(PAUSE);
  }
  return s;
}

export async function closeSession(s: Session): Promise<string | undefined> {
  if (PAUSE) await sleep(PAUSE);
  let replayUrl: string | undefined;
  if (s.replayId) {
    try {
      await kernel().browsers.replays.stop(s.replayId, { id_or_name: s.id });
      const list = await kernel().browsers.replays.list(s.id);
      replayUrl = (list as { replay_id: string; replay_view_url?: string }[])
        .find((r) => r.replay_id === s.replayId)?.replay_view_url;
    } catch (e) {
      console.warn("Could not stop/list replay:", (e as Error).message);
    }
  }
  await kernel().browsers.deleteByID(s.id);
  return replayUrl;
}