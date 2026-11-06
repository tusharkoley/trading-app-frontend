import { test } from "node:test";
import assert from "node:assert/strict";
import { assetPayload, errorLines, money, multiplyMoney, positive, signed, units } from "./format.js";

test("money multiplication preserves decimal precision and rounds half-even", () => {
  assert.equal(multiplyMoney("0.1", "0.2"), "0.02000000");
  assert.equal(multiplyMoney("1", "1.000000005"), "1.00000000");
  assert.equal(multiplyMoney("1", "1.000000015"), "1.00000002");
  assert.equal(multiplyMoney("-2.5", "12.5"), "-31.25000000");
  assert.equal(multiplyMoney("9007199254740993", "1"), "9007199254740993.00000000");
});

test("formatting never converts money or holdings to a floating point number", () => {
  assert.equal(units("12.120000000000"), "12.12");
  assert.equal(money("9007199254740993.01", "GBP"), "GBP 9,007,199,254,740,993.01");
  assert.equal(money(null, "GBP"), "Not recorded");
  assert.equal(signed("2.5", true), "-2.5");
  assert.throws(() => positive("0"));
  assert.throws(() => positive("-1"));
  assert.throws(() => multiplyMoney("NaN", "1"));
});

test("dynamic asset registration maps cash balance into currency units", () => {
  const category = { id: 4, supported_transaction_types: ["opening"], metadata_schema: { "x-entry": { balance_mode: true } } };
  const body = assetPayload({ portfolio: "2", name: "Bank", currency: "GBP", unit: "$currency", quantity: "123.45", transaction_date: "2026-11-06", valuation_date: "2026-11-06" }, category, {});
  assert.equal(body.unit, "GBP");
  assert.equal(body.opening_transaction.amount, "123.45000000");
  assert.equal(body.initial_valuation.basis, "unit");
  assert.equal(body.initial_valuation.value, "1");
  const empty = assetPayload({ portfolio: "2", name: "Empty bank", currency: "GBP", unit: "$currency", quantity: "0", transaction_date: "2026-11-06", valuation_date: "2026-11-06" }, category, {});
  assert.equal(empty.opening_transaction, undefined);
  assert.equal(empty.initial_valuation.value, "1");
});

test("property register keeps purchase amount and owned-interest valuation separate", () => {
  const category = { id: 3, supported_transaction_types: ["opening"], metadata_schema: { "x-entry": { valuation_basis: "total" } } };
  const body = assetPayload({ portfolio: "2", name: "Home", currency: "GBP", unit: "property", quantity: "0.5", amount: "100000", value: "120000", transaction_date: "2020-01-01", valuation_date: "2026-11-06" }, category, { location: "London" });
  assert.equal(body.opening_transaction.amount, "100000");
  assert.equal(body.initial_valuation.value, "120000");
  assert.equal(body.initial_valuation.basis, "total");
  assert.equal(body.metadata.location, "London");
});

test("server field errors remain visible, including nested opening failures", () => {
  assert.deepEqual(errorLines({ response: { data: { opening_transaction: { quantity: ["Insufficient holdings"] } } } }), ["Opening Transaction · Quantity: Insufficient holdings"]);
});
