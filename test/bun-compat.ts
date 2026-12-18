import { describe, expect, it, mock } from "bun:test";

// The inherited demonstration test uses this small Vitest-compatible API.
// Reuse Bun's runner without adding a dependency or changing the frozen lockfile.
mock.module("vitest", () => ({ describe, expect, it }));
