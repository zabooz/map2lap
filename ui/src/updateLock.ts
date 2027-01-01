// The server sees a write only once its request arrives. Keep the gaps between
// successive Studio uploads covered in every window of the same browser too.
const name = "map2lap-update";
let pending = false;

export const draftPending = () => pending;

/** A second Studio window may open while the first is saving or waiting for an update to finish. */
export async function anotherDraftPending() {
  if (!navigator.locks) return false;
  try {
    const locks = await navigator.locks.query();
    return [...locks.held ?? [], ...locks.pending ?? []].some(lock => lock.name === name && lock.mode === "shared");
  } catch {
    return false;
  }
}

/** One shared lock per open draft, from the first edit through the last acknowledgement, including retries. */
export function holdDraft() {
  pending = true;
  let release!: () => void;
  const saved = new Promise<void>(resolve => { release = resolve; });
  const ready = new Promise<void>(start => {
    if (!navigator.locks) return start();
    void navigator.locks.request(name, {mode: "shared"}, () => {
      start();
      return saved;
    }).catch(() => start()); // Storage restrictions must not disable saving.
  });
  return {
    ready,
    release() {
      pending = false;
      release();
    },
  };
}

/** Never queue an update that could restart the app long after the confirmation dialog closed. */
export async function updateWhenSaved(install: () => Promise<void>, busy: () => void) {
  if (pending) return busy();
  if (!navigator.locks) return install();
  await navigator.locks.request(name, {ifAvailable: true}, lock => lock ? install() : busy());
}
