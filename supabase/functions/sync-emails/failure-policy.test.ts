import { test, expect } from "bun:test";
const assertEquals = (a: unknown, b: unknown) => expect(a).toBe(b);
import { shouldDeactivateConnection } from "./failure-policy.ts";
const old = new Date(Date.now() - 25 * 3600_000).toISOString(), recent = new Date().toISOString();
test("tijdelijke fout schakelt nooit uit", () => assertEquals(shouldDeactivateConnection("IMAP: NO [UNAVAILABLE] Temporary authentication failure", old), false));
test("echte auth-fout binnen 24 uur blijft actief", () => assertEquals(shouldDeactivateConnection("invalid_grant", recent), false));
test("echte auth-fout na 24 uur schakelt uit", () => assertEquals(shouldDeactivateConnection("invalid_grant", old), true));
test("Graph 503 schakelt niet uit", () => assertEquals(shouldDeactivateConnection("Graph 503 unauthorized upstream", old), false));
