import { z } from "zod";

const id = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9_-]{0,127}$/);
const look = z
  .enum(["daylight_v1", "softbox_v1"])
  .default("daylight_v1")
  .describe(
    "The light of every image. daylight_v1: low sun from one side on a light gray background. softbox_v1: even studio light on a white background.",
  );

const label = (what) => z.string().trim().min(1).max(60).describe(what);
// What changes in an order with finishes. mcp/public/finishes.mjs turns it into palettes.
const groups = z
  .array(
    z.strictObject({
      name: label("What shoppers call this part of the product, such as Upholstery or Legs."),
      model_parts: z
        .array(z.string().min(1).max(256))
        .min(1)
        .max(500)
        .describe("Exact names from model_parts in get_asset_status. A model part belongs to one group only."),
      finishes: z
        .array(
          z.strictObject({
            name: label("Such as Sage linen."),
            material: z.enum(["fabric", "boucle", "leather", "wood", "metal", "lacquer", "stone", "other"]).describe("other is paint or plastic. boucle is a fabric with raised loops."),
            color_hex: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional().describe("Such as #C8BEAA. Give a color or a photo, not both."),
            photo_asset_id: id.optional().describe("A photo sent with upload_finish_photos."),
            photo_width_cm: z.number().positive().max(1000).optional().describe("Required with a photo: how many centimeters of the real material it shows from side to side. Ask the user, never guess."),
            shine: z.enum(["matte", "satin", "polished"]).default("satin").describe("For leather, wood, metal, lacquer, stone and other. Fabrics ignore it."),
            keep_model_colors: z.boolean().default(false).describe("Keep the model's own color image under this finish."),
            keep_model_relief: z.boolean().optional().describe("Keep the model's own relief, such as seams. Kept unless the finish is metal or lacquer."),
          }),
        )
        .min(1)
        .max(128)
        .describe("The choices for this group. The first is the one the product opens with."),
    }),
  )
  .min(1)
  .max(8)
  .describe("What changes, in up to 8 groups. A single group needs at least two finishes. Parts left out keep the model's own look.");

const settings = z
  .record(z.string(), z.unknown())
  .describe(
    "All the settings, as get_configurator_starter or get_configurator gives them, with the user's own names, prices, sizes and store addresses. Prices are text with cents, such as \"1895.00\". What a finish costs is added to the product's price.",
  );
const configurator = z.string().regex(/^[a-z0-9]{16}$/);

/** What changes an order. Asked twice, each does the same. */
const ORDERS = ["render_spin", "cancel_spin"];

/** What went wrong, in words the assistant can act on. Errors of the service itself say nothing more. */
export function explain(e) {
  if (!(e?.status < 500)) return "Eidalo: service_unavailable";
  if (e.code === "cap_exceeded" && e.field === "max_price_usd_cents")
    return "The quote exceeds the approved credits. No job was submitted.";
  const field = e.field && !["request", "id", "Authorization"].includes(e.field) ? ` (${e.field})` : "";
  const wait = e.retryAfter ? ` Make the same call again in ${e.retryAfter} seconds.` : "";
  return `Eidalo: ${e.code ? e.code + field + ". " : ""}${e.message}${wait}`;
}

