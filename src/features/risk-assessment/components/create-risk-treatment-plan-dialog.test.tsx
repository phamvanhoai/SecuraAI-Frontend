import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { CreateRiskTreatmentPlanDialog } from './create-risk-treatment-plan-dialog';
vi.mock('../hooks/use-create-risk-treatment-plan', () => ({
  useRiskTreatmentPlanOptions: () => ({ data: { users: [], controls: [] }, isPending: false, isError: false }),
  useCreateRiskTreatmentPlan: () => ({ isPending: false, mutateAsync: vi.fn() }),
}));
const state = vi.hoisted(() => ({ status: 'open', pending: false, activePlan: false, residual: true }));
vi.mock('../hooks/use-risk-register', () => ({ useRiskRecord: () => ({ data: { status: state.status, activeTreatmentPlan: state.activePlan ? { id: 'plan' } : null, acceptances: state.pending ? [{ decision: 'pending' }] : [], assessments: state.residual ? [{ type: "periodic_review", residualRating: "medium", assessedAt: "2026-11-11T00:00:00Z" }] : [] }, isPending: false, isError: false }) }));
vi.mock('@/components/feedback/toast', () => ({ useToast: () => ({ success: vi.fn() }) }));
beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value(this: HTMLDialogElement) { this.setAttribute('open', ''); } });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value(this: HTMLDialogElement) { this.removeAttribute('open'); } });
});
afterEach(() => { cleanup(); state.status = 'open'; state.pending = false; state.activePlan = false; state.residual = true; });
describe('create Risk Treatment Plan', () => {
  it('requires plan and action dates after today in Vietnam at the UTC day boundary', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-11-28T17:00:00Z'));
    try {
      render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
      const planDate = screen.getByLabelText('Due date');
      const actionDate = screen.getByLabelText('Action 1 due date');
      for (const input of [planDate, actionDate]) {
        expect(input).toHaveAttribute('min', '2026-11-30');
        fireEvent.change(input, { target: { value: '2026-11-29' } });
        expect(input).toBeInvalid();
        fireEvent.change(input, { target: { value: '2026-11-30' } });
        expect(input).toBeValid();
      }
    } finally { vi.useRealTimers(); }
  });
  it('blocks all four strategies when residual is missing', () => {
    state.residual = false;
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByText('Assess residual risk before creating a treatment plan.')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeDisabled();
  });
  it.each(['open', 'under_treatment'])('allows creation for %s Risk without pending acceptance or an existing plan', (status) => {
    state.status = status;
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByLabelText('Plan title')).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeEnabled();
    expect(screen.queryByText(/Create is unavailable/)).not.toBeInTheDocument();
  });
  it.each(['accepted', 'closed', 'archived'])('blocks finalized %s Risk', (status) => {
    state.status = status;
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeDisabled();
  });
  it.each(['pending', 'activePlan'] as const)('blocks creation when %s exists', (field) => {
    state[field] = true;
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeDisabled();
  });
  it('shows cost justification instead of fake actions for Accept and preserves other strategies', () => {
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Add action' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^Accept/ }));
    expect(screen.queryByRole('button', { name: 'Add action' })).not.toBeInTheDocument();
    expect(screen.getByLabelText('Cost to fix *')).toHaveValue('');
    expect(screen.getByLabelText('Expected loss *')).toHaveValue('');
    expect(screen.getByLabelText('Comparison period (months) *')).toHaveValue(12);
    fireEvent.change(screen.getByLabelText('Cost to fix *'), { target: { value: '100000000' } });
    fireEvent.click(screen.getByRole('radio', { name: /^Transfer/ }));
    expect(screen.getByRole('button', { name: 'Add action' })).toBeInTheDocument();
    expect(screen.queryByLabelText('Cost to fix *')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: /^Accept/ }));
    expect(screen.getByLabelText('Cost to fix *')).toHaveValue('100.000.000');
  });
  it('resets entered values after closing before opening a different Risk', () => {
    const props = { riskId: 'risk-1', riskLabel: 'Risk one', onClose: vi.fn() };
    const view = render(<CreateRiskTreatmentPlanDialog {...props} />);
    fireEvent.change(screen.getByLabelText('Plan title'), { target: { value: 'Previous Risk plan' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    view.rerender(<CreateRiskTreatmentPlanDialog {...props} riskId='risk-2' riskLabel='Risk two' />);
    expect(screen.getByLabelText('Plan title')).toHaveValue('');
  });
  it('disables creation for accepted Risk', () => {
    state.status = 'accepted';
    render(<CreateRiskTreatmentPlanDialog riskId='risk' riskLabel='Risk' onClose={vi.fn()} />);
    expect(screen.getByRole('button', { name: 'Create plan' })).toBeDisabled();
  });
});
