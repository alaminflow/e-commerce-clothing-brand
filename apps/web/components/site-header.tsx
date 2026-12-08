"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useCart } from "@/lib/cart";
import { BagIcon, CloseIcon, MenuIcon, SearchIcon } from "@/components/icons";

const nav = [
  { href: "/shop", label: "Shop all" },
  { href: "/shop?category=Outerwear", label: "Outerwear" },
  { href: "/shop?category=Knitwear", label: "Knitwear" },
  { href: "/shop?category=Accessories", label: "Accessories" },
  { href: "/journal", label: "Journal" },
];

export function SiteHeader() {
  const { count, openCart } = useCart();
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [term, setTerm] = useState("");
  const triggerRef = useRef<HTMLButtonElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const pathname = usePathname();
  const router = useRouter();

  useEffect(() => {
    setMenuOpen(false);
    setSearchOpen(false);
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
    const trigger = triggerRef.current;
    const close = closeRef.current;
    close?.focus();

    return () => {
      regions.forEach((region) => {
        region.inert = false;
      });
      window.removeEventListener("keydown", onKey);
      trigger?.focus();
    };
  }, [menuOpen]);

  useEffect(() => {
    if (searchOpen) searchRef.current?.focus();
  }, [searchOpen]);

  function submitSearch(event: React.FormEvent) {
    event.preventDefault();
    const query = term.trim();
    if (!query) return;
    setSearchOpen(false);
    router.push(`/shop?q=${encodeURIComponent(query)}`);
  }

  return (
    <>
      <div className="announcement">
        <p>Winter 26 is here — free shipping on orders over $200</p>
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
            <button
              type="button"
              className="icon-button search-toggle"
              aria-label="Search"
              aria-expanded={searchOpen}
              onClick={() => setSearchOpen((open) => !open)}
            >
              <SearchIcon className="icon" />
            </button>
            <Link href="/account" className="header-account">
              Account
            </Link>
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

        {searchOpen && (
          <div className="header-search">
            <form className="shell header-search-form" onSubmit={submitSearch} role="search">
              <label htmlFor="site-search" className="visually-hidden">
                Search products
              </label>
              <input
                ref={searchRef}
                id="site-search"
                type="search"
                placeholder="Search coats, knitwear, scarves…"
                value={term}
                onChange={(event) => setTerm(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setSearchOpen(false);
                }}
              />
              <button type="submit" className="button button-solid">
                Search
              </button>
              <button
                type="button"
                className="icon-button"
                aria-label="Close search"
                onClick={() => setSearchOpen(false)}
              >
                <CloseIcon className="icon-sm" />
              </button>
            </form>
          </div>
        )}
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
          <Link href="/account" style={{ "--i": nav.length } as React.CSSProperties}>
            Account
          </Link>
        </nav>
        <div className="mobile-menu-foot">
          <p>Designed in Oslo. Built for the long winter.</p>
          <a href="mailto:care@rime.studio">care@rime.studio</a>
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
