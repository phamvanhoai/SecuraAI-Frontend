import { expect, test } from "@playwright/test";
const policyId = "00000000-0000-4000-8000-000000000010";
const versionId = "00000000-0000-4000-8000-000000000011";
const at = "2026-12-19T00:00:00Z";
for (const width of [375, 768, 1440]) {
  test(`Employee reads saved publication scope at ${width}px`, async ({
    page,
    context,
  }) => {
    await page.setViewportSize({ width, height: 1000 });
    await context.addCookies([
      {
        name: "securaai_access",
        value: "test-session",
        domain: "127.0.0.1",
        path: "/",
      },
    ]);
    await page.route("**/api/auth/session", (route) =>
      route.fulfill({
        json: {
          success: true,
          data: {
            user: {
              id: policyId,
              email: "employee@example.test",
              fullName: "Employee",
              status: "active",
              mustChangePassword: false,
              roles: [{ code: "EMPLOYEE", name: "Employee" }],
              permissions: ["policies.acknowledge"],
            },
          },
        },
      }),
    );
    const item = {
      policyId,
      policyCode: "POL-001",
      title: "Remote access policy",
      description: null,
      versionId,
      versionNumber: "1.0",
      effectiveDate: at,
      publishedAt: at,
      acknowledgedAt: null,
      previousAcknowledgement: null,
      changeSummary: "Initial publication",
    };
    await page.route(
      "**/api/compliance/policies/acknowledgements/mine?*",
      (route) =>
        route.fulfill({
          json: {
            success: true,
            data: {
              items: [item],
              pagination: { page: 1, limit: 20, total: 1, totalPages: 1 },
            },
          },
        }),
    );
    await page.route(
      `**/api/compliance/policies/${policyId}/versions/${versionId}/acknowledgement`,
      (route) =>
        route.fulfill({
          json: {
            success: true,
            data: {
              ...item,
              version: {
                id: versionId,
                versionNumber: "1.0",
                content: "Use approved VPN and MFA.",
                changeSummary: "Initial publication",
                publishedAt: at,
                effectiveDate: at,
              },
              applicability: {
                departments: [
                  { id: policyId, code: "IT", name: "Information Technology" },
                ],
                roleCodes: ["EMPLOYEE"],
                userGroups: ["VPN users"],
                organizationalScope: "Vietnam office",
                rationale:
                  "Remote access to confidential information requires protection.",
                referenceBasis: "ISO 27001 A.5.15",
              },
            },
          },
        }),
    );
    await page.goto("/policies");
    await page.getByRole("button", { name: "Read policy" }).click();
    const dialog = page.getByRole("dialog");
    const scope = dialog.getByRole("region", { name: "Policy applicability" });
    for (const text of [
      "Information Technology (IT)",
      "Employee",
      "VPN users",
      "Vietnam office",
      "ISO 27001 A.5.15",
    ])
      await expect(scope.getByText(text, { exact: true })).toBeVisible();
    await expect(
      dialog.getByRole("button", { name: "Confirm reading" }),
    ).toBeDisabled();
    expect(
      await page.evaluate(
        () =>
          document.documentElement.scrollWidth <=
          document.documentElement.clientWidth,
      ),
    ).toBe(true);
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });
}
