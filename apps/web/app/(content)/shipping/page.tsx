import type { Metadata } from "next";
import { shippingPolicy } from "@/lib/content";
export const metadata: Metadata = { title: "Shipping" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Delivery</p>
      <h1>Shipping.</h1>
      <p className="legal-lead">{shippingPolicy.intro}</p>
      <div className="table-scroll">
        <table className="policy-table">
          <thead>
            <tr><th>Destination</th><th>Time</th><th>Cost</th></tr>
          </thead>
          <tbody>
            {shippingPolicy.rows.map((row) => (
              <tr key={row.label}>
                <td>{row.label}</td>
                <td>{row.detail}</td>
                <td>{row.price}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="prose">
        {shippingPolicy.notes.map((note) => (
          <p key={note}>{note}</p>
        ))}
      </div>
    </article>
  );
}
