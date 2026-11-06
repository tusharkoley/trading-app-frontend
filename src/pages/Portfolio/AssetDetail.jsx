/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import Table from "../../components/Table";
import { portfolioApi } from "../../data/portfolioApi";
import { useAsset, usePortfolioWrite, useSummary, useValuations } from "./data";
import { Confirmation, Empty, ErrorNotice, Field, Loading, Pager, ValueStatus } from "./components";
import { dateLabel, decimal, money, title, today, units } from "./format";
import { MetadataFields, metadataPayload } from "./AddAsset";
import TransactionManagement from "./TransactionManagement";

function AssetInformation({ asset }) {
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(asset.name);
  const [metadata, setMetadata] = useState(asset.metadata);
  const [localError, setLocalError] = useState(null);
  const update = usePortfolioWrite((body, token) => portfolioApi.update("assets", asset.id, body, token));
  const schema = asset.category_definition.metadata_schema;
  const edit = () => { setName(asset.name); setMetadata(Object.fromEntries(Object.entries(asset.metadata).map(([key, value]) => [key, typeof value === "object" && value !== null ? JSON.stringify(value) : value]))); setLocalError(null); update.reset(); setEditing(true); };
  const submit = event => {
    event.preventDefault(); setLocalError(null);
    try { update.mutate({ name, metadata: metadataPayload(schema, metadata) }, { onSuccess: () => setEditing(false) }); }
    catch (error) { setLocalError(error); }
  };
  if (editing) return <form className="pf-panel" onSubmit={submit}><h3>Edit asset information</h3><ErrorNotice error={update.error ?? localError} /><fieldset disabled={update.isPending} className="pf-form-grid"><Field label="Asset name" required><input className="form-control" value={name} onChange={e => setName(e.target.value)} required maxLength={160} /></Field><MetadataFields schema={schema} values={metadata} onChange={(key, value) => setMetadata(previous => ({ ...previous, [key]: value }))} /><div className="pf-form-actions"><button className="btn btn-outline-secondary" type="button" onClick={() => setEditing(false)}>Cancel</button><button className="btn btn-primary">{update.isPending ? "Saving…" : "Save information"}</button></div></fieldset></form>;
  return <section className="pf-panel"><div className="pf-page-heading"><h3>Asset information</h3><button className="btn btn-outline-secondary btn-sm" onClick={edit}>Edit information</button></div><dl className="pf-facts"><dt>Portfolio</dt><dd>{asset.portfolio_name}</dd><dt>Category</dt><dd>{asset.category_definition.name}</dd><dt>Original currency</dt><dd>{asset.currency}</dd><dt>Measurement</dt><dd>{asset.unit}</dd>{asset.market_symbol && <><dt>Symbol</dt><dd>{asset.market_symbol}</dd></>}{Object.entries(asset.metadata).map(([key, value]) => <div className="pf-fact-row" key={key}><dt>{schema.properties?.[key]?.title ?? title(key)}</dt><dd>{typeof value === "object" ? JSON.stringify(value) : String(value)}</dd></div>)}</dl></section>;
}

function Valuations({ asset }) {
  const [page, setPage] = useState(1);
  const data = useValuations(asset.id, page);
  const [showForm, setShowForm] = useState(false);
  const [draft, setDraft] = useState({ value: "", basis: asset.category_definition.metadata_schema?.["x-entry"]?.valuation_basis ?? "unit", date: today(), source: "User recorded", notes: "" });
  const [confirm, setConfirm] = useState(null);
  const [localError, setLocalError] = useState(null);
  const write = usePortfolioWrite((body, token) => portfolioApi.action("assets", asset.id, "valuations", body, token));
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const prepare = event => { event.preventDefault(); setLocalError(null); write.reset(); try { setConfirm({ value: decimal(draft.value), basis: draft.basis, valued_at: `${draft.date}T00:00:00Z`, source: draft.source, notes: draft.notes }); } catch (error) { setLocalError(error); } };
  const render = (row, field) => {
    if (field === "valued_at") return dateLabel(row.valued_at);
    if (field === "value") return money(row.value, row.currency);
    if (field === "basis") return row.basis === "unit" ? `Per ${asset.unit}` : "Total owned interest";
    if (field === "revision") return `Revision ${row.revision}`;
    return row[field];
  };
  return <section><div className="pf-page-heading"><div><h3>Recorded valuations</h3><p>Statements and estimates you have recorded. Earlier records are preserved.</p></div><button className="btn btn-primary" disabled={asset.is_archived || asset.portfolio_archived} onClick={() => { setShowForm(!showForm); setLocalError(null); write.reset(); }}>+ Record value</button></div>
    {showForm && <form className="pf-panel mb-4" onSubmit={prepare}><ErrorNotice error={localError} /><fieldset disabled={write.isPending} className="pf-form-grid"><Field label={`Recorded value (${asset.currency})`} required><input className="form-control" inputMode="decimal" pattern="[0-9]+(\.[0-9]+)?" value={draft.value} onChange={e => update("value", e.target.value)} required /></Field><Field label="Valuation basis"><select className="form-select" value={draft.basis} onChange={e => update("basis", e.target.value)}><option value="unit">Value per {asset.unit}</option><option value="total">Total value of owned interest</option></select></Field><Field label="Valuation date" required><input className="form-control" type="date" max={today()} value={draft.date} onChange={e => update("date", e.target.value)} required /></Field><Field label="Source" required><input className="form-control" value={draft.source} onChange={e => update("source", e.target.value)} required maxLength={120} /></Field><Field label="Notes"><textarea className="form-control" value={draft.notes} onChange={e => update("notes", e.target.value)} rows={2} /></Field><div className="pf-form-actions"><button className="btn btn-outline-secondary" type="button" onClick={() => setShowForm(false)}>Cancel</button><button className="btn btn-primary">Review valuation</button></div></fieldset></form>}
    <ErrorNotice error={data.error} />{data.isPending ? <Loading label="Loading valuations…" /> : data.data?.count === 0 ? <Empty title="No valuation recorded">Record a value from a statement or your own estimate.</Empty> : data.data && <div className="pf-panel pf-table-panel"><Table data={data.data.results} tableColumns={["Valuation date", "Recorded value", "Basis", "Source", "Revision"]} rowFields={["valued_at", "value", "basis", "source", "revision"]} renderCell={render} /></div>}<Pager data={data.data} page={page} onChange={setPage} />
    {confirm && <Confirmation title="Record this valuation?" confirmLabel="Save valuation" pending={write.isPending} error={write.error} onCancel={() => setConfirm(null)} onConfirm={() => write.mutate(confirm, { onSuccess: () => { setConfirm(null); setShowForm(false); setPage(1); } })}><p>{money(confirm.value, asset.currency)} · {confirm.basis === "unit" ? `per ${asset.unit}` : "total owned interest"} · {dateLabel(confirm.valued_at)}</p><p>This adds a new record. Any previous valuation remains in the history.</p></Confirmation>}
  </section>;
}

