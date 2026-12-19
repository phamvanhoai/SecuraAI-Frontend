import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { afterEach, beforeAll, expect, it, vi } from "vitest";
import {
  DecideRiskAcceptanceDialog,
  OpenRiskReviewDialog,
  SubmitRiskAcceptanceDialog,
} from "./risk-acceptance-dialogs";
import { riskRegisterDetailSchema } from "../schemas/risk-register-schema";
const mutations = vi.hoisted(() => ({
  submit: vi.fn(),
  decide: vi.fn(),
  review: vi.fn(),
}));
vi.mock("../hooks/use-risk-acceptance", () => ({
  useSubmitRiskAcceptance: () => ({
    mutateAsync: mutations.submit,
    isPending: false,
  }),
  useDecideRiskAcceptance: () => ({
    mutateAsync: mutations.decide,
    isPending: false,
  }),
  useOpenRiskAcceptanceReview: () => ({
    mutateAsync: mutations.review,
    isPending: false,
  }),
}));
vi.mock("@/components/feedback/toast", () => ({
  useToast: () => ({ success: vi.fn(), warning: vi.fn() }),
}));
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});
const id = "11111111-1111-4111-8111-111111111111";
it.each([
  'Asset classification or context changed after submission. Reject this request, reassess the Risk, and submit a new acceptance request.',
  'Evidence or its Control links changed after submission. Reject this request, review the Evidence and assessments, and submit a new acceptance request.',
  'This request has no verifiable Asset/Evidence snapshot. Reject it and submit a new acceptance request.',
  'This Risk is overdue for review. Reject this request so the Risk Owner can open and complete Risk Review, then submit a new acceptance request.',
])('blocks Approve but preserves Reject when the backend reports: %s', (approvalBlockedReason) => {
  render(<DecideRiskAcceptanceDialog acceptanceId={id} approvalBlockedReason={approvalBlockedReason} onClose={vi.fn()} />);
  expect(screen.getByText(approvalBlockedReason)).toBeVisible();
  expect(screen.getByRole('option', { name: 'Approve' })).toBeDisabled();
  expect(screen.getByRole('option', { name: 'Reject' })).toBeEnabled();
  expect(screen.getByLabelText('Decision', { exact: true })).toHaveValue('rejected');
  expect(screen.getByRole('button', { name: 'Record decision' })).toBeEnabled();
  expect(mutations.decide).not.toHaveBeenCalled();
});
it("shows submitted financial justification to the approver without auto-approving", () => {
  render(<DecideRiskAcceptanceDialog acceptanceId={id} onClose={vi.fn()} acceptanceCost={{ costToFix: "100000000", expectedLoss: "5000000", currency: "VND", periodMonths: 12, basis: "Synthetic submitted estimate for twelve months." }} />);
  expect(screen.getByText("100,000,000 VND")).toBeInTheDocument();
  expect(screen.getByText("5,000,000 VND")).toBeInTheDocument();
  expect(screen.getByText(/Comparison period: 12 months/)).toBeInTheDocument();
  expect(mutations.decide).not.toHaveBeenCalled();
});
it("closes the parent risk detail after recording an acceptance decision", async () => {
  mutations.decide.mockResolvedValueOnce({});
  const onClose = vi.fn();
  const onDecisionRecorded = vi.fn();
  render(
    <DecideRiskAcceptanceDialog
      acceptanceId={id}
      onClose={onClose}
      onDecisionRecorded={onDecisionRecorded}
    />,
  );

  fireEvent.change(screen.getByLabelText("Decision rationale"), {
    target: { value: "Residual risk is within the approved appetite." },
  });
  fireEvent.click(screen.getByRole("button", { name: "Record decision" }));

  await waitFor(() => {
    expect(mutations.decide).toHaveBeenCalledWith({
      decision: "approved",
      reason: "Residual risk is within the approved appetite.",
    });
    expect(onDecisionRecorded).toHaveBeenCalledTimes(1);
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
const date = "2026-10-14T00:00:00Z";
const assessment = {
  id,
  type: "periodic_review",
  inherentLikelihood: 4,
  inherentImpact: 4,
  inherentRating: "high",
  residualLikelihood: 2,
  residualImpact: 3,
  residualRating: "medium",
  controlEffectiveness: 80,
  targetRisk: "low",
  riskAppetite: "medium",
  riskTolerance: "medium",
  reason: "Verified current controls.",
  assessedBy: null,
  assessedAt: date,
  reviewDate: null,
  methodologyVersion: "SECURAAI-RISK-MATRIX-v1",
};
const risk = riskRegisterDetailSchema.parse({
  id,
  riskCode: "RSK-DEMO",
  title: "Database recovery",
  description: null,
  status: "under_treatment",
  owner: null,
  createdBy: null,
  reviewDate: null,
  assets: [],
  latestAssessment: null,
  assessments: [assessment],
  controls: [],
  treatmentPlans: [
    {
      id,
      riskId: id,
      title: "Backup plan",
      strategy: "mitigate",
      status: "active",
      owner: null,
      targetCompletionDate: null,
      actionCount: 1,
      progress: 50,
      updatedAt: date,
      actions: [],
    },
  ],
  incidents: [],
  threats: [],
  vulnerabilities: [],
  acceptances: [],
  linkedCounts: { controls: 0, treatmentPlans: 1, incidents: 0 },
  activeTreatmentPlan: null,
  createdAt: date,
  updatedAt: date,
  acceptanceWorkflow: {
    canSubmit: true,
    canOpenReview: false,
    blockedReason: null,
  },
});

it("limits acceptance validity to today or later in Vietnam", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-28T17:00:00Z"));
  try {
    render(<SubmitRiskAcceptanceDialog risk={risk} onClose={vi.fn()} />);
    const input = screen.getByLabelText("Acceptance valid until (UTC+7)");
    expect(input).toHaveAttribute("min", "2026-11-29");
    fireEvent.change(input, { target: { value: "2026-11-28" } });
    expect(input).toBeInvalid();
    fireEvent.change(input, { target: { value: "2026-11-29" } });
    expect(input).toBeValid();
  } finally { vi.useRealTimers(); }
});
it("keeps expired request rejection available and disables approval", () => {
  render(
    <DecideRiskAcceptanceDialog acceptanceId={id} expired onClose={vi.fn()} />,
  );
  expect(screen.getByRole("option", { name: "Approve" })).toBeDisabled();
  expect(screen.getByLabelText("Decision")).toHaveValue("rejected");
  expect(screen.getByRole("button", { name: "Record decision" })).toBeEnabled();
});
it("uses the server overdue instruction and blocks submission without disabling the assessment inputs", () => {
  const blockedReason = "This Risk is overdue for review. Open and complete Risk Review before submitting an acceptance request.";
  render(<SubmitRiskAcceptanceDialog risk={{ ...risk, reviewDate: "2020-01-01T00:00:00Z", acceptanceWorkflow: { canSubmit: false, canOpenReview: true, blockedReason } }} onClose={vi.fn()} />);
  expect(screen.getByText(blockedReason)).toBeVisible();
  expect(screen.getByRole("button", { name: "Submit for approval" })).toBeDisabled();
  expect(mutations.submit).not.toHaveBeenCalled();
});
it("uses the actual residual and warns on proposed threshold exceedance without blocking submission", () => {
  render(<SubmitRiskAcceptanceDialog risk={risk} onClose={vi.fn()} />);
  expect(screen.getByLabelText("Residual likelihood (1–5)")).toHaveValue(2);
  fireEvent.change(screen.getByLabelText("Residual likelihood (1–5)"), {
    target: { value: "5" },
  });
  fireEvent.change(screen.getByLabelText("Residual impact (1–5)"), {
    target: { value: "5" },
  });
  expect(
    screen.getByText(/proposed residual exceeds appetite or tolerance/),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Submit for approval" }),
  ).toBeEnabled();
});
it("blocks acceptance while review remains open even with stale eligibility", () => {
  render(<SubmitRiskAcceptanceDialog risk={{ ...risk, currentReview: {
    openedAt: date, openedBy: id, openedByName: "Owner", previousReviewDate: null, reason: "Periodic review",
  } }} onClose={vi.fn()} />);
  expect(screen.getByText("Complete Risk Review before submitting a new acceptance request.")).toBeVisible();
  expect(screen.getByRole("button", { name: "Submit for approval" })).toBeDisabled();
  expect(mutations.submit).not.toHaveBeenCalled();
});
it("shows server eligibility and disables unavailable acceptance", () => {
  render(
    <SubmitRiskAcceptanceDialog
      risk={{
        ...risk,
        acceptanceWorkflow: {
          canSubmit: false,
          canOpenReview: false,
          blockedReason: "Resolve pending acceptance first.",
        },
      }}
      onClose={vi.fn()}
    />,
  );
  expect(
    screen.getByText("Resolve pending acceptance first."),
  ).toBeInTheDocument();
  expect(
    screen.getByRole("button", { name: "Submit for approval" }),
  ).toBeDisabled();
});
it("requires a rationale and offers Cancel when opening review", () => {
  render(
    <OpenRiskReviewDialog
      risk={{
        ...risk,
        status: "accepted",
        acceptanceWorkflow: {
          canSubmit: false,
          canOpenReview: true,
          blockedReason: null,
        },
      }}
      onClose={vi.fn()}
    />,
  );
  fireEvent.click(screen.getByRole("button", { name: "Open review" }));
  expect(mutations.review).not.toHaveBeenCalled();
  expect(screen.getByRole("button", { name: "Cancel" })).toBeEnabled();
});

it("limits the acceptance calendar to the Risk review date", () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-11-28T17:00:00Z"));
  try {
    render(<SubmitRiskAcceptanceDialog risk={{ ...risk, reviewDate: "2026-12-15T00:00:00Z" }} onClose={vi.fn()} />);
    const field = screen.getByLabelText("Acceptance valid until (UTC+7)");
    expect(field).toHaveAttribute("max", "2026-12-15");
    fireEvent.change(field, { target: { value: "2026-12-15" } });
    expect(field).toBeValid();
    fireEvent.change(field, { target: { value: "2028-01-01" } });
    expect(field).toBeInvalid();
    expect(mutations.submit).not.toHaveBeenCalled();
  } finally { vi.useRealTimers(); }
});
