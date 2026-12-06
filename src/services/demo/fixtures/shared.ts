import type { Actor, Media } from "@/domain/types";

/** Every record in this folder is demonstration data for the sample project "Halden Monitor". */
export const HALDEN_ID = "halden-monitor";
export const KESTREL_ID = "kestrel-field";
export const CONTRACT = "r14";

export const MARTA: Actor = { name: "Marta Lindqvist", kind: "human" };
export const OSKAR: Actor = { name: "Oskar Hale", kind: "human" };
export const DESIGN_AGENT: Actor = { name: "design-agent/2", kind: "agent" };
export const CODE_AGENT: Actor = { name: "codegen-agent/7", kind: "agent" };

export const screen = (key: string, variant: string, width = 1440, height = 900): Media => ({
  kind: "fixture",
  key,
  variant,
  width,
  height,
});
export const specimen = (variant: string): Media => ({
  kind: "fixture",
  key: "specimen",
  variant,
  width: 360,
  height: 200,
});
export const day = (date: string, time = "09:00") => `${date}T${time}:00Z`;
