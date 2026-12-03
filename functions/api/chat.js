const ALLOWED_MODELS = new Set([
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite"
]);

const MAX_BODY_BYTES = 256 * 1024;
const MAX_MESSAGES = 30;
const MAX_TEXT_CHARS = 12000;

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequestPost({ request, env }) {
  // This function is intended to be called only by the same Pages site.
  const origin = request.headers.get("Origin");
  const requestUrl = new URL(request.url);
  if (origin) {
    try {
      if (new URL(origin).host !== requestUrl.host) {
        return json({ error: { message: "Cross-origin request blocked." } }, 403);
      }
    } catch {
      return json({ error: { message: "Invalid request origin." } }, 403);
    }
  }

  if (!env.GEMINI_API_KEY) {
    return json({ error: { message: "Server API key is not configured. Add GEMINI_API_KEY in Cloudflare Pages settings." } }, 503);
  }

  const contentType = request.headers.get("Content-Type") || "";
  if (!contentType.toLowerCase().includes("application/json")) {
    return json({ error: { message: "Content-Type must be application/json." } }, 415);
  }

  const declaredLength = Number(request.headers.get("Content-Length") || 0);
  if (declaredLength > MAX_BODY_BYTES) {
    return json({ error: { message: "Request is too large." } }, 413);
  }

  let body;
  try {
    const raw = await request.text();
    if (new TextEncoder().encode(raw).byteLength > MAX_BODY_BYTES) {
      return json({ error: { message: "Request is too large." } }, 413);
    }
    body = JSON.parse(raw);
  } catch {
    return json({ error: { message: "Invalid JSON request." } }, 400);
  }

  const model = body?.model;
  const payload = body?.payload;
  if (!ALLOWED_MODELS.has(model)) {
    return json({ error: { message: "Unsupported model." } }, 400);
  }
  if (!payload || !Array.isArray(payload.contents) || payload.contents.length < 1 || payload.contents.length > MAX_MESSAGES) {
    return json({ error: { message: "Invalid conversation history." } }, 400);
  }

  for (const item of payload.contents) {
    if (!item || !["user", "model"].includes(item.role) || !Array.isArray(item.parts) || item.parts.length < 1) {
      return json({ error: { message: "Invalid message format." } }, 400);
    }
    for (const part of item.parts) {
      if (typeof part?.text !== "string" || part.text.length > MAX_TEXT_CHARS) {
        return json({ error: { message: "Message is invalid or too long." } }, 400);
      }
    }
  }

  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  let upstream;
  try {
    upstream = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-goog-api-key": env.GEMINI_API_KEY
      },
      body: JSON.stringify(payload)
    });
  } catch {
    return json({ error: { message: "Could not reach the AI provider. Please try again." } }, 502);
  }

  const responseText = await upstream.text();
  return new Response(responseText, {
    status: upstream.status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      "X-Content-Type-Options": "nosniff"
    }
  });
}

export async function onRequest(context) {
  if (context.request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: { "Allow": "POST, OPTIONS" } });
  }
  if (context.request.method !== "POST") {
    return json({ error: { message: "Method not allowed." } }, 405);
  }
  return onRequestPost(context);
}
