const CMS_ORIGIN = "https://didiermavunguofficiel.github.io";
const STATE_COOKIE = "__Host-didier-oauth-state";
const STATE_MAX_AGE_SECONDS = 600;

function securityHeaders(additionalHeaders) {
  const headers = new Headers({
    "Cache-Control": "no-store",
    "Pragma": "no-cache",
    "Referrer-Policy": "no-referrer",
    "X-Content-Type-Options": "nosniff",
    "X-Frame-Options": "DENY",
  });

  if (additionalHeaders) {
    for (const [name, value] of Object.entries(additionalHeaders)) {
      headers.set(name, value);
    }
  }

  return headers;
}

function errorResponse(message, status) {
  return new Response(message, {
    status,
    headers: securityHeaders({ "Content-Type": "text/plain; charset=utf-8" }),
  });
}

function newState() {
  const bytes = new Uint8Array(32);
  crypto.getRandomValues(bytes);
  return btoa(String.fromCharCode(...bytes))
    .replace(/\+/g, "-")
    .replace(/\//g, "_")
    .replace(/=+$/g, "");
}

function requestComesFromCMS(request) {
  const origin = request.headers.get("Origin");
  if (origin !== null) {
    return origin === CMS_ORIGIN;
  }

  const referer = request.headers.get("Referer");
  if (!referer) {
    return false;
  }

  try {
    return new URL(referer).origin === CMS_ORIGIN;
  } catch {
    return false;
  }
}

function readCookie(request, name) {
  const cookieHeader = request.headers.get("Cookie");
  if (!cookieHeader) {
    return null;
  }

  for (const part of cookieHeader.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) {
      continue;
    }
    return part.slice(separator + 1).trim();
  }

  return null;
}

function constantTimeEqual(left, right) {
  if (!left || !right || left.length !== right.length) {
    return false;
  }

  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function clearStateCookie() {
  return STATE_COOKIE + "=; Path=/; Max-Age=0; Secure; HttpOnly; SameSite=Lax";
}

function scriptSafeJSON(value) {
  return JSON.stringify(value)
    .replace(/</g, "\\u003c")
    .replace(/>/g, "\\u003e")
    .replace(/&/g, "\\u0026");
}

function callbackPage(message) {
  const nonce = newState();
  const targetOrigin = scriptSafeJSON(CMS_ORIGIN);
  const encodedMessage = scriptSafeJSON(message);
  const html = [
    "<!doctype html>",
    '<html lang="en">',
    "<head><meta charset=\"utf-8\"><title>GitHub authorization</title></head>",
    "<body>",
    "<p>Authorization complete. You can close this window.</p>",
    "<script nonce=\"" + nonce + "\">",
    "(() => {",
    "  const message = " + encodedMessage + ";",
    "  const targetOrigin = " + targetOrigin + ";",
    "  if (window.opener && !window.opener.closed) {",
    "    window.opener.postMessage(message, targetOrigin);",
    "  }",
    "  window.close();",
    "})();",
    "</script>",
    "</body>",
    "</html>",
  ].join("\n");

  return new Response(html, {
    headers: securityHeaders({
      "Content-Security-Policy": "default-src 'none'; script-src 'nonce-" + nonce + "'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
      "Content-Type": "text/html; charset=utf-8",
      "Set-Cookie": clearStateCookie(),
    }),
  });
}

function callbackMessage(type, value) {
  if (type === "success") {
    return "authorization:github:success:" + JSON.stringify({
      token: value,
      provider: "github",
    });
  }
  return "authorization:github:error:" + value;
}

async function handleAuth(request, env, url) {
  if (request.method !== "GET") {
    return errorResponse("Method not allowed.", 405);
  }
  if (!requestComesFromCMS(request)) {
    return errorResponse("Authentication requests must come from the CMS site.", 403);
  }
  if (url.searchParams.has("provider") && url.searchParams.get("provider") !== "github") {
    return errorResponse("Unsupported authentication provider.", 400);
  }
  if (!env.GITHUB_OAUTH_ID || !env.GITHUB_OAUTH_SECRET) {
    return errorResponse("The OAuth worker is not configured.", 503);
  }

  const state = newState();
  const authorizationURL = new URL("https://github.com/login/oauth/authorize");
  authorizationURL.searchParams.set("client_id", env.GITHUB_OAUTH_ID);
  authorizationURL.searchParams.set("redirect_uri", url.origin + "/callback");
  authorizationURL.searchParams.set("scope", "public_repo,user");
  authorizationURL.searchParams.set("state", state);

  const headers = securityHeaders({
    Location: authorizationURL.toString(),
    "Set-Cookie": STATE_COOKIE + "=" + state + "; Path=/; Max-Age=" + STATE_MAX_AGE_SECONDS + "; Secure; HttpOnly; SameSite=Lax",
  });
  return new Response(null, { status: 302, headers });
}

async function handleCallback(request, env, url) {
  if (request.method !== "GET") {
    return errorResponse("Method not allowed.", 405);
  }

  const returnedState = url.searchParams.get("state");
  const savedState = readCookie(request, STATE_COOKIE);
  if (!constantTimeEqual(returnedState, savedState)) {
    return callbackPage(callbackMessage("error", "OAuth state validation failed."));
  }

  const githubError = url.searchParams.get("error");
  if (githubError) {
    return callbackPage(callbackMessage("error", "GitHub authorization was cancelled or failed."));
  }

  const code = url.searchParams.get("code");
  if (!code) {
    return callbackPage(callbackMessage("error", "GitHub did not return an authorization code."));
  }
  if (!env.GITHUB_OAUTH_ID || !env.GITHUB_OAUTH_SECRET) {
    return callbackPage(callbackMessage("error", "The OAuth worker is not configured."));
  }

  let tokenResponse;
  try {
    tokenResponse = await fetch("https://github.com/login/oauth/access_token", {
      method: "POST",
      headers: {
        Accept: "application/json",
        "Content-Type": "application/x-www-form-urlencoded",
      },
      body: new URLSearchParams({
        client_id: env.GITHUB_OAUTH_ID,
        client_secret: env.GITHUB_OAUTH_SECRET,
        code,
        redirect_uri: url.origin + "/callback",
        state: returnedState,
      }),
    });
  } catch {
    return callbackPage(callbackMessage("error", "Could not contact GitHub to complete authorization."));
  }

  if (!tokenResponse.ok) {
    return callbackPage(callbackMessage("error", "GitHub rejected the authorization request."));
  }

  let tokenData;
  try {
    tokenData = await tokenResponse.json();
  } catch {
    return callbackPage(callbackMessage("error", "GitHub returned an invalid authorization response."));
  }

  if (!tokenData || typeof tokenData.access_token !== "string" || !tokenData.access_token) {
    return callbackPage(callbackMessage("error", "GitHub did not provide an access token."));
  }

  return callbackPage(callbackMessage("success", tokenData.access_token));
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/" && request.method === "GET") {
      return new Response("Didier Mavungu CMS OAuth proxy is running.", {
        headers: securityHeaders({ "Content-Type": "text/plain; charset=utf-8" }),
      });
    }
    if (url.pathname === "/auth") {
      return handleAuth(request, env, url);
    }
    if (url.pathname === "/callback") {
      return handleCallback(request, env, url);
    }

    return errorResponse("Not found.", 404);
  },
};
