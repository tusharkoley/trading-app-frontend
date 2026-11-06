/* eslint-disable react/prop-types */
import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { portfolioApi } from "../../data/portfolioApi";
import { getSessionToken } from "../../idleSession";
import { useOptions, usePortfolioSession, usePortfolioWrite } from "./data";
import { Empty, ErrorNotice, Field, Loading } from "./components";
import { assetPayload, title, today } from "./format";

export function MetadataFields({ schema, values, onChange }) {
  return Object.entries(schema?.properties ?? {}).map(([key, property]) => {
    const required = schema.required?.includes(key);
    const set = event => {
      let value = event.target.value;
      if (property.type === "boolean") value = event.target.checked;
      onChange(key, value);
    };
    const props = { className: "form-control", value: values[key] ?? "", onChange: set, required, maxLength: property.maxLength };
    let input;
    if (property.enum) input = <select {...props} className="form-select"><option value="">Select…</option>{property.enum.map(option => <option key={String(option)} value={option}>{String(option)}</option>)}</select>;
    else if (property.type === "boolean") input = <input type="checkbox" checked={!!values[key]} onChange={set} className="form-check-input" />;
    else if (property.type === "number" || property.type === "integer") input = <input {...props} type="number" min={property.minimum ?? property.exclusiveMinimum} max={property.maximum} step={property.type === "integer" ? "1" : "any"} />;
    else if (property.type === "object" || property.type === "array") input = <textarea {...props} rows={3} placeholder="JSON" />;
    else input = <input {...props} type={property.format === "date" ? "date" : "text"} />;
    return <Field key={key} label={property.title ?? title(key)} required={required} hint={property.description}>{input}</Field>;
  });
}

export function metadataPayload(schema, values) {
  const result = {};
  for (const [key, property] of Object.entries(schema?.properties ?? {})) {
    const value = values[key];
    if (value === "" || value === undefined) continue;
    result[key] = ["number", "integer"].includes(property.type) ? Number(value) : ["object", "array"].includes(property.type) ? JSON.parse(value) : value;
  }
  return result;
}

