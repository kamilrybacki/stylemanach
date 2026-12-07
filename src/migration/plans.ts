import { HOLM_PLAN } from "./holm";
import { SPLICEDOCK_PLAN } from "./splicedock";
import type { MigrationPlan } from "./types";

export const MIGRATION_PLANS: readonly MigrationPlan[] = [HOLM_PLAN, SPLICEDOCK_PLAN];
