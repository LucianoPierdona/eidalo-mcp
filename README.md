<img src="https://eidalo.com/images/eidalo-logo-512.png" alt="Eidalo" width="72">

# Eidalo for MCP

Turn a static GLB into a 360° product spin with 36 views, in one look or in many finishes. Ask your assistant to check the model, quote a spin and wait for your approval. Then prepare a product configurator as a private draft, which you publish yourself at Eidalo.

**Eidalo is live.** Sign up for free during launch. New accounts receive 100 welcome credits while the daily allocation lasts. Eidalo renders your spin on GPUs and returns a private download link.

[Start free](https://app.eidalo.com/?utm_source=github&utm_campaign=mcp#signup) · [Connection guide](https://eidalo.com/mcp.html?utm_source=github&utm_medium=referral&utm_campaign=mcp) · [Sample GLB](https://app.eidalo.com/bottle.glb)

## Connect

In ChatGPT, open [Eidalo in the plugin directory](https://chatgpt.com/plugins/plugin_asdk_app_6b257e3086008191bdc4e61a8874cb86). Choose **Connect** on the plugin by Pierdona Transports LLC, sign in to Eidalo and review the permissions.

In Claude, open [Eidalo in the Claude directory](https://claude.ai/directory/connectors/eidalo). Choose **Connect** on the Community listing by Pierdona Transports LLC, sign in to Eidalo and review the permissions.

In a client that supports custom remote MCP servers, enter `https://app.eidalo.com/mcp` as the Streamable HTTP endpoint. Select OAuth with automatic client registration. Check the account and permissions on **app.eidalo.com** before approving. Keep passwords, access tokens and API keys out of chat.

### Claude Code

```sh
claude mcp add --transport http --scope user --callback-port 8787 eidalo https://app.eidalo.com/mcp
```

Run `/mcp`, select Eidalo and authenticate.

### Codex

In `~/.codex/config.toml`, place the callback setting above the first table. It applies to all servers. Check for conflicts before changing an existing setting.

```toml
mcp_oauth_callback_port = 8787

[mcp_servers.eidalo]
url = "https://app.eidalo.com/mcp"
```

Run `codex mcp login eidalo`. For Cursor and other setup details see the [setup instructions](https://eidalo.com/setup.md). Desktop clients using loopback must support port 8787. Hosted clients need an approved callback. Custom connector support depends on your client and workspace.

## Try a spin

1. “Let me choose a model for a 360° product spin.” Select up to ten static GLB 2.0 files with embedded textures, up to 100 MiB each. In text-only clients, or for OBJ and FBX files, use the upload link and return the asset ID.
2. “Check the model and quote a standard 2K WebP spin. Wait for my approval.”
3. Review the quote. If you agree, say “Submit this quote with a limit of **N** credits,” replacing **N** with your approved ceiling.
4. “Check the job and show me the result.” When the job succeeds, open the private download link for the ZIP with your 36 views at each included size. Keep private download links out of public chats.

| Tool | Purpose |
| --- | --- |
| `get_pricing` | Check presets and credit rates. |
| `upload_glb` | Open a file picker or secure upload link for up to ten models. |
| `get_asset_status` | Read inspection status, the model revision and the names of its parts. |
| `quote_glb_spin` | Get a no-charge quote valid for 15 minutes. |
| `render_spin` | Submit the approved quote with a required credit cap. |
| `get_job_status` | Read progress and find the completed result. |
| `cancel_spin` | Cancel a render that is still in the queue and get its credits back. |
| `upload_finish_photos` | Send photos of real fabrics, woods and other materials. |
| `quote_finishes_spin` | Quote one product in several finishes, from a single GLB. |
| `list_recent_jobs` | Find earlier renders. |
| `get_credit_balance` | Read available and reserved credits. |
| `list_configurators` | List your product configurators. |
| `get_configurator` | Read the settings, prices and rules of one configurator. |
| `get_configurator_starter` | Get the settings to fill in for a new configurator. |
| `prepare_configurator` | Check the settings and save a private draft for 24 hours. |
| `list_quote_requests` | See which products and finishes shoppers request a quote for. |

A connection made before December 30, 2026 has only the first six tools. Disconnect Eidalo and connect it again to use the others.

No tool publishes a configurator: you check the draft and publish it at Eidalo. Shoppers' names, emails, messages and photos are never sent to the assistant. The connector cannot purchase credits. Revoke the MCP connection under **API keys** in Eidalo. Submitted jobs continue after revocation.

## Inspect the connector

[register-tools.mjs](register-tools.mjs) contains the server's tool registration source, input validation and permission annotations. The hosted service supplies the authenticated handlers. Rendering, storage and account services remain private. [server.json](server.json) describes the Registry entry and [mcp.json](mcp.json) is the portable Agent Plugins configuration.

With Node.js 22 or later, run `node check.mjs` for an anonymous connection check. A 401 challenge is expected. This check creates no account, uploads or orders. Run `npm install --ignore-scripts` and `npm test` to test the tool contracts offline after installation.

[Privacy](https://eidalo.com/privacy.html) · [Terms](https://eidalo.com/terms.html) · [Support](mailto:hello@eidalo.com)
