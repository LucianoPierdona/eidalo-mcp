import assert from "node:assert/strict";
import registry from "./server.json" with { type: "json" };
import config from "./mcp.json" with { type: "json" };

const origin = "https://app.eidalo.com";
const url = origin + "/mcp";
const resource = origin + "/.well-known/oauth-protected-resource/mcp";
assert.equal(registry.remotes[0].url, url);
assert.equal(config.mcpServers.eidalo.url, url);

async function request(address, method = "GET", expected = 200) {
  const response = await fetch(address, {
    method, redirect: "error", signal: AbortSignal.timeout(25000)
  });
  assert.equal(response.status, expected, address + " returned " + response.status);
  return response;
}

const challenge = await request(url, "POST", 401);
assert.ok(challenge.headers.get("www-authenticate")?.includes(resource));
const metadata = await (await request(resource)).json();
assert.equal(metadata.resource, url);
assert.deepEqual(metadata.authorization_servers, [origin]);
const auth = await (await request(origin + "/.well-known/oauth-authorization-server")).json();
assert.equal(auth.issuer, origin);
assert.ok(auth.scopes_supported.includes("eidalo:render"));
assert.ok(auth.code_challenge_methods_supported.includes("S256"));
for (const key of ["registration_endpoint", "authorization_endpoint", "token_endpoint"]) {
  assert.equal(new URL(auth[key]).origin, origin);
}
console.log("Eidalo returned the expected OAuth challenge and discovery metadata.");
