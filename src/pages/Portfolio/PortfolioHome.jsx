import { useState } from "react";
import { Link } from "react-router-dom";
import { usePortfolioWrite, useRegistry } from "./data";
import { portfolioApi } from "../../data/portfolioApi";
import { Empty, ErrorNotice, Field, Loading, Pager } from "./components";
import { dateLabel } from "./format";

export default function PortfolioHome() {
  const [page, setPage] = useState(1);
  const [name, setName] = useState("");
  const [currency, setCurrency] = useState("GBP");
  const [showForm, setShowForm] = useState(false);
  const portfolios = useRegistry("portfolios", { page, page_size: 12 });
  const create = usePortfolioWrite((body, token) => portfolioApi.create("portfolios", body, token));
  const submit = event => {
    event.preventDefault();
    create.mutate({ name, base_currency: currency }, { onSuccess: () => { setName(""); setShowForm(false); setPage(1); } });
  };
  return <><header className="pf-page-heading"><div><h2>Your portfolios</h2><p>Keep your assets organised around what matters to you.</p></div><button className="btn btn-primary" onClick={() => setShowForm(!showForm)}>{showForm ? "Close form" : "+ New portfolio"}</button></header>
    {showForm && <form className="pf-panel mb-4" onSubmit={submit}><h3>Create a portfolio</h3><ErrorNotice error={create.error} /><fieldset disabled={create.isPending} className="pf-form-grid">
      <Field label="Portfolio name" required><input className="form-control" value={name} onChange={e => setName(e.target.value)} maxLength={120} required autoFocus /></Field>
      <Field label="Base currency" hint="This is fixed after creation."><select className="form-select" value={currency} onChange={e => setCurrency(e.target.value)}>{["GBP", "USD", "INR"].map(c => <option key={c}>{c}</option>)}</select></Field>
      <div className="pf-form-actions"><button className="btn btn-primary" disabled={!name.trim()}>{create.isPending ? "Creating…" : "Create portfolio"}</button></div>
    </fieldset></form>}
    <ErrorNotice error={portfolios.error} />
    {portfolios.isPending ? <Loading /> : portfolios.data?.count === 0 ? <Empty title="Start with your first portfolio"><p>Create a portfolio, then add the assets you own.</p><button className="btn btn-primary mt-2" onClick={() => setShowForm(true)}>Create portfolio</button></Empty> : <div className="pf-card-grid">{portfolios.data?.results.map(item => <article className="pf-panel pf-portfolio-card" key={item.id}>
      <div className="d-flex justify-content-between gap-3"><span className="pf-card-icon" aria-hidden="true">▱</span><span className="pf-currency">{item.base_currency}</span></div><h3>{item.name}</h3><p>{item.is_archived ? "Archived portfolio" : "Personal asset portfolio"}</p><small className="text-body-secondary">Created {dateLabel(item.created_at)}</small><Link className="pf-card-link" to={`/portfolio/assets?portfolio=${item.id}`}>View assets <span aria-hidden="true">→</span></Link>
    </article>)}</div>}
    <Pager data={portfolios.data} page={page} onChange={setPage} />
  </>;
}
