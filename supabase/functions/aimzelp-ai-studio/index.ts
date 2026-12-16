
const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
};

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", {
      status: 200,
      headers: corsHeaders,
    });
  }

  const jsonHeaders = {
    ...corsHeaders,
    "Content-Type": "application/json",
  };

  try {
    if (req.method !== "POST") {
      return new Response(
        JSON.stringify({ error: "Method not allowed" }),
        { status: 405, headers: jsonHeaders }
      );
    }

    const apiKey = Deno.env.get("GEMINI_API_KEY");

    if (!apiKey) {
      throw new Error("GEMINI_API_KEY secret is missing in Supabase.");
    }

    const body = await req.json();
    const task = body.task;

    let prompt = "";

    if (task === "lyrics") {
      prompt = body.description;
    } else if (task === "style") {
      prompt = body.preferences;
    } else {
      return new Response(
        JSON.stringify({ error: "Invalid task." }),
        { status: 400, headers: jsonHeaders }
      );
    }

    if (!prompt || typeof prompt !== "string") {
      return new Response(
        JSON.stringify({ error: "Missing prompt." }),
        { status: 400, headers: jsonHeaders }
      );
    }

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          contents: [
            {
              parts: [{ text: prompt }],
            },
          ],
        }),
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("Gemini API error:", result);
      throw new Error(
        result.error?.message || "Gemini API request failed."
      );
    }

    const generatedText =
      result.candidates?.[0]?.content?.parts
        ?.map((part: { text?: string }) => part.text || "")
        .join("\n");

    if (!generatedText) {
      throw new Error("Gemini returned an empty response.");
    }

    return new Response(
      JSON.stringify({
        success: true,
        task,
        result: generatedText,
      }),
      { status: 200, headers: jsonHeaders }
    );

  } catch (error) {
    console.error("AIMZELP function error:", error);

    return new Response(
      JSON.stringify({
        error: error instanceof Error
          ? error.message
          : "An unexpected error occurred.",
      }),
      { status: 500, headers: jsonHeaders }
    );
  }
});

