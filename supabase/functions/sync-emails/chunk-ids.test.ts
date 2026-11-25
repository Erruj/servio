import { expect, test } from "bun:test";
import { chunkIds } from "./message-state.ts";
test("lookup batches hold at most 40 ids", () => {
  const ids = Array.from({ length: 301 }, (_, i) => "AQMkADAw".repeat(20) + i);
  const chunks = chunkIds(ids);
  expect(chunks.length).toBe(8);
  expect(Math.max(...chunks.map((c) => c.length))).toBe(40);
  expect(chunks.flat()).toEqual(ids);
});
