"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, formatCents } from "@/lib/client-api";

/**
 * Product management: list, create, edit and archive.
 *
 * Deleting a product that an order references archives it instead, which the
 * API enforces; the UI simply reports which happened.
 */

type AdminProduct = {
  id: string;
  slug: string;
  name: string;
  category: string;
  color: string;
  priceCents: number;
  salePriceCents: number | null;
  status: string;
  featured: boolean;
};

const blank = {
  slug: "",
  name: "",
  summary: "",
  description: "",
  category: "Outerwear",
  color: "",
  image: "/images/products/kessler-parka.jpg",
  alt: "",
  priceCents: 0,
  salePriceCents: null as number | null,
  status: "draft",
  featured: false,
  variants: [{ size: "M", sku: "", stock: 0 }],
};

export default function AdminProductsPage() {
  const [products, setProducts] = useState<AdminProduct[]>([]);
  const [editing, setEditing] = useState<string | "new" | null>(null);
  const [form, setForm] = useState(blank);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    const result = await api<{ products: AdminProduct[] }>("admin/products");
    if (result.ok) setProducts(result.data.products);
    else setError(result.error);
  }

  useEffect(() => {
    void load();
  }, []);

  function startNew() {
    setEditing("new");
    setForm({ ...blank, slug: "", name: "" });
    setMessage(null);
    setError(null);
  }

  function startEdit(product: AdminProduct) {
    setEditing(product.id);
    setForm({
      ...blank,
      slug: product.slug,
      name: product.name,
      category: product.category,
      color: product.color,
      priceCents: product.priceCents,
      salePriceCents: product.salePriceCents,
      status: product.status,
      featured: product.featured,
    });
    setMessage(null);
    setError(null);
  }

  async function save() {
    setError(null);
    const payload = {
      ...form,
      priceCents: Math.round(Number(form.priceCents)),
      salePriceCents:
        form.salePriceCents === null ? undefined : Math.round(Number(form.salePriceCents)),
      variants: form.variants.map((variant) => ({
        size: variant.size,
        sku: variant.sku || `${form.slug}-${variant.size}`.toUpperCase(),
        stock: Math.round(Number(variant.stock)),
      })),
    };

    const result =
      editing === "new"
        ? await api<{ id: string }>("admin/products", { method: "POST", body: payload })
        : await api<{ ok: boolean }>(`admin/products/${editing}`, {
            method: "PATCH",
            body: payload,
          });

    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(editing === "new" ? "Product created." : "Product updated.");
    setEditing(null);
    await load();
  }

  async function archive(id: string) {
    const result = await api<{ archived?: boolean; deleted?: boolean }>(`admin/products/${id}`, {
      method: "DELETE",
    });
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setMessage(result.data.archived ? "Archived (it has orders)." : "Deleted.");
    await load();
  }

  return (
    <div className="admin-section">
      <header className="admin-head">
        <div>
          <p className="eyebrow">Catalogue</p>
          <h1>Products</h1>
        </div>
        <button type="button" className="button button-solid" onClick={startNew}>
          New product
        </button>
      </header>

      {message && <p className="admin-ok">{message}</p>}
      {error && <p className="form-error">{error}</p>}

      {editing && (
        <section className="admin-card admin-form">
          <h2>{editing === "new" ? "New product" : "Edit product"}</h2>
          <div className="form-grid">
            <Field label="Name" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <Field
              label="Slug"
              value={form.slug}
              onChange={(v) => setForm({ ...form, slug: v })}
              hint="lowercase-words-with-dashes"
            />
            <Field
              label="Category"
              value={form.category}
              onChange={(v) => setForm({ ...form, category: v })}
              options={["Outerwear", "Knitwear", "Shirts", "Trousers", "Footwear", "Accessories"]}
            />
            <Field label="Colour" value={form.color} onChange={(v) => setForm({ ...form, color: v })} />
            <Field
              label="Price (cents)"
              type="number"
              value={String(form.priceCents)}
              onChange={(v) => setForm({ ...form, priceCents: Number(v) })}
              hint="25000 means $250.00"
            />
            <Field
              label="Sale price (cents, optional)"
              type="number"
              value={form.salePriceCents === null ? "" : String(form.salePriceCents)}
              onChange={(v) =>
                setForm({ ...form, salePriceCents: v === "" ? null : Number(v) })
              }
            />
            <Field
              label="Image path"
              value={form.image}
              onChange={(v) => setForm({ ...form, image: v })}
            />
            <Field label="Alt text" value={form.alt} onChange={(v) => setForm({ ...form, alt: v })} />
            <Field
              label="Status"
              value={form.status}
              onChange={(v) => setForm({ ...form, status: v })}
              options={["draft", "published", "archived"]}
            />
          </div>
          <label className="form-field form-wide">
            <span>Summary</span>
            <input value={form.summary} onChange={(e) => setForm({ ...form, summary: e.target.value })} />
          </label>
          <label className="form-field form-wide">
            <span>Description</span>
            <textarea
              rows={4}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
            />
          </label>

          <h3 className="form-subhead">Sizes and stock</h3>
          <div className="variant-rows">
            {form.variants.map((variant, index) => (
              <div key={index} className="variant-row">
                <input
                  aria-label="Size"
                  value={variant.size}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[index] = { ...variant, size: e.target.value };
                    setForm({ ...form, variants: next });
                  }}
                />
                <input
                  aria-label="SKU"
                  placeholder="SKU"
                  value={variant.sku}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[index] = { ...variant, sku: e.target.value };
                    setForm({ ...form, variants: next });
                  }}
                />
                <input
                  aria-label="Stock"
                  type="number"
                  value={String(variant.stock)}
                  onChange={(e) => {
                    const next = [...form.variants];
                    next[index] = { ...variant, stock: Number(e.target.value) };
                    setForm({ ...form, variants: next });
                  }}
                />
                <button
                  type="button"
                  className="link-quiet"
                  onClick={() =>
                    setForm({
                      ...form,
                      variants: form.variants.filter((_, i) => i !== index),
                    })
                  }
                >
                  Remove
                </button>
              </div>
            ))}
            <button
              type="button"
              className="link-quiet"
              onClick={() =>
                setForm({ ...form, variants: [...form.variants, { size: "", sku: "", stock: 0 }] })
              }
            >
              Add size
            </button>
          </div>

          <div className="form-actions">
            <button type="button" className="button button-solid" onClick={save}>
              Save
            </button>
            <button type="button" className="button" onClick={() => setEditing(null)}>
              Cancel
            </button>
          </div>
        </section>
      )}

      <table className="admin-table">
        <thead>
          <tr>
            <th>Name</th>
            <th>Category</th>
            <th>Price</th>
            <th>Status</th>
            <th />
          </tr>
        </thead>
        <tbody>
          {products.map((product) => (
            <tr key={product.id}>
              <td>
                <Link href={`/product/${product.slug}`}>{product.name}</Link>
                <span className="admin-sub">{product.slug}</span>
              </td>
              <td>{product.category}</td>
              <td>
                {formatCents(product.salePriceCents ?? product.priceCents)}
                {product.salePriceCents != null && (
                  <s className="admin-sub">{formatCents(product.priceCents)}</s>
                )}
              </td>
              <td>
                <span className={`status status-${product.status}`}>{product.status}</span>
              </td>
              <td className="admin-actions">
                <button type="button" className="link-quiet" onClick={() => startEdit(product)}>
                  Edit
                </button>
                <button type="button" className="link-quiet" onClick={() => archive(product.id)}>
                  {product.status === "archived" ? "Archive again" : "Delete"}
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function Field({
  label,
  value,
  onChange,
  type = "text",
  hint,
  options,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  type?: string;
  hint?: string;
  options?: string[];
}) {
  return (
    <label className="form-field">
      <span>{label}</span>
      {options ? (
        <select value={value} onChange={(event) => onChange(event.target.value)}>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      ) : (
        <input type={type} value={value} onChange={(event) => onChange(event.target.value)} />
      )}
      {hint && <em className="form-hint">{hint}</em>}
    </label>
  );
}
