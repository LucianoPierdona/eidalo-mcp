<img src="https://eidalo.com/images/eidalo-logo-512.png" alt="Eidalo" width="72">

# Eidalo for MCP

Turn a static GLB into a 360° product spin with 36 views. Ask your assistant to check the model, quote a spin and wait for your approval.

**Eidalo is live.** Sign up for free during launch. New accounts receive 100 welcome credits while the daily allocation lasts. Eidalo renders your spin on GPUs and returns a private download link.

[Start free](https://app.eidalo.com/?utm_source=github&utm_campaign=mcp#signup) · [Connection guide](https://eidalo.com/mcp.html?utm_source=github&utm_medium=referral&utm_campaign=mcp) · [Sample GLB](https://app.eidalo.com/bottle.glb)

## Connect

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

1. “Let me choose a model for a 360° product spin.” Select a static GLB 2.0 with embedded textures up to 100 MiB. In text-only clients, use the upload link and return the asset ID.
2. “Check the model and quote a standard 2K WebP spin. Wait for my approval.”
3. Review the quote. If you agree, say “Submit this quote with a limit of **N** credits,” replacing **N** with your approved ceiling.
4. “Check the job and show me the result.” When the job succeeds, open the private download link for the ZIP with your 36 views at each included size. Keep private download links out of public chats.

| Tool | Purpose |
| --- | --- |
| `get_pricing` | Check presets and credit rates. |
| `upload_glb` | Open a file picker or secure upload link. |
| `get_asset_status` | Read inspection status and the model revision. |
| `quote_glb_spin` | Get a no-charge quote valid for 15 minutes. |
| `render_spin` | Submit the approved quote with a required credit cap. |
| `get_job_status` | Read progress and find the completed result. |

The connector cannot purchase credits. Revoke the MCP connection under **API keys** in Eidalo. Submitted jobs continue after revocation.

## Inspect the connector

[register-tools.mjs](register-tools.mjs) contains the server's tool registration source, input validation and permission annotations. The hosted service supplies the authenticated handlers. Rendering, storage and account services remain private. [server.json](server.json) describes the Registry entry and [mcp.json](mcp.json) is the portable Agent Plugins configuration.

With Node.js 22 or later, run `node check.mjs` for an anonymous connection check. A 401 challenge is expected. This check creates no account, uploads or orders. Run `npm install --ignore-scripts` and `npm test` to test the tool contracts offline after installation.

[Privacy](https://eidalo.com/privacy.html) · [Terms](https://eidalo.com/terms.html) · [Support](mailto:hello@eidalo.com)
