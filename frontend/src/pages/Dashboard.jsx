import { useEffect, useState } from "react";
import { api } from "../api.js";
import { useToast } from "../components/Toast.jsx";

export default function Dashboard() {
  const toast = useToast();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .getDashboard()
      .then(setStats)
      .catch((e) => toast.error(e.message))
      .finally(() => setLoading(false));
  }, []); // eslint-disable-line

  if (loading) return <div className="loading">Loading dashboard…</div>;
  if (!stats) return <div className="empty">Could not load dashboard.</div>;

  const cards = [
    { label: "Total Products", value: stats.total_products },
    { label: "Total Customers", value: stats.total_customers },
    { label: "Total Orders", value: stats.total_orders },
    { label: `Low Stock (≤ ${stats.low_stock_threshold})`, value: stats.low_stock_count, alert: true },
  ];

  return (
    <div>
      <h1 className="page-title">Dashboard</h1>
      <p className="page-sub">Overview of your inventory and orders.</p>

      <div className="stats-grid">
        {cards.map((c) => (
          <div key={c.label} className={`stat-card ${c.alert && c.value > 0 ? "alert" : ""}`}>
            <div className="label">{c.label}</div>
            <div className="value">{c.value}</div>
          </div>
        ))}
      </div>

      <div className="card">
        <div className="card-header">
          <h2>Low Stock Products</h2>
        </div>
        {stats.low_stock_products.length === 0 ? (
          <div className="empty">Everything is well stocked. 🎉</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr><th>Name</th><th>SKU</th><th>Price</th><th>In Stock</th></tr>
              </thead>
              <tbody>
                {stats.low_stock_products.map((p) => (
                  <tr key={p.id}>
                    <td>{p.name}</td>
                    <td>{p.sku}</td>
                    <td>${Number(p.price).toFixed(2)}</td>
                    <td>
                      <span className={`badge ${p.quantity_in_stock === 0 ? "out" : "low"}`}>
                        {p.quantity_in_stock}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
