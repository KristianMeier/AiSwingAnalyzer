/**
 * Creates (or resets) the demo account for Apple's App Review:
 *   npx tsx --env-file=.env.vercel scripts/create-demo-account.ts   (production, Supabase)
 *   npm run demo:account                                             (local Docker database)
 *
 * The account gets a new random password and DEMO_CREDITS credits every time it runs.
 * Email and password are written to .env.demo (gitignored) and are never printed, so they do not end up in
 * logs; copy them from that file into App Store Connect -> App Review Information -> Sign-in required.
 */
import { randomBytes } from "node:crypto";
import { writeFileSync } from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import { eq } from "drizzle-orm";
import { drizzle } from "drizzle-orm/postgres-js";
import postgres from "postgres";
import * as schema from "../lib/db/schema";
import { users } from "../lib/db/schema";

const DEMO_EMAIL = "app-review@swinganalyzer.ai";
const DEMO_CREDITS = 25;

async function main() {
  const url = process.env.DATABASE_URL ?? "postgres://swing:swing@localhost:5432/swing";
  const u = new URL(url);
  const pooler = u.port === "6543" || u.searchParams.get("pgbouncer") === "true";
  // Same settings as lib/db for Supabase's transaction pooler.
  const sql = postgres(url, { max: 1, prepare: !pooler, ...(pooler ? { max_pipeline: 1 } : {}), onnotice: () => {} });
  const db = drizzle(sql, { schema });
  try {
    // Letters and digits only, so it is easy to type on a phone.
    const password = randomBytes(12).toString("base64").replace(/[^a-zA-Z0-9]/g, "").slice(0, 14);
    const passwordHash = await bcrypt.hash(password, 12);
    const [existing] = await db.select({ id: users.id }).from(users).where(eq(users.email, DEMO_EMAIL));
    if (existing) {
      await db.update(users).set({ passwordHash, credits: DEMO_CREDITS }).where(eq(users.id, existing.id));
    } else {
      await db.insert(users).values({ email: DEMO_EMAIL, passwordHash, credits: DEMO_CREDITS });
    }
    const out = path.join(import.meta.dirname, "..", ".env.demo");
    writeFileSync(
      out,
      `# App Review demo account on ${u.hostname} (${new Date().toISOString()}). Do not commit.\nDEMO_EMAIL=${DEMO_EMAIL}\nDEMO_PASSWORD=${password}\n`,
    );
    console.log(`${existing ? "Reset" : "Created"} the demo account on ${u.hostname} with ${DEMO_CREDITS} credits. Login saved in .env.demo.`);
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((err) => {
  console.error(err instanceof Error ? err.message : err);
  process.exit(1);
});
