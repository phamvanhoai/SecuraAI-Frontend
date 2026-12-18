import { describe, expect, it } from "vitest";
import {
  toVietnamDateTimeLocal,
  vietnamDateTimeLocalToIso,
} from "./incident-date-time";

describe("incident date-time conversion", () => {
  it("shows a UTC source finding in Vietnam time for datetime-local", () => {
    expect(toVietnamDateTimeLocal("2026-12-18T03:41:02.881Z")).toBe(
      "2026-12-18T10:41",
    );
  });

  it("converts Vietnam datetime-local input back to the same UTC instant", () => {
    expect(vietnamDateTimeLocalToIso("2026-12-18T10:41")).toBe(
      "2026-12-18T03:41:00.000Z",
    );
  });
});
