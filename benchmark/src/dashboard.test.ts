import { describe, expect, it } from "vitest";
import { DATASET_SIZE } from "./data";
import { resolveRowCount } from "./dashboard";

describe("dashboard dataset size", () => {
  it.each(["", "?rows=99", "?rows=20001", "?rows=100.25", "?rows=invalid"])(
    "keeps the production default for an absent or invalid override (%s)",
    (search) => expect(resolveRowCount(search, "production")).toBe(DATASET_SIZE)
  );

  it("accepts a bounded production override and keeps the unit fixture fixed", () => {
    expect(resolveRowCount("?rows=100", "production")).toBe(100);
    expect(resolveRowCount("?rows=1200", "test")).toBe(160);
  });
});
