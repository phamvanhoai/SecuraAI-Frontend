import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { ApiError } from "@/lib/api/api-error";
const { query, add, link, upload, success } = vi.hoisted(() => ({
  query: vi.fn(),
  add: vi.fn(),
  link: vi.fn(),
  upload: vi.fn(),
  success: vi.fn(),
}));
vi.mock("../hooks/use-control-evidence", () => ({
  useControlEvidence: query,
  useEvidenceMutations: () => ({
    add: { mutateAsync: add, isPending: false },
    link: { mutateAsync: link, isPending: false },
    upload: { mutateAsync: upload, isPending: false },
  }),
}));
vi.mock("@/components/feedback/toast", () => ({
  useToast: () => ({ success }),
}));
import { ControlEvidenceDialog } from "./control-evidence-dialog";
const id = "00000000-0000-4000-8000-000000000001";
const item = {
  id,
  name: "MFA test report",
  source: "Authentication test",
  description: "Ten administrative accounts were tested",
  documentUrl: "https://docs.example.test/mfa",
  evidenceType: "external_url",
  file: null,
  status: "active",
  usable: true,
  collectedAt: "2020-01-01T00:00:00Z",
  validFrom: null,
  validUntil: null,
  owner: null,
  reviewedAt: null,
  reviewedBy: null,
  createdAt: "2020-01-01T00:00:00Z",
  linkedAt: null,
  linkedBy: null,
};
const data = {
  control: { id, controlCode: "CTRL-MFA", name: "MFA enforcement" },
  canAdd: true,
  canLink: true,
  items: [],
  pagination: { page: 1, limit: 10, total: 0, totalPages: 0 },
};
beforeAll(() =>
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  }),
);
afterEach(cleanup);
beforeEach(() => {
  vi.clearAllMocks();
  query.mockReturnValue({
    data,
    isPending: false,
    isError: false,
    refetch: vi.fn(),
  });
  add.mockResolvedValue({ evidence: item, created: true });
  link.mockResolvedValue({ evidence: item, linked: true });
  upload.mockResolvedValue({
    evidence: {
      ...item,
      documentUrl: null,
      evidenceType: "uploaded_file",
      file: {
        name: "mfa-report.pdf",
        mimeType: "application/pdf",
        sizeBytes: 18,
        sha256: "a".repeat(64),
        downloadUrl: `/api/v1/compliance/evidence/${id}/download`,
      },
    },
    created: true,
  });
});
const recentInput = new Date(Date.now() - 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 16);
const expiryInput = new Date(Date.now() + 86_400_000 + 7 * 3_600_000).toISOString().slice(0, 16);
const recentIso = new Date(`${recentInput}:00+07:00`).toISOString();
const expiryIso = new Date(`${expiryInput}:00+07:00`).toISOString();
async function completeAdd() {
  await userEvent.click(screen.getByRole("button", { name: "Add evidence" }));
  await userEvent.type(screen.getByLabelText("Evidence name *"), item.name);
  await userEvent.type(screen.getByLabelText("Source *"), item.source);
  await userEvent.type(
    screen.getByLabelText("Results, scope and supporting context *"),
    item.description,
  );
  await userEvent.type(
    screen.getByLabelText("Supporting document URL (HTTPS) *"),
    item.documentUrl,
  );
  fireEvent.change(screen.getByLabelText("Collected at (UTC+7) *"), {
    target: { value: recentInput },
  });
  fireEvent.change(screen.getByLabelText("Valid until (UTC+7) *"), { target: { value: expiryInput } });
}
describe("Control Evidence dialog", () => {
  it.each([
    ["Evidence name *", 255],
    ["Source *", 255],
    ["Results, scope and supporting context *", 5000],
    ["Supporting document URL (HTTPS) *", 2048],
  ] as const)("preserves overflow and blocks adding %s", async (label, maximum) => {
    const user = userEvent.setup();
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await user.click(screen.getByRole("button", { name: "Add evidence" }));
    for (const [fieldLabel, value] of [
      ["Evidence name *", item.name],
      ["Source *", item.source],
      ["Results, scope and supporting context *", item.description],
      ["Supporting document URL (HTTPS) *", item.documentUrl],
      ["Collected at (UTC+7) *", recentInput],
      ["Valid until (UTC+7) *", expiryInput],
    ] as const) fireEvent.change(screen.getByLabelText(fieldLabel), { target: { value } });
    const field = screen.getByLabelText(label);
    await user.clear(field);
    await user.click(field);
    await user.paste("A".repeat(maximum + 1));
    expect(field).toHaveValue("A".repeat(maximum + 1));
    const message = `Use at most ${maximum.toLocaleString("en-US")} characters.`;
    expect(await screen.findByText(message)).toBeVisible();
    await user.click(screen.getByRole("button", { name: "Add and link evidence" }));
    expect(add).not.toHaveBeenCalled();
    expect(upload).not.toHaveBeenCalled();
    await user.clear(field);
    await user.paste(label.startsWith("Supporting") ? item.documentUrl : "Valid supporting information");
    await waitFor(() => expect(screen.queryByText(message)).not.toBeInTheDocument());
    await user.click(screen.getByRole("button", { name: "Add and link evidence" }));
    await waitFor(() => expect(add).toHaveBeenCalledOnce());
  });

  it("explains external permission/review boundaries and linked empty state", () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    expect(
      screen.getByText(/stored privately and integrity-checked/),
    ).toBeVisible();
    expect(screen.getByText("No evidence linked")).toBeVisible();
    expect(query).toHaveBeenCalledWith(id, {
      page: 1,
      limit: 10,
      q: "",
      view: "linked",
    });
  });
  it("validates empty Add fields and focuses the first error", async () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Add evidence" }));
    await userEvent.click(
      screen.getByRole("button", { name: "Add and link evidence" }),
    );
    expect(screen.getByLabelText("Evidence name *")).toHaveFocus();
    expect(screen.getByLabelText("Evidence name *")).toHaveAttribute(
      "aria-invalid",
      "true",
    );
    expect(add).not.toHaveBeenCalled();
  });
  it("adds only metadata and a stable requestId with explicit UTC+7 conversion", async () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await completeAdd();
    await userEvent.click(
      screen.getByRole("button", { name: "Add and link evidence" }),
    );
    expect(add).toHaveBeenCalledWith({
      controlId: id,
      body: {
        requestId: expect.stringMatching(/^[a-f0-9-]{36}$/),
        name: item.name,
        source: item.source,
        description: item.description,
        documentUrl: item.documentUrl,
        collectedAt: recentIso,
        validUntil: expiryIso,
      },
    });
    await waitFor(() =>
      expect(
        screen.queryByLabelText("Evidence name *"),
      ).not.toBeInTheDocument(),
    );
    expect(success).toHaveBeenCalled();
    expect(link).not.toHaveBeenCalled();
  });
  it("uploads one approved file with metadata without changing an assessment", async () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await userEvent.click(screen.getByRole("button", { name: "Add evidence" }));
    await userEvent.click(screen.getByRole("radio", { name: /Upload file/ }));
    await userEvent.type(screen.getByLabelText("Evidence name *"), item.name);
    await userEvent.type(screen.getByLabelText("Source *"), item.source);
    await userEvent.type(
      screen.getByLabelText("Results, scope and supporting context *"),
      item.description,
    );
    fireEvent.change(screen.getByLabelText("Collected at (UTC+7) *"), {
      target: { value: recentInput },
    });
    fireEvent.change(screen.getByLabelText("Valid until (UTC+7) *"), { target: { value: expiryInput } });
    const file = new File(["%PDF-1.7 demo file"], "mfa-report.pdf", {
      type: "application/pdf",
    });
    await userEvent.upload(screen.getByLabelText("Evidence file *"), file);
    await userEvent.click(
      screen.getByRole("button", { name: "Upload and link evidence" }),
    );
    expect(upload).toHaveBeenCalledWith({
      controlId: id,
      body: {
        requestId: expect.stringMatching(/^[a-f0-9-]{36}$/),
        name: item.name,
        source: item.source,
        description: item.description,
        collectedAt: recentIso,
        validUntil: expiryIso,
      },
      file,
    });
    expect(add).not.toHaveBeenCalled();
    expect(success).toHaveBeenCalledWith(
      "Evidence file uploaded",
      expect.stringContaining("Risk ratings are unchanged"),
    );
  });
  it("rejects unsafe URLs and future collection before calling BE", async () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await completeAdd();
    await userEvent.clear(
      screen.getByLabelText("Supporting document URL (HTTPS) *"),
    );
    await userEvent.type(
      screen.getByLabelText("Supporting document URL (HTTPS) *"),
      "javascript:alert(1)",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Add and link evidence" }),
    );
    expect(
      screen.getByLabelText("Supporting document URL (HTTPS) *"),
    ).toHaveAttribute("aria-invalid", "true");
    await userEvent.clear(
      screen.getByLabelText("Supporting document URL (HTTPS) *"),
    );
    await userEvent.type(
      screen.getByLabelText("Supporting document URL (HTTPS) *"),
      item.documentUrl,
    );
    fireEvent.change(screen.getByLabelText("Collected at (UTC+7) *"), {
      target: { value: "2099-01-01T10:20" },
    });
    fireEvent.change(screen.getByLabelText("Valid until (UTC+7) *"), { target: { value: "2099-01-02T10:20" } });
    await userEvent.click(
      screen.getByRole("button", { name: "Add and link evidence" }),
    );
    expect(
      screen.getByText("Collection time cannot be in the future"),
    ).toBeVisible();
    expect(add).not.toHaveBeenCalled();
  });
  it("links a candidate with a relevance reason without creating a new Evidence", async () => {
    query.mockReturnValue({
      data: {
        ...data,
        items: [item],
        pagination: { page: 1, limit: 10, total: 1, totalPages: 1 },
      },
    });
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Link existing evidence" }),
    );
    await userEvent.click(
      screen.getByRole("radio", { name: `Select ${item.name}` }),
    );
    await userEvent.type(
      screen.getByLabelText("Why does this evidence support the Control? *"),
      "Tests the administrative MFA requirement",
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Link selected evidence" }),
    );
    expect(link).toHaveBeenCalledWith({
      controlId: id,
      body: {
        evidenceId: id,
        reason: "Tests the administrative MFA requirement",
      },
    });
    expect(add).not.toHaveBeenCalled();
  });
  it("requires selection and a reason for Link", async () => {
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await userEvent.click(
      screen.getByRole("button", { name: "Link existing evidence" }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Link selected evidence" }),
    );
    expect(screen.getByText("Select an evidence item above.")).toHaveFocus();
    expect(link).not.toHaveBeenCalled();
  });
  it("shows unreviewed references honestly and opens documents safely", () => {
    query.mockReturnValue({ data: { ...data, items: [item] } });
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    expect(screen.getByText(/Not reviewed/)).toBeVisible();
    const document = screen.getByRole("link", {
      name: /Open supporting document/,
    });
    expect(document).toHaveAttribute("href", item.documentUrl);
    expect(document).toHaveAttribute("rel", "noopener noreferrer");
    expect(document).toHaveAttribute("referrerpolicy", "no-referrer");
  });
  it("displays expired linked history without permitting candidate selection", async () => {
    query.mockReturnValue({
      data: {
        ...data,
        items: [
          { ...item, usable: false, status: "expired", documentUrl: null },
        ],
      },
    });
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    expect(screen.getByText("Not eligible for new assessment")).toBeVisible();
    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Link existing evidence" }),
    );
    expect(screen.getByRole("radio")).toBeDisabled();
  });
  it("keeps a failed draft and blocks repeat writes when access changes", async () => {
    add.mockRejectedValue(
      new ApiError("Control was reassigned", 403, "FORBIDDEN"),
    );
    render(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    await completeAdd();
    await userEvent.click(
      screen.getByRole("button", { name: "Add and link evidence" }),
    );
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Close and reopen",
    );
    expect(screen.getByLabelText("Evidence name *")).toHaveValue(item.name);
    expect(
      screen.getByRole("button", { name: "Add and link evidence" }),
    ).toBeDisabled();
  });
  it("confirms discarding unsaved changes on Cancel and Escape", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const close = vi.fn();
    render(<ControlEvidenceDialog controlId={id} onClose={close} />);
    await userEvent.click(screen.getByRole("button", { name: "Add evidence" }));
    await userEvent.type(
      screen.getByLabelText("Evidence name *"),
      "Draft report",
    );
    await userEvent.click(screen.getByRole("button", { name: "Cancel" }));
    fireEvent(
      screen.getByRole("dialog"),
      new Event("cancel", { cancelable: true }),
    );
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(close).not.toHaveBeenCalled();
    confirm.mockRestore();
  });
  it("renders errors/loading and does not expose actions without response capability", () => {
    query.mockReturnValue({ isPending: true });
    const { rerender } = render(
      <ControlEvidenceDialog controlId={id} onClose={vi.fn()} />,
    );
    expect(screen.getByRole("status")).toHaveTextContent("Loading evidence");
    query.mockReturnValue({ isError: true, refetch: vi.fn() });
    rerender(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    expect(screen.getByRole("button", { name: "Try again" })).toBeVisible();
    query.mockReturnValue({ data: { ...data, canAdd: false, canLink: false } });
    rerender(<ControlEvidenceDialog controlId={id} onClose={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: "Add evidence" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Link existing evidence" }),
    ).not.toBeInTheDocument();
  });
});
