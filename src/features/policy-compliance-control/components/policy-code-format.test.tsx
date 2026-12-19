import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { PolicyDraftFormDialog } from "./policy-draft-form-dialog";
const mocks = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("../hooks/use-policy-drafts", () => ({
  useCreatePolicyDraft: () => ({ mutateAsync: mocks.create, isPending: false }),
  useUpdatePolicyDraft: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock("@/components/feedback/toast", () => ({ useToast: () => ({ success: vi.fn() }) }));
beforeEach(() => {
  vi.clearAllMocks();
  HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
  HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
});
afterEach(cleanup);
it('rejects malformed input without trimming it down to a valid code and submits corrected lowercase code', async () => {
  render(<PolicyDraftFormDialog open draft={null} onClose={vi.fn()} />);
  const code = screen.getByLabelText('Policy code');
  fireEvent.change(code, { target: { value: 'ISP-001-extra' } });
  fireEvent.change(screen.getByLabelText('Policy title'), { target: { value: 'Security policy' } });
  fireEvent.change(screen.getByLabelText('Policy content'), { target: { value: 'Protect corporate information.' } });
  const form = code.closest('form');
  if (!form) throw new Error('Missing form');
  fireEvent.submit(form);
  await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent('Enter ISP- followed by exactly 3 digits'));
  expect(code).toHaveValue('ISP-001-extra');
  expect(mocks.create).not.toHaveBeenCalled();
  mocks.create.mockResolvedValue({ policyCode: 'ISP-025', title: 'Security policy' });
  fireEvent.change(code, { target: { value: 'isp-025' } });
  fireEvent.submit(form);
  await waitFor(() => expect(mocks.create).toHaveBeenCalledWith(expect.objectContaining({ policyCode: 'ISP-025' })));
});
