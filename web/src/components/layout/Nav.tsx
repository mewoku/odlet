"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { PixelIcon, type IconName } from "../ui/PixelIcon";
import { useSession } from "../SessionProvider";
import { formatShards } from "@/lib/economy";
import { WalletConnect } from "../wallet/WalletConnect";

const NAV: { href: string; label: string; icon: IconName; color: string; also?: string[] }[] = [
  { href: "/play", label: "Play", icon: "play", color: "var(--lab-accent)" },
  { href: "/daily", label: "Daily", icon: "bolt", color: "var(--pattern-accent)" },
  { href: "/bosses", label: "Bosses", icon: "skull", color: "var(--boss-accent)" },
  { href: "/market", label: "Shop", icon: "shop", color: "var(--link-accent)" },
  { href: "/inventory", label: "Me", icon: "me", color: "var(--forest-accent)", also: ["/friends", "/leaderboard", "/u", "/login"] },
];

function isActive(path: string, item: { href: string; also?: string[] }) {
  return [item.href, ...(item.also ?? [])].some((h) => path === h || path.startsWith(h + "/"));
}

export function Logo({ size = 20 }: { size?: number }) {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="Odlet home">
      {/* eslint-disable-next-line @next/next/no-img-element -- tiny pixel-art mark, no optimisation wanted */}
      <img src="/brand/odlet-mark.png" alt="" aria-hidden="true" width={36} height={36} className="pixelated size-9" style={{ filter: "drop-shadow(0 0 8px rgb(17 197 179 / 0.45))" }} />
      <span className="font-pixel text-text group-hover:text-teal" style={{ fontSize: size, lineHeight: `${size}px` }}>
        ODLET
      </span>
    </Link>
  );
}

export function SiteHeader() {
  const path = usePathname();
  const { profile, online, ready, error } = useSession();
  return (
    <header className={`${path === "/play" ? "md:sticky" : "sticky"} top-0 z-40 border-b-2 border-line bg-[rgb(7_8_11/0.82)] backdrop-blur-[6px]`}>
      <div className="mx-auto flex h-16 max-w-[1200px] items-center gap-4 px-4">
        <Logo />
        <nav aria-label="Primary" className="ml-6 hidden items-center gap-1 md:flex">
          {NAV.map((n) => {
            const active = isActive(path, n);
            return (
              <Link
                key={n.href}
                href={n.href}
                aria-current={active ? "page" : undefined}
                className={`flex h-10 items-center gap-2 px-3 font-label text-[13px] uppercase transition-colors ${active ? "text-text" : "text-muted hover:text-text"}`}
                style={active ? { color: n.color, boxShadow: `inset 0 -2px 0 0 ${n.color}` } : undefined}
              >
                <PixelIcon name={n.icon} size={16} />
                {n.label}
              </Link>
            );
          })}
        </nav>
        <div className="ml-auto flex items-center gap-3">
          {ready && profile && (
            <Link href={`/u/${profile.handle}`} className="hidden items-center gap-2 font-label text-[13px] text-yellow sm:flex" title="Shards">
              <PixelIcon name="shard" size={16} />
              <span className="tabular">{formatShards(profile.shards)}</span>
            </Link>
          )}
          {ready && error && (
            <span role="alert" title={error} className="font-label text-[12px] text-danger">
              PROFILE ERROR
            </span>
          )}
          {ready && !profile && !error && (
            <Link href="/login" className="font-label text-[13px] uppercase text-muted hover:text-text">
              {online ? "Sign in" : "Guest"}
            </Link>
          )}
          <div className="hidden sm:block">
            <WalletConnect size="sm" />
          </div>
        </div>
      </div>
    </header>
  );
}

export function BottomNav() {
  const path = usePathname();
  // The game has its own tab bar at the bottom of the screen: on /play the site bar ends the page instead of covering it.
  const place = path === "/play" ? "relative" : "fixed inset-x-0 bottom-0";
  return (
    <nav
      aria-label="Primary"
      className={`${place} z-40 border-t-2 border-line bg-[rgb(7_8_11/0.92)] pb-[env(safe-area-inset-bottom)] backdrop-blur-[6px] md:hidden`}
    >
      <ul className="mx-auto grid h-[72px] max-w-[480px] grid-cols-5">
        {NAV.map((n) => {
          const active = isActive(path, n);
          return (
            <li key={n.href}>
              <Link
                href={n.href}
                aria-current={active ? "page" : undefined}
                className="flex h-full flex-col items-center justify-center gap-1 font-label text-[12px] uppercase"
                style={{ color: active ? n.color : "var(--muted)" }}
              >
                <span
                  className="grid size-8 place-items-center"
                  style={active ? { background: `color-mix(in srgb, ${n.color} 18%, transparent)`, boxShadow: `0 0 12px -2px ${n.color}` } : undefined}
                >
                  <PixelIcon name={n.icon} size={16} />
                </span>
                {n.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
