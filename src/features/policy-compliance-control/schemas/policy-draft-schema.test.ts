import { describe, expect, it } from "vitest";
import {
  createPolicyDraftSchema,
  policyDraftQuerySchema,
  updatePolicyDraftSchema,
} from "./policy-draft-schema";

describe("policy draft schemas", () => {
  it.each(['', 'ABC-001', 'ISP-password', 'ISP-', 'ISP-000', 'ISP-01', 'ISP-0001', 'ISP-1.0', 'ISP- 001', 'ISP-１２３', 'ISP-001-extra'])(
    'rejects invalid new policy code %s', (policyCode) => {
      expect(createPolicyDraftSchema.safeParse({policyCode, title: 'Security policy', versionNumber: '1.0', content: 'Content'}).success).toBe(false);
    },
  );
  it.each(['ISP-001', 'ISP-999', ' isp-025 '])('accepts permitted new policy code %s', (policyCode) => {
    expect(createPolicyDraftSchema.parse({policyCode, title: 'Security policy', versionNumber: '1.0', content: 'Content'}).policyCode).toBe(policyCode.trim().toUpperCase());
  });
  it("normalizes a valid draft like the backend DTO", () => {
    expect(
      createPolicyDraftSchema.parse({
        policyCode: " isp-001 ",
        title: " Chính sách an toàn thông tin ",
        description: " Phạm vi áp dụng ",
        versionNumber: " 1.0 ",
        content: " Nội dung chính sách ",
      }),
    ).toEqual({
      policyCode: "ISP-001",
      title: "Chính sách an toàn thông tin",
      description: "Phạm vi áp dụng",
      versionNumber: "1.0",
      content: "Nội dung chính sách",
    });
  });

  it("rejects an invalid code and empty policy content", () => {
    expect(
      createPolicyDraftSchema.safeParse({
        policyCode: "bad code",
        title: "Chính sách",
        versionNumber: "1.0",
        content: "",
      }).success,
    ).toBe(false);
  });

  it("applies bounded list defaults and accepts editable draft fields", () => {
    expect(policyDraftQuerySchema.parse({})).toEqual({
      page: 1,
      limit: 20,
      sortOrder: "desc",
    });
    expect(
      updatePolicyDraftSchema.safeParse({
        title: "Chính sách cập nhật",
        description: null,
        versionNumber: "1.1",
        content: "Nội dung mới",
        changeSummary: "Bổ sung phạm vi",
      }).success,
    ).toBe(true);
  });
});
