import { Link, useSearchParams } from "react-router-dom";
import Table from "../../components/Table";
import { useOptions, useRegistry } from "./data";
import { Empty, ErrorNotice, Field, Loading, Pager, ValueStatus } from "./components";
import { dateLabel, money, units } from "./format";

export default function MyAssets() {
  const [params, setParams] = useSearchParams();
  const filters = Object.fromEntries(params);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const assets = useRegistry("holdings", { ...filters, page, page_size: 20 });
  const categories = useOptions("categories");
  const portfolios = useOptions("portfolios");
  const change = (name, value) => setParams(previous => { const next = new URLSearchParams(previous); value ? next.set(name, value) : next.delete(name); next.delete("page"); return next; }, { replace: true });
  const render = (row, field) => {
    if (field === "name") return <Link className="pf-asset-link" to={`/portfolio/assets/${row.asset}`}>{row.name}{row.is_archived && <small className="d-block text-body-secondary">Archived</small>}</Link>;
    if (field === "quantity") return <span className="pf-number">{units(row.quantity)} <small className="text-body-secondary">{row.unit}</small></span>;
    if (field === "recorded_value") return <span className="pf-number">{row.valuation_status === "needs_review" ? "Update needed" : money(row.recorded_value, row.currency)}</span>;
    if (field === "valuation_status") return <ValueStatus row={row} />;
    if (field === "last_updated") return dateLabel(row.last_updated);
    return row[field];
  };
  return <><header className="pf-page-heading"><div><h2>My Assets</h2><p>Your holdings, in their original currencies. Values reflect your recorded valuations.</p></div><Link className="btn btn-primary" to="/portfolio/add">+ Add asset</Link></header>
    <div className="pf-panel pf-filters">
      <Field label="Search assets"><input className="form-control" type="search" value={params.get("search") ?? ""} onChange={e => change("search", e.target.value)} placeholder="Name or symbol" /></Field>
      <Field label="Portfolio"><select className="form-select" value={params.get("portfolio") ?? ""} onChange={e => change("portfolio", e.target.value)}><option value="">All portfolios</option>{portfolios.data?.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
      <Field label="Category"><select className="form-select" value={params.get("category") ?? ""} onChange={e => change("category", e.target.value)}><option value="">All categories</option>{categories.data?.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field>
      <Field label="Currency"><select className="form-select" value={params.get("currency") ?? ""} onChange={e => change("currency", e.target.value)}><option value="">All currencies</option>{["GBP", "USD", "INR"].map(c => <option key={c}>{c}</option>)}</select></Field>
      <Field label="Status"><select className="form-select" value={params.get("is_archived") ?? ""} onChange={e => change("is_archived", e.target.value)}><option value="">All assets</option><option value="false">Active</option><option value="true">Archived</option></select></Field>
      <button className="btn btn-link pf-clear" onClick={() => setParams({})}>Clear filters</button>
    </div>
    <ErrorNotice error={assets.error ?? categories.error ?? portfolios.error} />
    {assets.isPending ? <Loading label="Loading your assets…" /> : assets.data?.count === 0 ? <Empty title="No assets found"><p>{params.size ? "Try a different search or clear your filters." : "Add an asset to start building your personal register."}</p><Link className="btn btn-outline-primary mt-2" to="/portfolio/add">Add an asset</Link></Empty> : assets.data && <div className="pf-panel pf-table-panel"><Table data={assets.data.results.map(row => ({ ...row, id: row.asset }))} tableColumns={["Asset name", "Category", "Portfolio", "Quantity / units", "Currency", "Recorded value", "Valuation status", "Last updated"]} rowFields={["name", "category_name", "portfolio_name", "quantity", "currency", "recorded_value", "valuation_status", "last_updated"]} renderCell={render} /></div>}
    <Pager data={assets.data} page={page} onChange={next => setParams(previous => { const result = new URLSearchParams(previous); result.set("page", next); return result; })} />
  </>;
}
