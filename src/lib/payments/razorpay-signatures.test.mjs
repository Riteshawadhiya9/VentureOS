import { test } from "node:test";
import assert from "node:assert/strict";
import { createHmac, createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import vm from "node:vm";
import ts from "typescript";

const require = createRequire(import.meta.url);
const source = readFileSync(new URL("./razorpay-signatures.ts", import.meta.url), "utf8");
const code = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const context = { exports: {}, require, Buffer };
vm.runInNewContext(code, context);
const { validHmac, validCheckoutSignature, isCapturedPayment } = context.exports;
const secret = "synthetic-test-secret";
const sign = body => createHmac("sha256", secret).update(body).digest("hex");

test("checkout signatures bind the server order and payment IDs", () => {
  const signature = sign("order_ABC|pay_XYZ");
  assert.equal(validCheckoutSignature("order_ABC", "pay_XYZ", signature, secret), true);
  assert.equal(validCheckoutSignature("order_OTHER", "pay_XYZ", signature, secret), false);
  assert.equal(validCheckoutSignature("order_ABC", "pay_XYZ", "00", secret), false);
  assert.equal(validCheckoutSignature("bad", "pay_XYZ", signature, secret), false);
});

test("webhook signatures require the exact raw bytes and separate secret", () => {
  const raw = Buffer.from('{ "event": "payment.captured" }');
  assert.equal(validHmac(raw, sign(raw), secret), true);
  assert.equal(validHmac(Buffer.from('{"event":"payment.captured"}'), sign(raw), secret), false);
  assert.equal(validHmac(raw, sign(raw), "other-secret"), false);
  assert.equal(createHash("sha256").update(raw).digest("hex").length, 64);
});

test("fulfillment requires an exact captured INR payment", () => {
  const payment = { id: "pay_XYZ", order_id: "order_ABC", amount: 4900, currency: "INR", status: "captured", captured: true };
  assert.equal(isCapturedPayment(payment, "order_ABC", "pay_XYZ", 4900), true);
  for (const change of [{ status: "authorized" }, { captured: false }, { amount: 1 }, { currency: "USD" }, { order_id: "order_OTHER" }, { id: "pay_OTHER" }]) {
    assert.equal(isCapturedPayment({ ...payment, ...change }, "order_ABC", "pay_XYZ", 4900), false);
  }
});
