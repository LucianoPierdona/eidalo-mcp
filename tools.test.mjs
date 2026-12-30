import assert from "node:assert/strict";
import test from "node:test";
import { registerTools } from "./register-tools.mjs";

const first = ["get_pricing", "upload_glb", "get_asset_status", "quote_glb_spin", "render_spin", "get_job_status"];
const later = ["cancel_spin", "upload_finish_photos", "quote_finishes_spin", "list_recent_jobs", "get_credit_balance",
  "list_configurators", "get_configurator", "list_quote_requests", "get_configurator_starter", "prepare_configurator"];
const expected = [...first, ...later];
function register(names) {
  const tools = new Map();
  registerTools({
    registerTool(name, spec, run) { tools.set(name, { spec, run }); }
  }, {
    presets: ["studio_36_2k_v1", "studio_36_4k_v1"], pilot: false, scope: "eidalo:render",
    resourceUri: "ui://eidalo/spin-v3.html"
  }, Object.fromEntries(names.map(name => [name, async () => name])));
  return tools;
}
const tools = register(expected);

test("all sixteen tools use OAuth and dispatch to the named handler", async () => {
  assert.deepEqual([...tools.keys()], expected);
  for (const [name, { spec, run }] of tools) {
    assert.deepEqual(spec._meta.securitySchemes, [{ type: "oauth2", scopes: ["eidalo:render"] }]);
    assert.ok(spec.title, name);
    assert.equal(spec.annotations.title, spec.title, name);
    assert.equal(spec.annotations.destructiveHint, ["render_spin", "cancel_spin"].includes(name), name);
    assert.equal(await run({}), name);
  }
});

test("a tool without a handler is not offered", () => {
  assert.deepEqual([...register(first).keys()], first);
});

test("no tool claims to publish a configurator", () => {
  assert.match(tools.get("prepare_configurator").spec.description, /never publishes/);
  assert.deepEqual(expected.filter(name => name.includes("publish")), []);
});

test("a render requires an explicit positive integer cap and a quote", () => {
  const schema = tools.get("render_spin").spec.inputSchema;
  const valid = { quote_id: "quote_demo", max_credits: 4 };
  assert.deepEqual(schema.parse(valid), valid);
  for (const max_credits of [undefined, 0, -1, 2.5, 1000001]) {
    assert.equal(schema.safeParse({ ...valid, max_credits }).success, false);
  }
  assert.equal(schema.safeParse({ max_credits: 1 }).success, false);
  assert.equal(schema.safeParse({ ...valid, extra: true }).success, false);
});