export default function AddAsset() {
  const categories = useOptions("categories");
  const portfolios = useOptions("portfolios");
  const [params] = useSearchParams();
  const [categoryId, setCategoryId] = useState("");
  const [draft, setDraft] = useState({ portfolio: params.get("portfolio") ?? "", name: "", currency: "GBP", unit: "unit", quantity: "", amount: "", unit_price: "", value: "", transaction_date: today(), valuation_date: today(), notes: "Opening balance" });
  const [metadata, setMetadata] = useState({});
  const [localError, setLocalError] = useState(null);
  const navigate = useNavigate();
  const token = usePortfolioSession();
  const create = usePortfolioWrite((body, auth) => portfolioApi.create("assets", body, auth));
  const category = categories.data?.find(c => String(c.id) === categoryId);
  const config = category?.metadata_schema?.["x-entry"] ?? {};
  const balance = config.balance_mode || draft.unit === "$currency";
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const chooseCategory = value => {
    setCategoryId(value); setLocalError(null); create.reset();
    const selected = categories.data.find(c => String(c.id) === value);
    const entry = selected?.metadata_schema?.["x-entry"] ?? {};
    setDraft(previous => ({ ...previous, unit: entry.default_unit ?? "unit", quantity: entry.default_quantity ?? "", unit_price: "", amount: "", value: "", market_symbol: "", valuation_method: selected?.valuation_strategy === "market" ? "market" : "manual" }));
    setMetadata(Object.fromEntries(Object.entries(selected?.metadata_schema?.properties ?? {}).filter(([, field]) => field.default !== undefined).map(([key, field]) => [key, field.default])));
  };
  const submit = async event => {
    event.preventDefault(); setLocalError(null);
    try {
      const body = assetPayload(draft, category, metadataPayload(category.metadata_schema, metadata));
      const asset = await create.mutateAsync(body);
      if (getSessionToken() === token) navigate(`/portfolio/assets/${asset.id}`, { replace: true });
    } catch (error) { setLocalError(error); }
  };
  if (categories.isPending || portfolios.isPending) return <Loading label="Loading asset categories…" />;
  if (categories.error || portfolios.error) return <ErrorNotice error={categories.error ?? portfolios.error} />;
  const activePortfolios = portfolios.data.filter(item => !item.is_archived);
  if (!activePortfolios.length) return <Empty title="Create a portfolio first"><p>Your new asset needs a portfolio to belong to.</p><Link className="btn btn-primary mt-2" to="/portfolio">Go to portfolios</Link></Empty>;
  return <><header className="pf-page-heading"><div><h2>Add an asset</h2><p>One register for the things you own. Start with an asset category.</p></div><Link className="btn btn-outline-secondary" to="/portfolio/assets">Cancel</Link></header>
    <form onSubmit={submit} className="pf-entry-form"><ErrorNotice error={localError ?? create.error} /><fieldset disabled={create.isPending}>
      <section className="pf-panel"><h3><span className="pf-step">1</span> Choose a category</h3><Field label="Asset category" required><select className="form-select" value={categoryId} onChange={e => chooseCategory(e.target.value)} required><option value="">Select an asset category</option>{categories.data.filter(c => c.supported_transaction_types.some(kind => ["opening", "buy", "deposit"].includes(kind))).map(c => <option key={c.id} value={c.id}>{c.name}</option>)}</select></Field></section>
      {category && <><section className="pf-panel"><h3><span className="pf-step">2</span> Asset information</h3><div className="pf-form-grid">
        <Field label="Portfolio" required><select className="form-select" value={draft.portfolio} onChange={e => update("portfolio", e.target.value)} required><option value="">Select a portfolio</option>{activePortfolios.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></Field>
        <Field label={config.name_label ?? "Asset name"} required><input className="form-control" value={draft.name} onChange={e => update("name", e.target.value)} required maxLength={160} /></Field>
        <Field label="Original currency"><select className="form-select" value={draft.currency} onChange={e => update("currency", e.target.value)}>{["GBP", "USD", "INR"].map(c => <option key={c}>{c}</option>)}</select></Field>
        {(config.symbol_label || draft.valuation_method === "market") && <Field label={config.symbol_label ?? "Market symbol"} required><input className="form-control" value={draft.market_symbol ?? ""} onChange={e => update("market_symbol", e.target.value)} maxLength={50} required /></Field>}
        <MetadataFields schema={category.metadata_schema} values={metadata} onChange={(key, value) => setMetadata(previous => ({ ...previous, [key]: value }))} />
      </div></section>
      <section className="pf-panel"><h3><span className="pf-step">3</span> Opening record</h3><p className="text-body-secondary">Enter what you own and its original purchase or opening value.</p><div className="pf-form-grid">
        <Field label={config.quantity_label ?? "Quantity / units"} required><input className="form-control" inputMode="decimal" value={draft.quantity} onChange={e => update("quantity", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" required /></Field>
        {config.unit_options ? <Field label="Measurement"><select className="form-select" value={draft.unit} onChange={e => update("unit", e.target.value)}>{config.unit_options.map(unit => <option key={unit} value={unit}>{unit === "$currency" ? `Reported balance (${draft.currency})` : unit}</option>)}</select></Field> : <Field label="Unit"><input className="form-control" value={draft.unit === "$currency" ? draft.currency : draft.unit} onChange={e => update("unit", e.target.value)} readOnly={balance} required /></Field>}
        <Field label="Purchase / opening date" required><input className="form-control" type="date" value={draft.transaction_date} onChange={e => update("transaction_date", e.target.value)} required /></Field>
        {!balance && config.valuation_basis !== "total" && <Field label="Purchase price per unit" hint="Optional. The opening value is calculated exactly from quantity × price."><input className="form-control" inputMode="decimal" value={draft.unit_price} onChange={e => update("unit_price", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" /></Field>}
        {!balance && !draft.unit_price && <Field label={`${config.book_value_label ?? "Purchase / opening value"} (${draft.currency})`} required><input className="form-control" inputMode="decimal" value={draft.amount} onChange={e => update("amount", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" required /></Field>}
      </div></section>
      {!balance && <section className="pf-panel"><h3><span className="pf-step">4</span> Recorded valuation <small className="text-body-secondary">Optional</small></h3><p className="text-body-secondary">Use a statement or your estimate. You can add or update this later.</p><div className="pf-form-grid"><Field label={`${config.valuation_label ?? "Recorded value per unit"} (${draft.currency})`}><input className="form-control" inputMode="decimal" value={draft.value} onChange={e => update("value", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" /></Field><Field label="Valuation date"><input className="form-control" type="date" max={today()} value={draft.valuation_date} onChange={e => update("valuation_date", e.target.value)} required={!!draft.value} /></Field></div></section>}
      <div className="pf-form-actions"><Link className="btn btn-outline-secondary" to="/portfolio/assets">Cancel</Link><button className="btn btn-primary" type="submit">{create.isPending ? "Saving asset…" : "Save asset and opening record"}</button></div></>}
    </fieldset></form>
  </>;
}
