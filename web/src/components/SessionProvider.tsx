"use client";

import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { backendReachable, fetchMyProfile } from "@/lib/api";
import { getBrowserSupabase } from "@/lib/supabase/client";
import type { Profile } from "@/lib/types";

interface SessionState {
  ready: boolean;
  online: boolean;
  userId: string | null;
  profile: Profile | null;
  /** Set when the backend is reachable but loading the profile failed (M7). */
  error: string | null;
  refresh: () => Promise<void>;
}

const Ctx = createContext<SessionState>({ ready: false, online: false, userId: null, profile: null, error: null, refresh: async () => {} });

export function useSession() {
  return useContext(Ctx);
}

/** Pauses between reconnect attempts while the server does not answer; the last one repeats. */
const RETRY_MS = [5_000, 10_000, 20_000, 60_000];

export function SessionProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<Omit<SessionState, "refresh">>({ ready: false, online: false, userId: null, profile: null, error: null });

  const refresh = useCallback(async () => {
    const online = await backendReachable();
    const client = getBrowserSupabase();
    const userId = online && client ? ((await client.auth.getSession()).data.session?.user.id ?? null) : null;
    let profile: Profile | null = null;
    let error: string | null = null;
    try {
      profile = userId ? await fetchMyProfile() : null;
    } catch (e) {
      error = e instanceof Error ? e.message : "Could not load your profile.";
    }
    setState({ ready: true, online, userId, profile, error });
  }, []);

  useEffect(() => {
    void refresh();
    const client = getBrowserSupabase();
    const sub = client?.auth.onAuthStateChange(() => void refresh());
    return () => sub?.data.subscription.unsubscribe();
  }, [refresh]);

  // One slow or failed probe must not leave a signed-in player as "GUEST" until they reload.
  const offline = state.ready && !state.online;
  useEffect(() => {
    if (!offline || !getBrowserSupabase()) return;
    let attempt = 0;
    let timer = 0;
    let stopped = false;
    const schedule = () => {
      if (stopped) return;
      timer = window.setTimeout(() => {
        attempt++;
        void refresh().finally(schedule);
      }, RETRY_MS[Math.min(attempt, RETRY_MS.length - 1)]);
    };
    const now = () => void refresh();
    schedule();
    window.addEventListener("online", now);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.removeEventListener("online", now);
    };
  }, [offline, refresh]);

  return <Ctx.Provider value={{ ...state, refresh }}>{children}</Ctx.Provider>;
}
