import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { PolicyApplicabilitySummary } from "./policy-applicability-summary";
import { publishedApplicabilitySchema } from "../schemas/policy-applicability-schema";
afterEach(cleanup);
it("shows saved scope and basis without changing employee reading requirements", () => {
  const value = publishedApplicabilitySchema.parse({
    departments: [
      {
        id: "00000000-0000-4000-8000-000000000010",
        code: "IT",
        name: "IT Department",
      },
    ],
    roleCodes: ["EMPLOYEE"],
    userGroups: ["VPN users"],
    organizationalScope: "Vietnam office",
    rationale: "Remote access to confidential systems.",
    referenceBasis: "ISO 27001 A.5.15",
  });
  render(<PolicyApplicabilitySummary value={value} />);
  for (const text of [
    "IT Department (IT)",
    "Employee",
    "VPN users",
    "Vietnam office",
    "Remote access to confidential systems.",
    "ISO 27001 A.5.15",
  ])
    expect(screen.getByText(text)).toBeInTheDocument();
});
it("does not interpret missing historical applicability as company-wide scope", () => {
  render(<PolicyApplicabilitySummary value={null} />);
  expect(
    screen.getByText("No applicability was recorded for this version."),
  ).toBeInTheDocument();
});
it("retains references to departments that cannot be resolved", () => {
  render(
    <PolicyApplicabilitySummary
      value={{
        departments: [{ id: "old-department", code: null, name: null }],
        roleCodes: [],
        userGroups: [],
        organizationalScope: null,
        rationale: "Original rationale",
        referenceBasis: "Original basis",
      }}
    />,
  );
  expect(
    screen.getByText("Unavailable department (old-department)"),
  ).toBeInTheDocument();
});
