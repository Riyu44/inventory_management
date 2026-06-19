import { useEffect, useState } from "react";
import { api } from "../api.js";
import Modal from "../components/Modal.jsx";
import { useToast } from "../components/Toast.jsx";

const EMPTY = { full_name: "", email: "", phone: "" };
const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function Customers() {
  const toast = useToast();
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [saving, setSaving] = useState(false);

  const load = () => {
    setLoading(true);
    api.listCustomers().then(setCustomers).catch((e) => toast.error(e.message)).finally(() => setLoading(false));
  };
  useEffect(load, []); // eslint-disable-line

  const validate = () => {
    const e = {};
    if (!form.full_name.trim()) e.full_name = "Full name is required.";
    if (!emailRe.test(form.email)) e.email = "Enter a valid email address.";
    if (form.phone.trim().length < 5) e.phone = "Enter a valid phone number.";
    setErrors(e);
    return Object.keys(e).length === 0;
  };

  const submit = async (ev) => {
    ev.preventDefault();
    if (!validate()) return;
    setSaving(true);
    try {
      await api.createCustomer({
        full_name: form.full_name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
      });
      toast.success("Customer added.");
      setModalOpen(false);
      load();
    } catch (e) {
      toast.error(e.message);
    } finally {
      setSaving(false);
    }
  };

  const remove = async (c) => {
    if (!window.confirm(`Delete "${c.full_name}"? Their orders will also be removed.`)) return;
    try {
      await api.deleteCustomer(c.id);
      toast.success("Customer deleted.");
      load();
    } catch (e) {
      toast.error(e.message);
    }
  };

  return (
    <div>
      <h1 className="page-title">Customers</h1>
      <p className="page-sub">Manage your customer records.</p>

      <div className="card">
        <div className="card-header">
          <h2>{customers.length} customer{customers.length !== 1 ? "s" : ""}</h2>
          <button className="btn" onClick={() => { setForm(EMPTY); setErrors({}); setModalOpen(true); }}>
            + Add Customer
          </button>
        </div>
        {loading ? (
          <div className="loading">Loading…</div>
        ) : customers.length === 0 ? (
          <div className="empty">No customers yet.</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>Email</th><th>Phone</th><th></th></tr>
              </thead>
              <tbody>
                {customers.map((c) => (
                  <tr key={c.id}>
                    <td>{c.full_name}</td>
                    <td>{c.email}</td>
                    <td>{c.phone}</td>
                    <td style={{ textAlign: "right" }}>
                      <button className="btn-link danger" onClick={() => remove(c)}>Delete</button>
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
          title="Add Customer"
          onClose={() => setModalOpen(false)}
          footer={
            <>
              <button className="btn secondary" onClick={() => setModalOpen(false)}>Cancel</button>
              <button className="btn" onClick={submit} disabled={saving}>
                {saving ? "Saving…" : "Create"}
              </button>
            </>
          }
        >
          <form onSubmit={submit}>
            <div className="field">
              <label>Full Name</label>
              <input value={form.full_name} onChange={(e) => setForm({ ...form, full_name: e.target.value })} />
              {errors.full_name && <div className="error-text">{errors.full_name}</div>}
            </div>
            <div className="field">
              <label>Email Address</label>
              <input type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
              {errors.email && <div className="error-text">{errors.email}</div>}
            </div>
            <div className="field">
              <label>Phone Number</label>
              <input value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
              {errors.phone && <div className="error-text">{errors.phone}</div>}
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}
