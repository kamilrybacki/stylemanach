import { createServerService } from "./server-service";

/** The one service instance the server process owns. Never import this from browser-only code. */
export const serverService = /* @__PURE__ */ createServerService();
