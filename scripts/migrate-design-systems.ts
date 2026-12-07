/**
 * Applies the Holm and Splicedock migration plans through the service write paths.
 *
 *   bun scripts/migrate-design-systems.ts            dry run on an in-memory copy, prints the report
 *   bun scripts/migrate-design-systems.ts --apply    writes to the database named by DATABASE_URL
 *
 * Safe to repeat: tokens and records that already match are left alone, and a component that
 * already has a proposal is skipped. Nothing is approved; every component stays an open proposal.
 */
import { runMigration } from "@/migration";
import { createPersistentService } from "@/services/persistence/persistent-service";
import { openPostgresRepo } from "@/services/persistence/postgres-repo";
import { createMemoryRepo } from "@/services/persistence/state-repo";

const out = (text: string): void => {
  process.stdout.write(`${text}\n`);
};

async function main(): Promise<void> {
  const apply = process.argv.includes("--apply");
  const dsn = process.env["DATABASE_URL"];
  if (apply && !dsn) throw new Error("--apply needs DATABASE_URL.");
  const repo = apply && dsn ? await openPostgresRepo(dsn) : createMemoryRepo();
  try {
    const service = await createPersistentService(repo);
    const report = await runMigration(service);
    out(apply ? "Applied to the database:" : "Dry run (in-memory, nothing written):");
    out(JSON.stringify(report, null, 2));
  } finally {
    if ("close" in repo && typeof repo.close === "function") await repo.close();
  }
}

main().catch((cause: unknown) => {
  process.stderr.write(`${cause instanceof Error ? cause.message : String(cause)}\n`);
  process.exitCode = 1;
});
