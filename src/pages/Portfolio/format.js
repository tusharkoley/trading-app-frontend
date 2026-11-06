export function decimal(value) {
  const text = String(value ?? "").trim();
  if (!/^-?\d+(\.\d+)?$/.test(text)) throw new Error("Enter a valid decimal amount.");
  return text;
}

export function signed(value, negative = false) {
  return `${negative ? "-" : ""}${decimal(value).replace(/^-/, "")}`;
}

export function positive(value) {
  const result = decimal(value);
  if (scaled(result) <= 0n) throw new Error("Quantity must be greater than zero.");
  return result;
}

function scaled(value, places = 12) {
  const input = decimal(value);
  const [whole, fraction = ""] = input.replace(/^-/, "").split(".");
  if (fraction.length > places) throw new Error(`Use at most ${places} decimal places.`);
  return BigInt(`${whole}${fraction.padEnd(places, "0")}`) * (input.startsWith("-") ? -1n : 1n);
}

export function multiplyMoney(quantity, price) {
  const product = scaled(quantity) * scaled(price);
  const sign = product < 0n ? "-" : "";
  const absolute = product < 0n ? -product : product;
  const divisor = 10n ** 16n;
  let rounded = absolute / divisor;
  const remainder = absolute % divisor;
  if (remainder * 2n > divisor || (remainder * 2n === divisor && rounded % 2n === 1n)) rounded += 1n;
  const digits = rounded.toString().padStart(9, "0");
  return `${sign}${digits.slice(0, -8)}.${digits.slice(-8)}`;
}

export function units(value) {
  if (value === null || value === undefined || value === "") return "—";
  return String(value).replace(/(\.\d*?[1-9])0+$/, "$1").replace(/\.0+$/, "");
}

export function money(value, currency) {
  if (value === null || value === undefined) return "Not recorded";
  const [whole, fraction = ""] = units(value).split(".");
  return `${currency} ${whole.replace(/\B(?=(\d{3})+(?!\d))/g, ",")}.${fraction.padEnd(2, "0")}`;
}

export function dateLabel(value) {
  if (!value) return "—";
  const parsed = new Date(value);
  return Number.isNaN(parsed.getTime()) ? "—" : new Intl.DateTimeFormat("en-GB", { dateStyle: "medium" }).format(parsed);
}

export function today() { return new Date().toISOString().slice(0, 10); }
export function title(value) { return value.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase()); }

export function errorLines(error) {
  const result = [];
  const walk = (value, path = "") => {
    if (Array.isArray(value)) value.forEach(item => walk(item, path));
    else if (value && typeof value === "object") Object.entries(value).forEach(([key, item]) => walk(item, [path, key].filter(Boolean).join(" · ")));
    else if (value !== undefined && value !== null) result.push(`${path && path !== "detail" && path !== "non_field_errors" ? `${title(path)}: ` : ""}${value}`);
  };
  if (error?.response?.status === 401) return ["Your session has expired. Please sign in again."];
  if (error?.response?.status === 404) return ["This record is unavailable or does not belong to your account."];
  walk(error?.response?.data ?? error?.message ?? "Unable to complete the request. Please try again.");
  return result;
}

export function assetPayload(draft, category, metadata) {
  const config = category.metadata_schema?.["x-entry"] ?? {};
  const balance = config.balance_mode || draft.unit === "$currency";
  const quantity = decimal(draft.quantity);
  if (scaled(quantity) < 0n || (!balance && scaled(quantity) === 0n)) throw new Error("Opening quantity must be positive; balances may be zero.");
  const price = balance ? "1" : draft.unit_price?.trim();
  const amount = price ? multiplyMoney(quantity, price) : decimal(draft.amount);
  const kind = ["opening", "buy", "deposit"].find(item => category.supported_transaction_types.includes(item));
  if (!kind) throw new Error("This category does not support an opening entry. Ask an administrator to configure it.");
  const payload = {
    portfolio: Number(draft.portfolio), category: category.id, name: draft.name.trim(),
    currency: draft.currency, unit: balance ? draft.currency : draft.unit,
    market_symbol: draft.market_symbol?.trim() ?? "", metadata, valuation_method: draft.valuation_method ?? "manual",
    opening_transaction: { kind, transaction_date: draft.transaction_date, quantity, amount,
      ...(price ? { unit_price: decimal(price) } : {}), notes: draft.notes ?? "" },
  };
  if (balance && scaled(quantity) === 0n) delete payload.opening_transaction;
  if (balance || draft.value?.trim()) payload.initial_valuation = {
    valued_at: `${draft.valuation_date}T00:00:00Z`, basis: balance ? "unit" : config.valuation_basis ?? "unit",
    value: balance ? "1" : decimal(draft.value), source: balance ? "Reported balance" : "User recorded",
  };
  return payload;
}