export default function AssetDetail() {
  const { id } = useParams();
  const asset = useAsset(id);
  const summary = useSummary(id);
  const [tab, setTab] = useState("transactions");
  const [archive, setArchive] = useState(false);
  const archiveWrite = usePortfolioWrite((body, token) => portfolioApi.action("assets", id, "archive", body, token));
  if (asset.isPending) return <Loading label="Loading asset…" />;
  if (asset.error) return <><Link to="/portfolio/assets">← Back to My Assets</Link><ErrorNotice error={asset.error} /></>;
  const item = asset.data;
  const row = summary.data;
  return <><Link className="pf-back" to="/portfolio/assets">← Back to My Assets</Link><header className="pf-page-heading"><div><span className="pf-eyebrow">{item.category_definition.name} · {item.portfolio_name}</span><h2>{item.name}</h2>{item.is_archived && <span className="badge text-bg-secondary">Archived</span>}</div><button className="btn btn-outline-danger" disabled={item.is_archived} onClick={() => { archiveWrite.reset(); setArchive(true); }}>Archive asset</button></header>
    <ErrorNotice error={summary.error} /><div className="pf-detail-metrics"><div className="pf-panel"><span className="pf-metric-label">Current holdings</span><strong>{row ? units(row.quantity) : "—"}</strong><small>{item.unit}</small></div><div className="pf-panel"><span className="pf-metric-label">Current recorded value</span><strong className="pf-value">{row?.valuation_status === "needs_review" ? "Update needed" : row ? money(row.recorded_value, item.currency) : "—"}</strong><ValueStatus row={row} /></div><div className="pf-panel"><span className="pf-metric-label">Original currency</span><strong>{item.currency}</strong><small>Values stay in this currency</small></div><div className="pf-panel"><span className="pf-metric-label">Last valuation</span><strong className="pf-date-value">{dateLabel(row?.valuation_date)}</strong><small>Manually recorded values</small></div></div>
    {row?.valuation_status === "needs_review" && <div className="alert alert-warning">Your holdings changed after the last total valuation. Record a new value to keep the asset up to date.</div>}
    <nav className="pf-detail-tabs" aria-label="Asset sections">{[["transactions", "Transactions"], ["valuations", "Valuations"], ["information", "Asset information"]].map(([key, label]) => <button key={key} className={tab === key ? "active" : ""} onClick={() => setTab(key)} aria-pressed={tab === key}>{label}</button>)}</nav>
    {tab === "transactions" && <TransactionManagement asset={item} />}{tab === "valuations" && <Valuations asset={item} />}{tab === "information" && <AssetInformation asset={item} />}
    {archive && <Confirmation title="Archive this asset?" confirmLabel="Archive asset" pending={archiveWrite.isPending} error={archiveWrite.error} onCancel={() => setArchive(false)} onConfirm={() => archiveWrite.mutate({}, { onSuccess: () => setArchive(false) })}><p>This keeps all transactions and valuations. New transactions will be disabled; historical corrections remain available.</p><p>You can find it later using the Archived filter in My Assets.</p></Confirmation>}
  </>;
}
