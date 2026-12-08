import type { Metadata } from "next";
import { sizeGuide } from "@/lib/content";
export const metadata: Metadata = { title: "Size guide" };

export default function Page() {
  return (
    <article className="shell legal-page">
      <p className="eyebrow">Find your fit</p>
      <h1>Size guide.</h1>
      <p className="legal-lead">{sizeGuide.intro}</p>
      <div className="prose">
        {sizeGuide.tables.map((table) => (
          <section key={table.title}>
            <h2>{table.title}</h2>
            <div className="table-scroll">
              <table className="policy-table">
                <thead>
                  <tr>
                    {table.columns.map((column) => (
                      <th key={column}>{column}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {table.rows.map((row) => (
                    <tr key={row[0]}>
                      {row.map((cell) => (
                        <td key={cell}>{cell}</td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        ))}
      </div>
    </article>
  );
}
