import assert from "node:assert/strict";
import test from "node:test";
import { registerTools } from "./register-tools.mjs";

const tools = new Map();
const expected = ["get_pricing", "upload_glb", "get_asset_status", "quote_glb_spin", "render_spin", "get_job_status"];
registerTools({
  registerTool(name, spec, run) { tools.set(name, { spec, run }); }
}, {
  presets: ["studio_36_4k_v1"], pilot: true, scope: "eidalo:render",
  resourceUri: "ui://eidalo/spin-v1.html"
}, Object.fromEntries(expected.map(name => [name, async () => name])));

test("all six tools use OAuth and dispatch to the named handler", async () => {
  assert.deepEqual([...tools.keys()], expected);
  for (const [name, { spec, run }] of tools) {
    assert.deepEqual(spec._meta.securitySchemes, [{ type: "oauth2", scopes: ["eidalo:render"] }]);
    assert.ok(spec.title, name);
    assert.equal(spec.annotations.title, spec.title, name);
    assert.equal(spec.annotations.destructiveHint, name === "render_spin");
    assert.equal(await run({}), name);
  }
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
