import Link from "next/link";
import { Newsletter } from "@/components/newsletter";

/**
 * Every link here resolves to a real page. Nothing points at /shop as a
 * placeholder, and the only mailto: is the support address itself.
 */
const columns = [
  {
    title: "Shop",
    links: [
      { label: "All pieces", href: "/shop" },
      { label: "Outerwear", href: "/shop?category=Outerwear" },
      { label: "Knitwear", href: "/shop?category=Knitwear" },
      { label: "Accessories", href: "/shop?category=Accessories" },
    ],
  },
  {
    title: "Company",
    links: [
      { label: "Our story", href: "/about" },
      { label: "Our materials", href: "/materials" },
      { label: "Journal", href: "/journal" },
      { label: "Stockists", href: "/stockists" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Shipping", href: "/shipping" },
      { label: "Returns", href: "/returns" },
      { label: "Size guide", href: "/size-guide" },
      { label: "Repairs", href: "/repairs" },
      { label: "FAQ", href: "/faq" },
      { label: "Contact", href: "/contact" },
    ],
  },
];

const legal = [
  { label: "Privacy", href: "/privacy" },
  { label: "Terms", href: "/terms" },
  { label: "Care guide", href: "/care" },
  { label: "Stores", href: "/stores" },
];

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="shell">
        <Newsletter />

        <div className="footer-grid">
          <div className="footer-brand">
            <span className="wordmark">Rime</span>
            <p>
              Winter clothing designed in Oslo and made in small runs across Europe.
              Built to be worn hard and repaired, not replaced.
            </p>
          </div>
          {columns.map((column) => (
            <div key={column.title} className="footer-column">
              <h3>{column.title}</h3>
              <ul>
                {column.links.map((link) => (
                  <li key={link.label}>
                    <Link href={link.href}>{link.label}</Link>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>

        <div className="footer-bottom">
          <p>© {new Date().getFullYear()} Rime Studio AS. All rights reserved.</p>
          <div className="footer-legal">
            {legal.map((link) => (
              <Link key={link.href} href={link.href}>
                {link.label}
              </Link>
            ))}
            <span>Oslo, Norway</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
