import type { MigrationPlan } from "../types";
import { SPLICEDOCK_COMPONENTS } from "./components";
import { SPLICEDOCK_FOUNDATIONS } from "./foundations";

export const SPLICEDOCK_PLAN: MigrationPlan = {
  projectId: "splicedock",
  project: {
    name: "Splicedock",
    description:
      "Splicedock tool aggregator: the admin UI (dark) and the docs site (light) as one design system.",
  },
  foundations: SPLICEDOCK_FOUNDATIONS,
  components: SPLICEDOCK_COMPONENTS,
};
