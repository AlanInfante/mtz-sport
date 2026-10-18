// Live verification of error tracking: throws a deliberate exception, captures it with the SAME
// options the app uses, flushes, then reads the event back from Sentry's API by event id and checks
// that its release is this build's git SHA. Run with `pnpm check:sentry` once Sentry is configured
// (SENTRY_DSN for sending; SENTRY_AUTH_TOKEN + SENTRY_ORG + SENTRY_PROJECT for reading it back).
import { execSync } from "node:child_process";
import * as Sentry from "@sentry/nextjs";

try {
  process.loadEnvFile();
} catch {
  // CI provides real environment variables directly
}

function required(name: string): string {
  const value = process.env[name];
  if (!value) {
    console.error(`${name} is not set — see the "Antes de lanzar" checklist in CLAUDE.md`);
    process.exit(1);
  }
  return value;
}

function currentSha(): string {
  return (
    process.env.SENTRY_RELEASE ||
    process.env.VERCEL_GIT_COMMIT_SHA ||
    process.env.GITHUB_SHA ||
    execSync("git rev-parse HEAD", { stdio: ["ignore", "pipe", "ignore"] })
      .toString()
      .trim()
  );
}

async function main() {
  const dsn = required("SENTRY_DSN");
  const token = required("SENTRY_AUTH_TOKEN");
  const org = required("SENTRY_ORG");
  const project = required("SENTRY_PROJECT");
  const release = currentSha();

  Sentry.init({ dsn, release, tracesSampleRate: 0 });
  const eventId = Sentry.captureException(new Error(`MTZ Sport deliberate check ${release}`));
  await Sentry.flush(10_000);
  console.log(`Sent event ${eventId} with release ${release}; reading it back…`);

  const url = `https://sentry.io/api/0/projects/${org}/${project}/events/${eventId}/`;
  for (let attempt = 1; attempt <= 12; attempt++) {
    const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (response.ok) {
      const event = (await response.json()) as {
        release?: { version?: string } | string | null;
        tags?: { key: string; value: string }[];
      };
      const seen =
        (typeof event.release === "string" ? event.release : event.release?.version) ??
        event.tags?.find((tag) => tag.key === "release")?.value;
      if (seen === release) {
        console.log(`OK: Sentry stored the event with release ${seen}`);
        return;
      }
      console.error(`Release mismatch: expected ${release}, Sentry has ${seen}`);
      process.exit(1);
    }
    // Ingestion takes a few seconds; 404 just means "not indexed yet".
    await new Promise((resolve) => setTimeout(resolve, 5000));
  }
  console.error(`Event ${eventId} did not show up in the Sentry API in time`);
  process.exit(1);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
