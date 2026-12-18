import { describe, expect, it } from "bun:test";
import { blockPublicationAccountSeeding } from "../lib/publication-safety";

describe("publication account safety", () => {
  it("rejects account seeding instead of using embedded operational credentials", () => {
    expect(blockPublicationAccountSeeding).toThrow("Bulk account provisioning is disabled");
  });
});
