"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, type SessionUser } from "@/lib/client-api";

const links = [
  { href: "/account", label: "Overview" },
  { href: "/account/orders", label: "Orders" },
  { href: "/account/wishlist", label: "Wishlist" },
  { href: "/account/addresses", label: "Addresses" },
];

/**
 * Account shell. Every page under /account requires a session; the API returns
 * 401 otherwise, which sends the visitor to the login page.
 */
export default function AccountLayout({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "ok">("checking");
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    api<{ user: SessionUser }>("auth/me").then((result) => {
      if (!result.ok) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      setState("ok");
    });
  }, [pathname, router]);

  async function logout() {
    await api("auth/logout", { method: "POST" });
    router.push("/");
  }

  if (state !== "ok") {
    return (
      <div className="shell admin-loading">
        <p>Checking your account…</p>
      </div>
    );
  }

  return (
    <div className="shell account-shell">
      <aside className="account-nav" aria-label="Account">
        <p className="eyebrow">Your account</p>
        <nav>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={pathname === link.href ? "is-active" : ""}
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <button type="button" className="link-quiet" onClick={logout}>
          Sign out
        </button>
      </aside>
      <div className="account-main">{children}</div>
    </div>
  );
}
