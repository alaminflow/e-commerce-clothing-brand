"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/client-api";

type Address = {
  id: string;
  name: string;
  line1: string;
  line2: string | null;
  city: string;
  region: string | null;
  postalCode: string;
  country: string;
  phone: string | null;
  isDefault: boolean;
};

const blank = {
  name: "",
  line1: "",
  line2: "",
  city: "",
  region: "",
  postalCode: "",
  country: "NO",
  phone: "",
  isDefault: false,
};

/** Saved addresses, up to five, one of which may be the default. */
export default function AddressesPage() {
  const [addresses, setAddresses] = useState<Address[] | null>(null);
  const [form, setForm] = useState(blank);
  const [error, setError] = useState<string | null>(null);
  const [adding, setAdding] = useState(false);

  async function load() {
    const result = await api<{ addresses: Address[] }>("account/addresses");
    if (result.ok) setAddresses(result.data.addresses);
  }

  useEffect(() => {
    void load();
  }, []);

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setError(null);
    const result = await api<{ id: string }>("account/addresses", {
      method: "POST",
      body: {
        ...form,
        line2: form.line2 || undefined,
        region: form.region || undefined,
        phone: form.phone || undefined,
      },
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setForm(blank);
    setAdding(false);
    await load();
  }

  async function remove(id: string) {
    await api(`account/addresses/${id}`, { method: "DELETE" });
    await load();
  }

  if (!addresses) return <p className="admin-muted">Loading…</p>;

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Delivery</p>
          <h1>Addresses</h1>
        </div>
        {addresses.length < 5 && !adding && (
          <button type="button" className="button button-solid" onClick={() => setAdding(true)}>
            Add address
          </button>
        )}
      </header>

      {error && <p className="form-error">{error}</p>}

      {adding && (
        <form className="admin-card admin-form" onSubmit={save}>
          <h2>New address</h2>
          <div className="form-grid">
            <Field label="Full name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field label="Address" value={form.line1} onChange={(v) => setForm({ ...form, line1: v })} />
            <Field label="Apartment, etc. (optional)" value={form.line2} onChange={(v) => setForm({ ...form, line2: v })} />
            <Field label="City" value={form.city} onChange={(v) => setForm({ ...form, city: v })} />
            <Field label="Region (optional)" value={form.region} onChange={(v) => setForm({ ...form, region: v })} />
            <Field label="Postal code" value={form.postalCode} onChange={(v) => setForm({ ...form, postalCode: v })} />
            <Field label="Country code" value={form.country} onChange={(v) => setForm({ ...form, country: v })} />
            <Field label="Phone (optional)" value={form.phone} onChange={(v) => setForm({ ...form, phone: v })} />
          </div>
          <label className="form-check">
            <input
              type="checkbox"
              checked={form.isDefault}
              onChange={(event) => setForm({ ...form, isDefault: event.target.checked })}
            />
            <span>Use as my default address</span>
          </label>
          <div className="form-actions">
            <button type="submit" className="button button-solid">
              Save address
            </button>
            <button type="button" className="button" onClick={() => setAdding(false)}>
              Cancel
            </button>
          </div>
        </form>
      )}

      {addresses.length === 0 ? (
        <p className="admin-muted">No saved addresses yet.</p>
      ) : (
        <ul className="address-list">
          {addresses.map((address) => (
            <li key={address.id} className="address-card">
              <p className="address-name">
                {address.name}
                {address.isDefault && <span className="admin-badge">Default</span>}
              </p>
              <p>
                {address.line1}
                {address.line2 ? `, ${address.line2}` : ""}
              </p>
              <p>
                {address.postalCode} {address.city}
                {address.region ? `, ${address.region}` : ""}
              </p>
              <p>{address.country}</p>
              <button type="button" className="link-quiet" onClick={() => remove(address.id)}>
                Remove
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      <input value={value} onChange={(event) => onChange(event.target.value)} />
    </label>
  );
}
