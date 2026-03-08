import test from "node:test";
import assert from "node:assert/strict";

import { parseCliDate, validateDateRange } from "../src/date.js";

test("parseCliDate expands YYYY-MM-DD into UTC start boundary", () => {
  assert.equal(parseCliDate("2026-03-08", "start"), "2026-03-08T00:00:00Z");
});

test("parseCliDate expands YYYY-MM-DD into UTC end boundary", () => {
  assert.equal(parseCliDate("2026-03-08", "end"), "2026-03-08T23:59:59Z");
});

test("parseCliDate rejects invalid input", () => {
  assert.throws(() => parseCliDate("not-a-date", "start"), /Invalid date value/);
});

test("validateDateRange rejects inverted ranges", () => {
  assert.throws(
    () => validateDateRange("2026-03-09T00:00:00Z", "2026-03-08T23:59:59Z"),
    /--from must be earlier/,
  );
});
