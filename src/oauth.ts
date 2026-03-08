import crypto from "node:crypto";
import http from "node:http";

import open from "open";

const OAUTH_BASE_URL = "https://secure.splitwise.com";

export type OAuthTokenSet = {
  accessToken: string;
  refreshToken?: string;
  expiresAt?: string;
};

type LoginOptions = {
  clientId: string;
  clientSecret: string;
  redirectUri: string;
};

function base64Url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

function buildCodeChallenge(verifier: string): string {
  return base64Url(crypto.createHash("sha256").update(verifier).digest());
}

function buildTokenSet(response: Record<string, unknown>): OAuthTokenSet {
  const accessToken = typeof response.access_token === "string" ? response.access_token : null;
  if (!accessToken) {
    throw new Error("OAuth token response did not include an access token");
  }

  const refreshToken =
    typeof response.refresh_token === "string" ? response.refresh_token : undefined;
  const expiresIn = typeof response.expires_in === "number" ? response.expires_in : undefined;

  return {
    accessToken,
    ...(refreshToken ? { refreshToken } : {}),
    ...(expiresIn ? { expiresAt: new Date(Date.now() + expiresIn * 1000).toISOString() } : {}),
  };
}

async function exchangeTokenRequest(params: URLSearchParams): Promise<OAuthTokenSet> {
  const response = await fetch(`${OAUTH_BASE_URL}/oauth/token`, {
    method: "POST",
    headers: {
      "content-type": "application/x-www-form-urlencoded",
      accept: "application/json",
    },
    body: params,
  });

  if (!response.ok) {
    const text = await response.text();
    throw new Error(`OAuth token exchange failed (${response.status}): ${text}`);
  }

  return buildTokenSet((await response.json()) as Record<string, unknown>);
}

async function waitForAuthorizationCode(redirectUri: string, expectedState: string): Promise<string> {
  const url = new URL(redirectUri);
  const hostname = url.hostname || "127.0.0.1";
  const port = Number(url.port || "80");
  const pathname = url.pathname || "/";

  return new Promise((resolve, reject) => {
    const server = http.createServer((request, response) => {
      if (!request.url) {
        response.statusCode = 400;
        response.end("Missing callback URL");
        return;
      }

      const requestUrl = new URL(request.url, `${url.protocol}//${url.host}`);
      if (requestUrl.pathname !== pathname) {
        response.statusCode = 404;
        response.end("Not found");
        return;
      }

      const state = requestUrl.searchParams.get("state");
      const code = requestUrl.searchParams.get("code");
      const error = requestUrl.searchParams.get("error");

      if (state !== expectedState) {
        response.statusCode = 400;
        response.end("State mismatch");
        server.close();
        reject(new Error("OAuth state mismatch"));
        return;
      }

      if (error) {
        response.statusCode = 400;
        response.end("Authorization failed. You can close this window.");
        server.close();
        reject(new Error(`OAuth authorization failed: ${error}`));
        return;
      }

      if (!code) {
        response.statusCode = 400;
        response.end("Missing authorization code");
        server.close();
        reject(new Error("OAuth callback did not include an authorization code"));
        return;
      }

      response.statusCode = 200;
      response.setHeader("content-type", "text/plain; charset=utf-8");
      response.end("Splitwise CLI authentication complete. You can close this window.");
      server.close();
      resolve(code);
    });

    server.on("error", reject);
    server.listen(port, hostname);
  });
}

export async function runOAuthLogin(options: LoginOptions): Promise<OAuthTokenSet> {
  const state = base64Url(crypto.randomBytes(24));
  const codeVerifier = base64Url(crypto.randomBytes(32));
  const codeChallenge = buildCodeChallenge(codeVerifier);

  const authorizeUrl = new URL(`${OAUTH_BASE_URL}/oauth/authorize`);
  authorizeUrl.searchParams.set("response_type", "code");
  authorizeUrl.searchParams.set("client_id", options.clientId);
  authorizeUrl.searchParams.set("redirect_uri", options.redirectUri);
  authorizeUrl.searchParams.set("state", state);
  authorizeUrl.searchParams.set("code_challenge", codeChallenge);
  authorizeUrl.searchParams.set("code_challenge_method", "S256");

  const codePromise = waitForAuthorizationCode(options.redirectUri, state);

  try {
    await open(authorizeUrl.toString());
  } catch {
    process.stdout.write(`Open this URL to continue OAuth login:\n${authorizeUrl.toString()}\n`);
  }

  const code = await codePromise;

  return exchangeTokenRequest(
    new URLSearchParams({
      grant_type: "authorization_code",
      code,
      client_id: options.clientId,
      client_secret: options.clientSecret,
      redirect_uri: options.redirectUri,
      code_verifier: codeVerifier,
    }),
  );
}

export async function refreshOAuthToken(options: {
  clientId: string;
  clientSecret: string;
  refreshToken: string;
}): Promise<OAuthTokenSet> {
  return exchangeTokenRequest(
    new URLSearchParams({
      grant_type: "refresh_token",
      refresh_token: options.refreshToken,
      client_id: options.clientId,
      client_secret: options.clientSecret,
    }),
  );
}
