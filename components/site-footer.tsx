import Link from "next/link";
import { Newsletter } from "@/components/newsletter";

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
      { label: "Our materials", href: "/shop" },
      { label: "Repairs", href: "mailto:care@rime.studio" },
      { label: "Stockists", href: "mailto:hello@rime.studio" },
      { label: "Journal", href: "/shop" },
    ],
  },
  {
    title: "Support",
    links: [
      { label: "Shipping", href: "mailto:care@rime.studio" },
      { label: "Returns", href: "mailto:care@rime.studio" },
      { label: "Size guide", href: "mailto:care@rime.studio" },
      { label: "Contact", href: "mailto:care@rime.studio" },
    ],
  },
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
              Winter clothing designed in Oslo and made in small runs across
              Europe. Built to be worn hard and repaired, not replaced.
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
            <Link href="/shop">Privacy</Link>
            <Link href="/shop">Terms</Link>
            <span>Oslo, Norway</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
