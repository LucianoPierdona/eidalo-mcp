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
          // Some directory scanners still read the original MCP annotation.
          title,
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
    "Returns standard and rush credit estimates for 36 product views at each resolution. No credits are reserved.",
    {},
    true,
    false,
    handlers.get_pricing,
  );
  tool(
    "upload_glb",
    "Choose a model",
    "Opens a file picker and provides a private upload link for one static GLB model. Selecting a file queues inspection and returns an asset ID without using credits.",
    {},
    false,
    true,
    handlers.upload_glb,
  );
  tool(
    "get_asset_status",
    "Check model inspection",
    "Checks inspection progress for an uploaded GLB and returns its revision when the model is ready for a quote.",
    { asset_id: id },
    true,
    false,
    handlers.get_asset_status,
  );
  tool(
    "quote_glb_spin",
    "Quote a 360° spin",
    "Creates a 15-minute quote for 36 views of an inspected model at the selected resolution, priority and image format. No credits are reserved.",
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
    "Submits one render for a user-approved quote and reserves credits up to the approved limit. Expired or over-limit quotes cannot start a new job. Retries with the same quote and limit reuse the job.",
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
      ? "Reports the status of a simulated job and provides a link to render in the browser."
      : "Reports render progress by job ID. A completed job includes a 360° preview and a private ZIP link for the connected workspace.",
    { job_id: id },
    true,
    true,
    handlers.get_job_status,
  );
}
