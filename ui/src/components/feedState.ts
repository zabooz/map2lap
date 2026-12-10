export type Feed = {state: "off" | "connecting" | "open"; silent_s: number | null; error?: string | null};

/** Whether local poll failures or silence on the site stream warrant a notice. Before the first byte,
 * waitingSeconds counts from the first request. Pure. */
export function feedOffline(feed: Feed | undefined, localFailures: number, waitingSeconds: number): boolean {
  return !!feed?.error || localFailures >= 2 || (!!feed && feed.state !== "open" && (feed.silent_s ?? waitingSeconds) >= 10);
}
