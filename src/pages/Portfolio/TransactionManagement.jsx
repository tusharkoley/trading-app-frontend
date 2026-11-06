/* eslint-disable react/prop-types */
import { useState } from "react";
import Table from "../../components/Table";
import { portfolioApi } from "../../data/portfolioApi";
import { usePortfolioWrite, useRegistry } from "./data";
import { Confirmation, Empty, ErrorNotice, Field, Loading, Pager } from "./components";
import { dateLabel, decimal, money, multiplyMoney, positive, signed, today, units } from "./format";

const labels = { buy: "Purchase", sell: "Sale", deposit: "Deposit / contribution", withdrawal: "Withdrawal", adjustment: "Adjustment", opening: "Opening balance" };

export default function TransactionManagement({ asset }) {
  const [page, setPage] = useState(1);
  const history = useRegistry("transactions", { asset: asset.id, page, page_size: 10 });
  const [editor, setEditor] = useState(null);
  const [draft, setDraft] = useState({});
  const [reason, setReason] = useState("");
  const [confirmation, setConfirmation] = useState(null);
  const [localError, setLocalError] = useState(null);
  const [success, setSuccess] = useState("");
  const category = asset.category_definition;
  const kinds = category.supported_transaction_types;
  const cash = category.transaction_policy === "cash";
  const write = usePortfolioWrite(({ mode, id, body }, token) => mode === "create" ? portfolioApi.create("transactions", body, token) : portfolioApi.action("transactions", id, mode, body, token));
  const open = (mode, row = {}) => {
    setSuccess(""); setLocalError(null); write.reset(); setReason("");
    setEditor({ mode, row });
    const kind = row.kind ?? ["buy", "deposit", "opening", "adjustment"].find(item => kinds.includes(item)) ?? kinds[0];
    setDraft({ kind, transaction_date: row.transaction_date ?? today(), quantity: row.quantity ? units(row.quantity).replace(/^-/, "") : "", unit_price: row.unit_price ? units(row.unit_price) : cash ? "1" : "", amount: row.amount ? units(row.amount).replace(/^-/, "") : "", fee: row.fee ? units(row.fee) : "0", notes: row.notes ?? "", direction: row.quantity?.startsWith("-") ? "decrease" : "increase" });
  };
  const update = (key, value) => setDraft(previous => ({ ...previous, [key]: value }));
  const prepare = event => {
    event.preventDefault(); setLocalError(null); write.reset();
    try {
      const negative = ["sell", "withdrawal"].includes(draft.kind) || (draft.kind === "adjustment" && draft.direction === "decrease");
      const quantity = signed(positive(draft.quantity), negative);
      const price = cash ? "1" : draft.unit_price.trim() ? decimal(draft.unit_price) : null;
      const amount = cash ? quantity : price !== null ? multiplyMoney(quantity, price) : signed(decimal(draft.amount), negative);
      const fields = { kind: draft.kind, transaction_date: draft.transaction_date, quantity, unit_price: price, amount, fee: decimal(draft.fee || "0"), notes: draft.notes };
      const body = editor.mode === "create" ? { asset: asset.id, ...fields } : { reason, changes: fields };
      setConfirmation({ mode: editor.mode, id: editor.row.id, body });
    } catch (error) { setLocalError(error); }
  };
  const reverse = row => { setReason(""); setLocalError(null); write.reset(); setConfirmation({ mode: "reverse", id: row.id, row }); };
  const confirm = () => {
    const request = confirmation.mode === "reverse" ? { ...confirmation, body: { reason } } : confirmation;
    if (request.mode === "reverse" && !reason.trim()) { setLocalError(new Error("Enter a reason for the reversal.")); return; }
    write.mutate(request, { onSuccess: () => { setConfirmation(null); setEditor(null); setReason(""); setLocalError(null); setSuccess("Transaction saved. Your holdings have been updated."); setPage(1); } });
  };
  const cell = (row, field) => {
    if (field === "transaction_date") return dateLabel(row.transaction_date);
    if (field === "kind") return <>{labels[row.kind] ?? row.kind}{row.reversal_of && <small className="d-block text-body-secondary">Reversal of #{row.reversal_of}</small>}{row.correction_of && <small className="d-block text-body-secondary">Corrects #{row.correction_of}</small>}{row.is_reversed && <small className="d-block text-body-secondary">Reversed</small>}</>;
    if (field === "quantity") return units(row.quantity);
    if (field === "amount" || field === "fee") return money(row[field], row.currency);
    if (field === "actions") return row.reversal_of || row.is_reversed ? <span className="text-body-secondary">Preserved record</span> : <div className="d-flex gap-2"><button className="btn btn-outline-secondary btn-sm" onClick={() => open("correct", row)}>Correct</button><button className="btn btn-outline-danger btn-sm" onClick={() => reverse(row)}>Reverse</button></div>;
    return row[field];
  };
  return <section><div className="pf-page-heading"><div><h3>Transaction history</h3><p>Every change stays in your financial history.</p></div><button className="btn btn-primary" disabled={asset.is_archived || asset.portfolio_archived} onClick={() => open("create")}>+ Record transaction</button></div>
    {success && <div className="alert alert-success" role="status">{success}</div>}
    {editor && <form className="pf-panel mb-4" onSubmit={prepare}><h3>{editor.mode === "correct" ? `Correct transaction #${editor.row.id}` : "Record a transaction"}</h3>{editor.mode === "correct" && <p className="text-body-secondary">The original is preserved. A reversal and replacement will be recorded together.</p>}<ErrorNotice error={localError} /><fieldset disabled={write.isPending} className="pf-form-grid">
      <Field label="Transaction type"><select className="form-select" value={draft.kind} onChange={e => update("kind", e.target.value)}>{kinds.map(kind => <option key={kind} value={kind}>{labels[kind] ?? kind}</option>)}</select></Field>
      <Field label="Transaction date" required><input className="form-control" type="date" value={draft.transaction_date} onChange={e => update("transaction_date", e.target.value)} required /></Field>
      <Field label={`Quantity (${asset.unit})`} required><input className="form-control" inputMode="decimal" value={draft.quantity} onChange={e => update("quantity", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" required /></Field>
      {draft.kind === "adjustment" && <Field label="Balance direction"><select className="form-select" value={draft.direction} onChange={e => update("direction", e.target.value)}><option value="increase">Increase holdings</option><option value="decrease">Decrease holdings</option></select></Field>}
      {!cash && <Field label={`Price per unit (${asset.currency})`} hint="Optional when recording the total amount directly."><input className="form-control" inputMode="decimal" value={draft.unit_price} onChange={e => update("unit_price", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" /></Field>}
      {!cash && !draft.unit_price && <Field label={`Total amount (${asset.currency})`} required><input className="form-control" inputMode="decimal" value={draft.amount} onChange={e => update("amount", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" required /></Field>}
      <Field label={`Fee (${asset.currency})`}><input className="form-control" inputMode="decimal" value={draft.fee} onChange={e => update("fee", e.target.value)} pattern="[0-9]+(\.[0-9]+)?" /></Field>
      <Field label="Notes" required={draft.kind === "adjustment"}><textarea className="form-control" value={draft.notes} onChange={e => update("notes", e.target.value)} required={draft.kind === "adjustment"} rows={2} /></Field>
      {editor.mode === "correct" && <Field label="Reason for correction" required><textarea className="form-control" value={reason} onChange={e => setReason(e.target.value)} required maxLength={2000} rows={2} /></Field>}
      <div className="pf-form-actions"><button className="btn btn-outline-secondary" type="button" onClick={() => setEditor(null)}>Cancel</button><button className="btn btn-primary">Review transaction</button></div>
    </fieldset></form>}
    <ErrorNotice error={history.error} />{history.isPending ? <Loading label="Loading transaction history…" /> : history.data?.count === 0 ? <Empty title="No transactions yet">Record an opening balance or your first transaction.</Empty> : history.data && <div className="pf-panel pf-table-panel"><Table data={history.data.results} tableColumns={["Date", "Transaction", "Quantity", "Amount", "Fee", "Actions"]} rowFields={["transaction_date", "kind", "quantity", "amount", "fee", "actions"]} renderCell={cell} /></div>}
    <Pager data={history.data} page={page} onChange={setPage} />
    {confirmation && <Confirmation title={confirmation.mode === "reverse" ? "Reverse this transaction?" : confirmation.mode === "correct" ? "Confirm this correction?" : "Record this transaction?"} confirmLabel={confirmation.mode === "reverse" ? "Reverse transaction" : "Confirm and save"} pending={write.isPending} error={write.error ?? localError} onCancel={() => { setConfirmation(null); setLocalError(null); write.reset(); }} onConfirm={confirm}>
      {confirmation.mode === "reverse" ? <><p>This adds an exact reversing entry for transaction #{confirmation.id}. The original remains in the history.</p><Field label="Reason for reversal" required><textarea className="form-control" value={reason} onChange={e => setReason(e.target.value)} rows={3} maxLength={2000} autoFocus /></Field></> : <><p>{confirmation.mode === "correct" ? "A reversal and a corrected replacement will be saved atomically." : "This will add a new permanent record to your financial history."}</p><dl className="pf-facts"><dt>Quantity</dt><dd>{units((confirmation.body.changes ?? confirmation.body).quantity)} {asset.unit}</dd><dt>Amount</dt><dd>{money((confirmation.body.changes ?? confirmation.body).amount, asset.currency)}</dd><dt>Effective date</dt><dd>{dateLabel((confirmation.body.changes ?? confirmation.body).transaction_date)}</dd></dl></>}
    </Confirmation>}
  </section>;
}
