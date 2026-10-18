// A minimal stand-in for Supabase Auth (GoTrue) used ONLY by tests: it implements the handful of
// endpoints @supabase/supabase-js calls for password login, user lookup, refresh and logout, so the
// real client and the real @supabase/ssr cookie handling run unmodified. No real project needed.
import { createServer, type IncomingMessage, type Server, type ServerResponse } from "node:http";

export type FakeUser = { id: string; email: string; password: string };

function b64url(value: unknown): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function jwtFor(user: FakeUser, expiresAt: number): string {
  const header = b64url({ alg: "HS256", typ: "JWT" });
  const payload = b64url({
    sub: user.id,
    email: user.email,
    role: "authenticated",
    aud: "authenticated",
    exp: expiresAt,
  });
  return `${header}.${payload}.fake-signature`;
}

function userJson(user: FakeUser) {
  return {
    id: user.id,
    aud: "authenticated",
    role: "authenticated",
    email: user.email,
    app_metadata: {},
    user_metadata: {},
    created_at: "2026-01-01T00:00:00Z",
  };
}

async function readJson(req: IncomingMessage): Promise<Record<string, unknown>> {
  const chunks: Buffer[] = [];
  for await (const chunk of req) chunks.push(chunk as Buffer);
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
}

function send(res: ServerResponse, status: number, body?: unknown) {
  res.writeHead(status, { "content-type": "application/json" });
  res.end(body === undefined ? undefined : JSON.stringify(body));
}

export function startFakeSupabaseAuth(options: {
  port: number;
  users: FakeUser[];
}): Promise<Server> {
  const { users } = options;

  const session = (user: FakeUser) => {
    const expiresAt = Math.floor(Date.now() / 1000) + 3600;
    return {
      access_token: jwtFor(user, expiresAt),
      token_type: "bearer",
      expires_in: 3600,
      expires_at: expiresAt,
      refresh_token: `refresh-${user.id}`,
      user: userJson(user),
    };
  };

  const server = createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", `http://localhost:${options.port}`);
    try {
      if (req.method === "POST" && url.pathname === "/auth/v1/token") {
        const grant = url.searchParams.get("grant_type");
        const body = await readJson(req);
        if (grant === "password") {
          const user = users.find((u) => u.email === body.email && u.password === body.password);
          if (!user) {
            return send(res, 400, {
              code: 400,
              error_code: "invalid_credentials",
              msg: "Invalid login credentials",
            });
          }
          return send(res, 200, session(user));
        }
        if (grant === "refresh_token") {
          const user = users.find((u) => `refresh-${u.id}` === body.refresh_token);
          if (!user) return send(res, 400, { code: 400, msg: "Invalid Refresh Token" });
          return send(res, 200, session(user));
        }
      }
      if (req.method === "GET" && url.pathname === "/auth/v1/user") {
        const token = (req.headers.authorization ?? "").replace(/^Bearer /, "");
        const payload = token.split(".")[1];
        if (payload) {
          const claims = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
            sub?: string;
            exp?: number;
          };
          const user = users.find((u) => u.id === claims.sub);
          if (user && claims.exp && claims.exp > Math.floor(Date.now() / 1000)) {
            return send(res, 200, userJson(user));
          }
        }
        return send(res, 401, { code: 401, msg: "invalid JWT" });
      }
      if (req.method === "POST" && url.pathname === "/auth/v1/logout") {
        return send(res, 204);
      }
      return send(res, 404, { code: 404, msg: "not found" });
    } catch (error) {
      return send(res, 500, { code: 500, msg: String(error) });
    }
  });

  return new Promise((resolve) => server.listen(options.port, "127.0.0.1", () => resolve(server)));
}
