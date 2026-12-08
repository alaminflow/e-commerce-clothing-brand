"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { api, setCsrfToken } from "@/lib/client-api";

const links = [
  { href: "/admin", label: "Dashboard" },
  { href: "/admin/products", label: "Products" },
  { href: "/admin/orders", label: "Orders" },
  { href: "/admin/reviews", label: "Reviews" },
  { href: "/admin/discounts", label: "Discounts" },
  { href: "/admin/newsletter", label: "Newsletter" },
  { href: "/admin/messages", label: "Messages" },
];

/**
 * The admin shell. It is only shown after the API has confirmed the session is
 * an admin; a customer who reaches this page is redirected.
 */
export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<"checking" | "denied" | "ok">("checking");
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    let cancelled = false;
    api<{ user: { role: string } }>("auth/me").then((result) => {
      if (cancelled) return;
      if (!result.ok) {
        router.push(`/login?next=${encodeURIComponent(pathname)}`);
        return;
      }
      if (result.data.user.role !== "admin") {
        router.push("/login?next=/admin&denied=1");
        return;
      }
      setState("ok");
    });
    return () => {
      cancelled = true;
    };
  }, [pathname, router]);

  async function logout() {
    const result = await api<{ ok: boolean }>("auth/logout", { method: "POST" });
    if (result.ok) {
      setCsrfToken(null);
      router.push("/");
    }
  }

  if (state !== "ok") {
    return (
      <div className="shell admin-loading">
        <p>{state === "checking" ? "Checking your account…" : "You do not have access."}</p>
      </div>
    );
  }

  return (
    <div className="shell admin-shell">
      <aside className="admin-nav" aria-label="Admin">
        <p className="eyebrow">Rime admin</p>
        <nav>
          {links.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={
                pathname === link.href || (link.href !== "/admin" && pathname.startsWith(link.href))
                  ? "is-active"
                  : ""
              }
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="admin-nav-foot">
          <Link href="/" className="link-quiet">
            View storefront
          </Link>
          <button type="button" className="link-quiet" onClick={logout}>
            Sign out
          </button>
        </div>
      </aside>
      <div className="admin-main">{children}</div>
    </div>
  );
}
