import { getDb } from "../src/lib/db";
import { applyPhase01Indexes } from "../src/lib/migrations";

async function main() {
  const dryRun = process.argv.includes("--dry-run");
  console.log(`SENU Training Academy — DB Migration (${dryRun ? "DRY RUN" : "APPLY"})`);
  const db = await getDb();
  const results = await applyPhase01Indexes(db, dryRun);
  for (const line of results) {
    console.log(line);
  }
  console.log(`Completed ${results.length} index definitions.`);
  process.exit(0);
}

main().catch((err) => {
  console.error("Migration failed:", err);
  process.exit(1);
});
