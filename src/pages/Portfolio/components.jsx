/* eslint-disable react/prop-types */
import { useEffect, useRef } from "react";
import { errorLines, dateLabel } from "./format";

export function ErrorNotice({ error }) {
  return error ? <div className="alert alert-danger" role="alert"><ul className="mb-0">{errorLines(error).map((line, i) => <li key={i}>{line}</li>)}</ul></div> : null;
}

export function Loading({ label = "Loading your portfolio…" }) {
  return <div className="pf-state" role="status"><span className="spinner-border spinner-border-sm me-2" aria-hidden="true" />{label}</div>;
}

export function Empty({ title, children }) {
  return <div className="pf-empty"><div className="pf-empty-icon" aria-hidden="true">◇</div><h2>{title}</h2><div className="text-body-secondary">{children}</div></div>;
}

export function Pager({ data, page, onChange }) {
  if (!data || data.count === 0) return null;
  return <nav className="pf-pager" aria-label="Results pages"><span>{data.count} results · Page {page}</span><div className="d-flex gap-2">
    <button className="btn btn-outline-secondary btn-sm" disabled={!data.previous} onClick={() => onChange(page - 1)}>Previous</button>
    <button className="btn btn-outline-secondary btn-sm" disabled={!data.next} onClick={() => onChange(page + 1)}>Next</button>
  </div></nav>;
}

export function Field({ label, children, hint, required }) {
  return <label className="pf-field"><span>{label}{required && <span aria-hidden="true"> *</span>}</span>{children}{hint && <small className="text-body-secondary">{hint}</small>}</label>;
}

export function Confirmation({ title, children, confirmLabel = "Confirm", pending, error, onCancel, onConfirm }) {
  const dialog = useRef(null);
  useEffect(() => {
    const element = dialog.current;
    element.showModal();
    return () => { if (element.open) element.close(); };
  }, []);
  return <dialog ref={dialog} className="pf-dialog" aria-labelledby="pf-confirm-title" onCancel={event => { event.preventDefault(); if (!pending) onCancel(); }}>
    <h2 id="pf-confirm-title">{title}</h2><div className="my-3">{children}</div><ErrorNotice error={error} />
    <div className="d-flex justify-content-end gap-2"><button className="btn btn-outline-secondary" disabled={pending} onClick={onCancel}>Cancel</button><button className="btn btn-danger" disabled={pending} onClick={onConfirm}>{pending ? "Saving…" : confirmLabel}</button></div>
  </dialog>;
}

export function ValueStatus({ row }) {
  const status = row?.valuation_status ?? "unvalued";
  const label = status === "recorded" ? "Recorded" : status === "needs_review" ? "Update needed" : "Not valued";
  return <span className={`pf-status pf-status-${status}`} title={row?.valuation_date ? `Last recorded ${dateLabel(row.valuation_date)}` : "No valuation has been recorded"}><span aria-hidden="true">●</span> {label}</span>;
}
