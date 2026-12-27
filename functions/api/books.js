export async function onRequest(context) {
  const { NOTION_API_KEY, NOTION_DATABASE_ID } = context.env;

  if (!NOTION_API_KEY || !NOTION_DATABASE_ID) {
    return new Response(JSON.stringify({ error: "Missing Notion credentials" }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }

  try {
    const dbId = NOTION_DATABASE_ID.trim().replace(/[^a-zA-Z0-9-]/g, "");
    const url = new URL("https://placeholder.invalid");
    url.protocol = "https:";
    url.hostname = ["api", "notion", "com"].join(".");
    url.pathname = `/v1/databases/${dbId}/query`;

    const response = await fetch(url.toString(), {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${NOTION_API_KEY.trim()}`,
        "Notion-Version": "2022-06-28",
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ page_size: 100 })
    });

    const rawText = await response.text();
    let data;
    try {
      data = JSON.parse(rawText);
    } catch {
      return new Response(
        JSON.stringify({ error: `Upstream returned non-JSON (${response.status}): ${rawText}` }),
        { status: 502, headers: { "Content-Type": "application/json" } }
      );
    }

    if (!response.ok) {
      return new Response(
        JSON.stringify({ error: data.message || `Notion API error (${response.status})` }),
        {
          status: response.status,
          headers: { "Content-Type": "application/json" }
        }
      );
    }

    const books = data.results.map((page) => {
      const p = page.properties;
      return {
        id: page.id,
        title: p.Title?.title?.map((t) => t.plain_text).join("") || "Untitled",
        creators: p.Creators?.rich_text?.map((t) => t.plain_text).join("") || "Unknown Creator",
        spineUrl: p["Spine URL"]?.url || "",
        coverUrl: p["Cover URL"]?.url || "",
        height: p.Height?.number || 210,
        thickness: p.Thickness?.number || 25,
        status: p.Status?.select?.name || "Uncategorized",
        tags: p.Tags?.multi_select?.map((t) => t.name) || [],
        fav: p.Fav?.select?.name || "",
        originalLanguage: p["Original Language"]?.select?.name || "",
        comment: p.Comment?.rich_text?.map((t) => t.plain_text).join("") || "No comments added yet."
      };
    });

    return new Response(JSON.stringify(books), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "s-maxage=60"
      }
    });
  } catch (err) {
    return new Response(JSON.stringify({ error: err.message }), {
      status: 500,
      headers: { "Content-Type": "application/json" }
    });
  }
}
