import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { NotificationDetail } from "./notification-detail";

vi.mock("../api/notification-inbox", () => ({
  getNotificationDetail: vi.fn().mockResolvedValue({
    id: "00000000-0000-4000-8000-000000000010",
    images: [],
    title: "System update",
    message: "A notification message.",
    priority: "normal",
    sender: "System Administrator",
    createdAt: "2026-12-14T14:37:17.000Z",
    readAt: null,
  }),
}));

beforeAll(() => {
  HTMLDialogElement.prototype.showModal = vi.fn();
});

describe("NotificationDetail", () => {
  it("separates the sender and Vietnam timestamp without a broken character", async () => {
    const queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });

    render(
      <QueryClientProvider client={queryClient}>
        <NotificationDetail
          id="00000000-0000-4000-8000-000000000010"
          onClose={vi.fn()}
          userId="00000000-0000-4000-8000-000000000001"
        />
      </QueryClientProvider>,
    );

    expect(
      await screen.findByText(
        "System Administrator · 14/12/2026, 21:37:17",
      ),
    ).toBeInTheDocument();
  });
});
