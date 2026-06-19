import { useEffect, useState } from "react";
import { api } from "../api.js";
import Modal from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

const EMPTY = { name: "", sku: "", price: "", quantity_in_stock: "" };

function stockBadge(q) {
  if (q === 0) return <span className="badge out">Out of stock</span>;
  if (q <= 10) return <span className="badge low">{q} left</span>;
  return <span className="badge ok">{q}</span>;
}

export default function Products() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.listProducts().then(setProducts).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line

  const openCreate = () => { setEditing(null); setForm(EMPTY); setErrors({}); setModalOpen(true); };
  const openEdit = (p) => {
    setEditing(p);
    setForm({ name: p.name, sku: p.sku, price: p.price, quantity_in_stock: p.quantity_in_stock });
    setErrors({});
    setModalOpen(true);
  };

  const validate = () => {
    const e = {};
    if (!form.name.trim()) e.name = "Name is required.";
    if (!form.sku.trim()) e.sku = "SKU is required.";
    if (form.price === "" || Number(form.price) <= 0) e.price = "Price must be greater than 0.";
    if (form.quantity_in_stock === "" || Number(form.quantity_in_stock) < 0)
      e.quantity_in_stock = "Quantity cannot be negative.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      sku: form.sku.trim(),
      price: Number(form.price),
      quantity_in_stock: Number(form.quantity_in_stock),
    };
    try {
      if (editing) {
        await api.updateProduct(editing.id, payload);
        toast.success("Product updated.");
      } else {
        await api.createProduct(payload);
        toast.success("Product created.");
      }
      setModalOpen(false);
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (p) => {
    if (!window.confirm(`Delete "${p.name}"?`)) return;
    try {
      await api.deleteProduct(p.id);
      toast.success("Product deleted.");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div>
      <h1 className="page-title">Products</h1>
      <p className="page-sub">Manage your product catalogue and stock levels.</p>

      <div className="card">
        <div className="card-header">
          <h2>{products.length} product{products.length !== 1 ? "s" : ""}</h2>
          <button className="btn" onClick={openCreate}>+ Add Product</button>
        </div>
        {loading ? (
          <div className="loading">Loading…</div>
        ) : products.length === 0 ? (
          <div className="empty">No products yet. Add your first one.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>SKU</th><th>Price</th><th>Stock</th><th></th></tr>
              </thead>
              <tbody>
                {products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.sku}</td>
                    <td>${Number(p.price).toFixed(2)}</td>
                    <td>{stockBadge(p.quantity_in_stock)}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button className="btn-link" onClick={() => openEdit(p)}>Edit</button>
                      <button className="btn-link danger" onClick={() => remove(p)}>Delete</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modalOpen && (
        <Modal
          title={editing ? "Edit Product" : "Add Product"}
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn" onClick={submit} disabled={saving}>
                {saving ? "Saving…" : editing ? "Save Changes" : "Create"}
              </button>
            </>
          }
        >
          <form onSubmit={submit}>
            <div className="field">
              <label>Product Name</label>
              <input value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
              {errors.name && <div className="error-text">{errors.name}</div>}
            </div>
            <div className="field">
              <label>SKU / Code</label>
              <input value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} />
              {errors.sku && <div className="error-text">{errors.sku}</div>}
            </div>
            <div className="form-row">
              <div className="field">
                <label>Price</label>
                <input type="number" step="0.01" min="0" value={form.price}
                  onChange={(e) => setForm({ ...form, price: e.target.value })} />
                {errors.price && <div className="error-text">{errors.price}</div>}
              </div>
              <div className="field">
                <label>Quantity in Stock</label>
                <input type="number" min="0" value={form.quantity_in_stock}
                  onChange={(e) => setForm({ ...form, quantity_in_stock: e.target.value })} />
                {errors.quantity_in_stock && <div className="error-text">{errors.quantity_in_stock}</div>}
              </div>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
