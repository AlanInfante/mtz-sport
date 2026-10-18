import { checkDatabase } from "@/server/health";
import { withRequestLogging } from "@/server/observability/logger";

export async function GET(request: Request) {
  return withRequestLogging(
    "health.check",
    async () => {
      const ok = await checkDatabase();
      return Response.json(
        { ok },
        { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } },
      );
    },
    { requestId: request.headers.get("x-request-id") },
  );
}
