import type { MigrationPlan } from "../types";
import { HOLM_COMPONENTS } from "./components";
import { HOLM_FOUNDATIONS } from "./foundations";

export const HOLM_PLAN: MigrationPlan = {
  projectId: "holm",
  project: {
    name: "Holm",
    description:
      "Holm, by Holmline. Industrial data assistant: ink on paper, one gold signal, glass surfaces, Space Grotesk and Space Mono.",
  },
  foundations: HOLM_FOUNDATIONS,
  components: HOLM_COMPONENTS,
};
