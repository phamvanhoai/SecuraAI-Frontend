import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PolicyApplicabilityDialog } from "./policy-applicability-dialog";
import { ownedPolicyDraftSchema } from "../schemas/policy-draft-schema";
const mocks = vi.hoisted(() => ({ save: vi.fn(), close: vi.fn() }));
vi.mock("../hooks/use-policy-applicability", () => ({
  usePolicyApplicability: () => ({ data, isPending: false, isError: false }),
  useDefinePolicyApplicability: () => ({ mutateAsync: mocks.save, isPending: false }),
}));
vi.mock("@/components/feedback/toast", () => ({ useToast: () => ({ success: vi.fn() }) }));
const id = "00000000-0000-4000-8000-000000000010";
const at = "2026-12-19T00:00:00Z";
const data = { policyCode: 'POL-001', editable: true, options: { departments: [], roles: [] },
  applicability: { departmentIds: [], roleCodes: [], userGroups: [], organizationalScope: 'All offices',
    rationale: 'Protect company information across all offices.', referenceBasis: 'ISO 27001' } };
const draft = ownedPolicyDraftSchema.parse({ policyId: id, policyCode: 'POL-001', title: 'Policy', description: null,
  ownerUserId: id, policyStatus: 'DRAFT', version: { id, versionNumber: '1.0', content: 'Policy content', changeSummary: null,
    status: 'DRAFT', createdByUserId: id, createdAt: at }, createdAt: at, updatedAt: at });
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
  mocks.save.mockResolvedValue(data);
});
afterEach(cleanup);
async function open() {
  render(<PolicyApplicabilityDialog draft={draft} onClose={mocks.close} />);
  await waitFor(() => expect(screen.getByLabelText('Scope description')).toHaveValue('All offices'));
  return screen.getByLabelText('Group names');
}
it('saves valid group names beyond 2000 aggregate characters without truncation', async () => {
  const input = await open();
  const names = Array.from({length: 30}, (_, i) => `Group-${i}-${'x'.repeat(75)}`);
  const text = names.join(', ');
  fireEvent.change(input, { target: { value: text } });
  expect(input).toHaveValue(text);
  expect(input).not.toHaveAttribute('maxlength');
  fireEvent.click(screen.getByRole('button', { name: 'Save applicability' }));
  await waitFor(() => expect(mocks.save).toHaveBeenCalledWith(expect.objectContaining({ userGroups: names })));
});
it('keeps an overlong name visible and blocks saving until corrected', async () => {
  const input = await open(); const long = 'x'.repeat(101);
  fireEvent.change(input, { target: { value: long } });
  expect(input).toHaveValue(long);
  expect(screen.getByText('Each group name must not exceed 100 characters.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save applicability' })).toBeDisabled();
  expect(mocks.save).not.toHaveBeenCalled();
  fireEvent.change(input, { target: { value: 'Remote staff' } });
  expect(screen.getByRole('button', { name: 'Save applicability' })).toBeEnabled();
});
it('blocks more than 200 groups and rejects duplicate names until corrected', async () => {
  const input = await open();
  fireEvent.change(input, { target: { value: Array.from({ length: 201 }, (_, i) => `Group ${i}`).join(',') } });
  expect(screen.getByText('Enter no more than 200 user groups.')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save applicability' })).toBeDisabled();
  fireEvent.change(input, { target: { value: 'Remote staff, REMOTE STAFF' } });
  expect(screen.getByText('Remove duplicate group names before saving (names are case-insensitive).')).toBeVisible();
  expect(screen.getByRole('button', { name: 'Save applicability' })).toBeDisabled();
  expect(mocks.save).not.toHaveBeenCalled();
  expect(input).toHaveValue('Remote staff, REMOTE STAFF');
  fireEvent.change(input, { target: { value: 'Remote staff, New hires' } });
  expect(screen.getByRole('button', { name: 'Save applicability' })).toBeEnabled();
});
