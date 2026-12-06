import type { DesignLifecycleService } from "./adapter";
import { createDemoService } from "./demo/demo-service";

/**
 * The service every view uses. Swap this one line for an API-backed implementation
 * of `DesignLifecycleService` to connect the interface to the real backend.
 */
export const service: DesignLifecycleService = createDemoService();

export { ServiceError } from "./adapter";
export type { DesignLifecycleService } from "./adapter";