// The host supplies the available presets and the authenticated handlers. A tool without a handler is not offered.
export function registerTools(mcp, { presets, pilot, resourceUri, scope }, handlers) {
  function tool(name, title, description, shape, readOnlyHint, ui, fn) {
    if (!fn) return;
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
          // Neither spending credits nor stopping an order can be undone, so clients should confirm them. Uploads and quotes only add records.
          destructiveHint: ORDERS.includes(name),
          openWorldHint: false,
          idempotentHint: readOnlyHint || ORDERS.includes(name),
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
          return {
            isError: true,
            content: [{ type: "text", text: explain(e) }],
            // ChatGPT opens its sign-in screen when a connection lacks a permission.
            ...(e.challenge ? { _meta: { "mcp/www_authenticate": [e.challenge] } } : {}),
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
    "Choose models",
    `Opens a file picker and provides a private upload link for up to 10 static GLB models. ${pilot ? "" : "The page behind the link also takes OBJ and FBX files, asks the user to check their size and converts them in the browser. "}Selecting files queues their inspection and returns an asset ID for each without using credits.`,
    {},
    false,
    true,
    handlers.upload_glb,
  );
  tool(
    "get_asset_status",
    "Check model inspection",
    "Checks inspection progress for an uploaded GLB and returns its revision and the names of its parts when the model is ready for a quote. Also says whether a photo of a finish was accepted.",
    { asset_id: id },
    true,
    false,
    handlers.get_asset_status,
  );
  tool(
    "quote_glb_spin",
    "Quote a 360° spin",
    "Creates a 15-minute quote for 36 views of an inspected model at the selected resolution, priority, image format and light. No credits are reserved.",
    {
      asset_revision: id,
      preset: z.enum(presets).default("studio_36_4k_v1"),
      priority: z.enum(["standard", "rush"]).default("standard"),
      codec: z.enum(["webp", "avif"]).default("webp"),
      look,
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
      : "Reports render progress by job ID. A completed job includes a 360° preview, with its finishes to choose from, and a private ZIP link for the connected workspace.",
    { job_id: id },
    true,
    true,
    handlers.get_job_status,
  );
  tool(
    "cancel_spin",
    "Cancel a queued render",
    "Cancels one render that has not started and returns its reserved credits to the balance. A render that already started goes on to the end. Call it only when the user asks to cancel that render. It cannot be undone: rendering it later takes a new quote.",
    { job_id: id },
    false,
    false,
    handlers.cancel_spin,
  );
  tool(
    "upload_finish_photos",
    "Choose fabric photos",
    "Opens a file picker and provides a private upload link for up to 12 photos of real fabrics, woods or other finishes. Selecting them stores the photos in the connected account, queues their inspection and returns an asset ID for each. Uses no credits. Call it again for more photos.",
    {},
    false,
    true,
    handlers.upload_finish_photos,
  );
  tool(
    "quote_finishes_spin",
    "Quote a product with finishes",
    "Creates a 15-minute quote for one product in several fabrics, colors or finishes from a single GLB, with 36 views of every combination. It is priced by finish: for a few combinations, separate spins can cost less, and the result says when they do. Saves the finishes in the account and reserves no credits. Submit the quote with render_spin after the user approves it.",
    {
      asset_revision: id,
      groups,
      preset: z.enum(presets).default("studio_36_2k_v1"),
      priority: z.enum(["standard", "rush"]).default("standard"),
      codec: z.enum(["webp", "avif"]).default("webp"),
      look,
    },
    false,
    true,
    handlers.quote_finishes_spin,
  );
  tool(
    "list_recent_jobs",
    "List recent renders",
    "Lists the account's latest renders, newest first: job ID, model name, status, date, credits, and until when the files can be downloaded. Use a job ID with get_job_status to see the images.",
    {
      limit: z.number().int().min(1).max(25).default(10),
      cursor: id.optional().describe("next_cursor of the previous page."),
    },
    true,
    false,
    handlers.list_recent_jobs,
  );
  tool(
    "get_credit_balance",
    "Check credit balance",
    "Returns the credits available and reserved in the connected account, and its latest movements. Changes nothing.",
    {},
    true,
    false,
    handlers.get_credit_balance,
  );
  tool(
    "list_configurators",
    "List product configurators",
    "Lists the account's product configurators, which shoppers use on a store's page to choose finishes and see the price: ID, name, public address, render job, last change and how many quote requests each has.",
    {},
    true,
    false,
    handlers.list_configurators,
  );
  tool(
    "get_configurator",
    "Read a configurator",
    "Returns one configurator as it is on sale: its settings, a summary of its prices and rules, its public address and the code for a store's page. Changes nothing.",
    { configurator_id: configurator },
    true,
    false,
    handlers.get_configurator,
  );
  tool(
    "list_quote_requests",
    "List shoppers' quote requests",
    "Lists what shoppers asked a price for in the account's configurators, newest first: product, choices, quantity, estimated total and date. Also counts the 20 products and the 20 choices that come up most in the latest 500 requests. Never returns who asked or anything that they wrote. Changes nothing.",
    {
      configurator_id: configurator.optional().describe("Only the requests of this configurator."),
      limit: z.number().int().min(1).max(50).default(10),
    },
    true,
    false,
    handlers.list_quote_requests,
  );
  tool(
    "get_configurator_starter",
    "Start a configurator",
    "Returns settings to fill in for a finished order with finishes, what to ask the user, and optional parts such as a Shopify or WooCommerce cart, the customer's own material and the 3D view. Saves nothing.",
    {
      job_id: id.describe("A finished job with has_finishes, whose files are still kept."),
      currencies: z.array(z.enum(["USD", "CAD"])).min(1).max(2).default(["USD"]).describe("The currencies that the user has prices in."),
    },
    true,
    false,
    handlers.get_configurator_starter,
  );
  tool(
    "prepare_configurator",
    "Prepare a configurator",
    "Checks a configurator's settings and returns what to fix or, when all is right, saves them as a private draft and returns a link. It never publishes: the user opens the link, signed in to Eidalo, reads what shoppers will get and publishes it there. A draft lasts 24 hours, and the account keeps its latest 20.",
    {
      configurator_id: configurator.optional().describe("The configurator to change. Leave it out for a new one."),
      job_id: id.optional().describe("The finished order with the pictures. Required for a new configurator. For a change, only to replace the pictures."),
      settings,
    },
    false,
    true,
    handlers.prepare_configurator,
  );
}
