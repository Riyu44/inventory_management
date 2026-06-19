import { useEffect, useState } from "react";
import { api } from "../api.js";
import Modal from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

export default function Orders() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [products, setProducts] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);

  const [createOpen, setCreateOpen] = useState(false);
  const [detail, setDetail] = useState(null);
  const [saving, setSaving] = useState(false);

  const [customerId, setCustomerId] = useState("");
  const [lines, setLines] = useState([{ product_id: "", quantity: 1 }]);
  const [formError, setFormError] = useState("");

  const load = () => {
    setLoading(true);
    Promise.all([api.listOrders(), api.listProducts(), api.listCustomers()])
      .then(([o, p, c]) => { setOrders(o); setProducts(p); setCustomers(c); })
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line

  const productById = (id) => products.find((p) => String(p.id) === String(id));

  const previewTotal = lines.reduce((sum, l) => {
    const p = productById(l.product_id);
    return sum + (p ? Number(p.price) * Number(l.quantity || 0) : 0);
  }, 0);

  const openCreate = () => {
    setCustomerId("");
    setLines([{ product_id: "", quantity: 1 }]);
    setFormError("");
    setCreateOpen(true);
  };

  const updateLine = (i, key, value) => {
    setLines((ls) => ls.map((l, idx) => (idx === i ? { ...l, [key]: value } : l)));
  };
  const addLine = () => setLines((ls) => [...ls, { product_id: "", quantity: 1 }]);
  const removeLine = (i) => setLines((ls) => ls.filter((_, idx) => idx !== i));

  const submit = async (ev) => {
    ev.preventDefault();
    setFormError("");
    if (!customerId) return setFormError("Please select a customer.");
    const items = lines
      .filter((l) => l.product_id)
      .map((l) => ({ product_id: Number(l.product_id), quantity: Number(l.quantity) }));
    if (items.length === 0) return setFormError("Add at least one product.");
    if (items.some((i) => i.quantity < 1)) return setFormError("Quantities must be at least 1.");

    setSaving(true);
    try {
      await api.createOrder({ customer_id: Number(customerId), items });
      toast.success("Order created. Stock updated.");
      setCreateOpen(false);
      load();
    } catch (e) {
      // Surface backend business-rule errors (e.g. insufficient stock) in-form.
      setFormError(e.message);
    } finally {
      setSaving(false);
    }
  };

  const openDetail = async (id) => {
    try {
      setDetail(await api.getOrder(id));
    } catch (e) {
      toast.error(e.message);
    }
  };

  const remove = async (o) => {
    if (!window.confirm(`Cancel order #${o.id}? Stock will be restored.`)) return;
    try {
      await api.deleteOrder(o.id);
      toast.success("Order cancelled.");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  const fmt = (d) => new Date(d).toLocaleString();

  return (
    <div>
      <h1 className="page-title">Orders</h1>
      <p className="page-sub">Create orders and track fulfilment.</p>

      <div className="card">
        <div className="card-header">
          <h2>{orders.length} order{orders.length !== 1 ? "s" : ""}</h2>
          <button className="btn" onClick={openCreate}>+ Create Order</button>
        </div>
        {loading ? (
          <div className="loading">Loading…</div>
        ) : orders.length === 0 ? (
          <div className="empty">No orders yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>#</th><th>Customer</th><th>Items</th><th>Total</th><th>Date</th><th></th></tr>
              </thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id}>
                    <td>#{o.id}</td>
                    <td>{o.customer_name}</td>
                    <td>{o.items.reduce((s, it) => s + it.quantity, 0)} unit(s)</td>
                    <td>${Number(o.total_amount).toFixed(2)}</td>
                    <td>{fmt(o.created_at)}</td>
                    <td style={{ textAlign: "right", whiteSpace: "nowrap" }}>
                      <button className="btn-link" onClick={() => openDetail(o.id)}>View</button>
                      <button className="btn-link danger" onClick={() => remove(o)}>Cancel</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {createOpen && (
        <Modal
          title="Create Order"
          onClose={() => setCreateOpen(false)}
          footer={
            <>
              <button className="btn secondary" onClick={() => setCreateOpen(false)}>Cancel</button>
              <button className="btn" onClick={submit} disabled={saving}>
                {saving ? "Placing…" : "Place Order"}
              </button>
            </>
          }
        >
          <form onSubmit={submit}>
            <div className="field">
              <label>Customer</label>
              <select value={customerId} onChange={(e) => setCustomerId(e.target.value)}>
                <option value="">Select a customer…</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>{c.full_name} ({c.email})</option>
                ))}
              </select>
            </div>

            <label style={{ fontSize: 13, fontWeight: 600, display: "block", marginBottom: 8 }}>
              Products
            </label>
            {lines.map((l, i) => {
              const p = productById(l.product_id);
              return (
                <div className="order-line" key={i}>
                  <select value={l.product_id} onChange={(e) => updateLine(i, "product_id", e.target.value)}>
                    <option value="">Select product…</option>
                    {products.map((p) => (
                      <option key={p.id} value={p.id} disabled={p.quantity_in_stock === 0}>
                        {p.name} — ${Number(p.price).toFixed(2)} ({p.quantity_in_stock} in stock)
                      </option>
                    ))}
                  </select>
                  <input
                    type="number" min="1" max={p ? p.quantity_in_stock : undefined}
                    value={l.quantity} onChange={(e) => updateLine(i, "quantity", e.target.value)}
                  />
                  <button type="button" className="btn-link danger"
                    onClick={() => removeLine(i)} disabled={lines.length === 1}>✕</button>
                </div>
              );
            })}
            <button type="button" className="btn secondary small" onClick={addLine}>+ Add another product</button>

            <div className="order-summary">Total: ${previewTotal.toFixed(2)}</div>
            {formError && <div className="error-text" style={{ marginTop: 8 }}>{formError}</div>}
          </form>
        </Modal>
      )}

      {detail && (
        <Modal title={`Order #${detail.id}`} onClose={() => setDetail(null)}>
          <div className="detail-row"><span className="k">Customer</span><span>{detail.customer_name}</span></div>
          <div className="detail-row"><span className="k">Date</span><span>{fmt(detail.created_at)}</span></div>
          <div style={{ margin: "16px 0 6px", fontWeight: 600 }}>Items</div>
          <div className="table-wrap">
            <table>
              <thead><tr><th>Product</th><th>Qty</th><th>Unit</th><th>Subtotal</th></tr></thead>
              <tbody>
                {detail.items.map((it) => (
                  <tr key={it.id}>
                    <td>{it.product_name}</td>
                    <td>{it.quantity}</td>
                    <td>${Number(it.unit_price).toFixed(2)}</td>
                    <td>${(it.quantity * Number(it.unit_price)).toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="order-summary">Total: ${Number(detail.total_amount).toFixed(2)}</div>
        </Modal>
      )}
    </div>
  );
}
