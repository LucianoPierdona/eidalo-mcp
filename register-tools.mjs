import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/);

// The host supplies the available presets and the six authenticated handlers.
export function registerTools(mcp, { presets, pilot, resourceUri, scope }, handlers) {
  function tool(name, title, description, shape, readOnlyHint, ui, fn) {
    const securitySchemes = [{ type: "oauth2", scopes: [scope] }];
    mcp.registerTool(
      name,
      {
        title,
        description,
        inputSchema: z.strictObject(shape),
        annotations: {
          readOnlyHint,
          // Spending credits cannot be undone, so clients should confirm it. Uploads and quotes only add records.
          destructiveHint: name === "render_spin",
          openWorldHint: false,
          idempotentHint: readOnlyHint || name === "render_spin",
        },
        _meta: {
          securitySchemes,
          ...(ui
            ? { ui: { resourceUri }, "openai/outputTemplate": resourceUri }
            : {}),
        },
      },
      async (args) => {
        try {
          return await fn(args);
        } catch (e) {
          const code =
            e.status && e.status < 500 ? e.code : "service_unavailable";
          return {
            isError: true,
            content: [
              {
                type: "text",
                text:
                  code === "cap_exceeded"
                    ? "The quote exceeds the approved credits. No job was submitted."
                    : "Eidalo: " + code,
              },
            ],
          };
        }
      },
    );
  }
  tool(
    "get_pricing",
    "Check spin credits",
    "Read the credit usage for 36 views at each resolution.",
    {},
    true,
    false,
    handlers.get_pricing,
  );
  tool(
    "upload_glb",
    "Choose a model",
    "Open a file picker for one GLB model. The user chooses the file. If unavailable, show the secure upload link and request the resulting asset ID.",
    {},
    false,
    true,
    handlers.upload_glb,
  );
  tool(
    "get_asset_status",
    "Check model inspection",
    "Return the inspection state and the revision needed for a quote.",
    { asset_id: id },
    true,
    false,
    handlers.get_asset_status,
  );
  tool(
    "quote_glb_spin",
    "Quote a 360° spin",
    "Create a 15-minute quote for an inspected model. This uses no credits.",
    {
      asset_revision: id,
      preset: z.enum(presets).default("studio_36_4k_v1"),
      priority: z.enum(["standard", "rush"]).default("standard"),
      codec: z.enum(["webp", "avif"]).default("webp"),
    },
    false,
    true,
    handlers.quote_glb_spin,
  );
  tool(
    "render_spin",
    "Render a quoted spin",
    "Reserve credits and submit one previously quoted spin only after the user approves its cost. Retries with the same quote and cap reuse the job.",
    {
      quote_id: id,
      max_credits: z.number().int().min(1).max(1000000),
    },
    false,
    false,
    handlers.render_spin,
  );
  tool(
    "get_job_status",
    "View render progress",
    pilot
      ? "Check a simulated job and open Eidalo to render in the browser."
      : "Check a job or view its finished 360° spin and private download link.",
    { job_id: id },
    true,
    true,
    handlers.get_job_status,
  );
}
