"use client";

import { useEffect, useState } from "react";
import { api, formatCents } from "@/lib/client-api";

/**
 * Discount codes. The admin sets the rule; the server computes the actual
 * discount at checkout, so a customer can never choose their own amount.
 */

type Code = {
  id: string;
  code: string;
  kind: "percent" | "fixed";
  value: number;
  minSubtotalCents: number | null;
  expiresAt: string | null;
  usageLimit: number | null;
  usageCount: number;
  active: boolean;
};

export default function AdminDiscountsPage() {
  const [codes, setCodes] = useState<Code[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [form, setForm] = useState({
    code: "",
    kind: "percent" as "percent" | "fixed",
    value: 10,
    minSubtotalCents: "",
    usageLimit: "",
  });

  async function load() {
    const result = await api<{ codes: Code[] }>("admin/discounts");
    if (result.ok) setCodes(result.data.codes);
    else setError(result.error);
  }

  useEffect(() => {
    void load();
  }, []);

  async function create() {
    setError(null);
    const result = await api<{ id: string }>("admin/discounts", {
      method: "POST",
      body: {
        code: form.code,
        kind: form.kind,
        // A percent code stores the percentage (e.g. 10); a fixed code stores
        // cents, so the same input means "$10 off" when the kind is fixed.
        value: form.kind === "percent" ? Math.round(Number(form.value)) : Math.round(Number(form.value) * 100),
        minSubtotalCents: form.minSubtotalCents ? Math.round(Number(form.minSubtotalCents)) : undefined,
        usageLimit: form.usageLimit ? Math.round(Number(form.usageLimit)) : undefined,
      },
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage("Code created.");
    setForm({ code: "", kind: "percent", value: 10, minSubtotalCents: "", usageLimit: "" });
    await load();
  }

  async function remove(id: string) {
    const result = await api<{ ok: boolean }>(`admin/discounts/${id}`, { method: "DELETE" });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    await load();
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Offers</p>
          <h1>Discount codes</h1>
        </div>
      </header>

      {message && <p className="admin-ok">{message}</p>}
      {error && <p className="form-error">{error}</p>}

      <section className="admin-card">
        <h2>New code</h2>
        <div className="form-grid">
          <label className="form-field">
            <span>Code</span>
            <input
              value={form.code}
              onChange={(event) => setForm({ ...form, code: event.target.value.toUpperCase() })}
              placeholder="WINTER10"
            />
          </label>
          <label className="form-field">
            <span>Kind</span>
            <select
              value={form.kind}
              onChange={(event) =>
                setForm({ ...form, kind: event.target.value as "percent" | "fixed" })
              }
            >
              <option value="percent">Percent off</option>
              <option value="fixed">Fixed amount off</option>
            </select>
          </label>
          <label className="form-field">
            <span>{form.kind === "percent" ? "Percent" : "Dollars off"}</span>
            <input
              type="number"
              value={String(form.value)}
              onChange={(event) => setForm({ ...form, value: Number(event.target.value) })}
            />
          </label>
          <label className="form-field">
            <span>Minimum order (cents)</span>
            <input
              value={form.minSubtotalCents}
              onChange={(event) => setForm({ ...form, minSubtotalCents: event.target.value })}
              placeholder="optional"
            />
          </label>
          <label className="form-field">
            <span>Usage limit</span>
            <input
              value={form.usageLimit}
              onChange={(event) => setForm({ ...form, usageLimit: event.target.value })}
              placeholder="optional"
            />
          </label>
        </div>
        <div className="form-actions">
          <button type="button" className="button button-solid" onClick={create} disabled={!form.code}>
            Create code
          </button>
        </div>
      </section>

      <table className="admin-table">
        <thead>
          <tr>
            <th>Code</th>
            <th>Discount</th>
            <th>Minimum</th>
            <th>Used</th>
            <th>Active</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {codes.map((code) => (
            <tr key={code.id}>
              <td>{code.code}</td>
              <td>{code.kind === "percent" ? `${code.value}%` : formatCents(code.value)}</td>
              <td>{code.minSubtotalCents ? formatCents(code.minSubtotalCents) : "—"}</td>
              <td>
                {code.usageCount}
                {code.usageLimit ? ` / ${code.usageLimit}` : ""}
              </td>
              <td>{code.active ? "Yes" : "No"}</td>
              <td className="admin-actions">
                <button type="button" className="link-quiet" onClick={() => remove(code.id)}>
                  Delete
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
