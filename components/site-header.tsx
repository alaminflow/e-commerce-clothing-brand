"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useCart } from "@/lib/cart";
import { BagIcon, CloseIcon, MenuIcon } from "@/components/icons";

const nav = [
  { href: "/shop", label: "Shop all" },
  { href: "/shop?category=Outerwear", label: "Outerwear" },
  { href: "/shop?category=Knitwear", label: "Knitwear" },
  { href: "/shop?category=Accessories", label: "Accessories" },
];

export function SiteHeader() {
  const { count, openCart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const regions = [
      document.querySelector("main"),
      document.querySelector(".site-footer"),
      document.querySelector(".site-header"),
    ].filter(Boolean) as HTMLElement[];
    regions.forEach((region) => {
      region.inert = true;
    });

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    window.addEventListener("keydown", onKey);
    closeRef.current?.focus();

    return () => {
      regions.forEach((region) => {
        region.inert = false;
      });
      window.removeEventListener("keydown", onKey);
      triggerRef.current?.focus();
    };
  }, [menuOpen]);

  return (
    <>
      <div className="announcement">
        <p>
          Winter 26 is here — complimentary shipping on orders over $200
        </p>
      </div>

      <header className="site-header">
        <div className="shell header-inner">
          <button
            ref={triggerRef}
            type="button"
            className="icon-button menu-toggle"
            aria-label="Open menu"
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(true)}
          >
            <MenuIcon className="icon" />
          </button>

          <Link href="/" className="wordmark" aria-label="Rime — home">
            Rime
          </Link>

          <nav className="primary-nav" aria-label="Primary">
            {nav.map((item) => (
              <Link key={item.href} href={item.href} className="nav-link">
                {item.label}
              </Link>
            ))}
          </nav>

          <div className="header-actions">
            <span className="header-note">Ships worldwide</span>
            <button
              type="button"
              className="bag-button"
              onClick={openCart}
              aria-label={`Open bag, ${count} ${count === 1 ? "item" : "items"}`}
            >
              <BagIcon className="icon" />
              <span>Bag</span>
              <span className="bag-count" aria-hidden="true">
                {count}
              </span>
            </button>
          </div>
        </div>
      </header>

      <div
        className={`mobile-menu${menuOpen ? " is-open" : ""}`}
        aria-hidden={!menuOpen}
        role="dialog"
        aria-modal="true"
        aria-label="Menu"
      >
        <div className="mobile-menu-head">
          <span className="wordmark">Rime</span>
          <button
            ref={closeRef}
            type="button"
            className="icon-button"
            aria-label="Close menu"
            onClick={() => setMenuOpen(false)}
          >
            <CloseIcon className="icon" />
          </button>
        </div>
        <nav className="mobile-nav" aria-label="Mobile">
          {nav.map((item, index) => (
            <Link key={item.href} href={item.href} style={{ "--i": index } as React.CSSProperties}>
              {item.label}
            </Link>
          ))}
        </nav>
        <div className="mobile-menu-foot">
          <p>Designed in Oslo. Built for the long winter.</p>
          <a href="mailto:hello@rime.studio">hello@rime.studio</a>
        </div>
      </div>
      {menuOpen && (
        <button
          type="button"
          className="scrim"
          aria-hidden="true"
          tabIndex={-1}
          onClick={() => setMenuOpen(false)}
        />
      )}
    </>
  );
}
