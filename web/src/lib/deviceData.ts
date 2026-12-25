/** Browser data that belongs to the signed-in account and must not outlive it (sign-out, deletion). */
export const LITE_DAILY_KEY = "odlet.lite.v2";

export function clearAccountData(storage?: Pick<Storage, "removeItem">): void {
  try {
    (storage ?? window.localStorage).removeItem(LITE_DAILY_KEY);
  } catch {
    /* storage blocked: nothing was saved either */
  }
}
