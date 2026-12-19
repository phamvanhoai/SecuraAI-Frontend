import { expect, test } from "@playwright/test";
const id = "00000000-0000-4000-8000-000000000010";
const versionId = "00000000-0000-4000-8000-000000000011";
const at = "2026-12-19T00:00:00Z";
for (const role of ["SECURITY_OFFICER", "ADMIN"] as const) {
  test(`${role} reads applicability before publication`, async ({ page, context }) => {
    await page.setViewportSize({ width: 768, height: 1000 });
    await context.addCookies([{ name: "securaai_access", value: "test-session", domain: "127.0.0.1", path: "/" }]);
    await page.route("**/api/auth/session", route => route.fulfill({ json: { success: true, data: { user: {
      id, email: "actor@example.test", fullName: "Actor", status: "active", mustChangePassword: false,
      roles: [{ code: role, name: role }], permissions: [role === "ADMIN" ? "policies.publish" : "policies.create"],
    } } } }));
    const applicability = { departments: [], roleCodes: ["EMPLOYEE"], userGroups: ["VPN users"], organizationalScope: "Saved draft scope",
      rationale: "Protect access to corporate systems.", referenceBasis: "ISO 27001 A.5.15" };
    const version = { id: versionId, versionNumber: "1.0", content: "Policy content for review", changeSummary: null,
      status: role === "ADMIN" ? "in_review" : "DRAFT", effectiveDate: null, createdByUserId: id, createdAt: at };
    const draft = { policyId: id, policyCode: "POL-001", title: "Remote access policy", description: null,
      ownerUserId: id, policyStatus: "DRAFT", version, applicability, createdAt: at, updatedAt: at };
    const pagination = { page: 1, limit: 20, total: 1, totalPages: 1 };
    await page.route("**/api/compliance/policies/drafts/mine?*", route => route.fulfill({ json: { success: true, data: { items: [draft], pagination } } }));
    await page.route(`**/api/compliance/policies/${id}/drafts/${versionId}`, route => route.fulfill({ json: { success: true, data: draft } }));
    await page.route("**/api/compliance/policies/drafts/reviewable?*", route => route.fulfill({ json: { success: true, data: { items: [{
      id, policyCode: draft.policyCode, title: draft.title, description: null, ownerUserId: id, status: "draft", draftVersion: version, updatedAt: at,
    }], pagination } } }));
    await page.route(`**/api/compliance/policies/${id}/versions/${versionId}/review`, route => route.fulfill({ json: { success: true, data: draft } }));
    await page.goto("/policies");
    await page.getByRole("button", { name: "Actions for Remote access policy" }).click();
    await page.getByRole("button", { name: role === "ADMIN" ? "Review details" : "View details", exact: true }).click();
    const dialog = page.getByRole("dialog", { name: role === "ADMIN" ? "Review policy version" : "Draft details", exact: true });
    await expect(dialog.getByText("Saved draft scope")).toBeVisible();
    await expect(dialog.getByText("ISO 27001 A.5.15")).toBeVisible();
    if (role === "SECURITY_OFFICER") {
      await dialog.getByRole("button", { name: "Edit", exact: true }).click();
      const edit = page.getByRole("dialog", { name: "Edit draft", exact: true });
      await expect(edit.getByText("Saved draft scope")).toBeVisible();
      await expect(edit.getByLabel("Policy content", { exact: true })).toHaveValue(version.content);
    }
  });
}
