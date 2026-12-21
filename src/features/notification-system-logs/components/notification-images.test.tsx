import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeAll, describe, expect, it } from "vitest";
import { NotificationImages } from "./notification-images";

beforeAll(() => {
  Object.defineProperty(HTMLDialogElement.prototype, "showModal", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.setAttribute("open", "");
    },
  });
  Object.defineProperty(HTMLDialogElement.prototype, "close", {
    configurable: true,
    value(this: HTMLDialogElement) {
      this.removeAttribute("open");
      this.dispatchEvent(new Event("close"));
    },
  });
});

afterEach(cleanup);

describe("NotificationImages", () => {
  it("previews an image in a dialog instead of opening a new tab", async () => {
    render(
      <NotificationImages
        notificationId="notification-1"
        images={[{ index: 0, name: "review-diagram.png" }]}
      />,
    );

    expect(screen.queryByRole("link")).not.toBeInTheDocument();
    await userEvent.setup().click(
      screen.getByRole("button", {
        name: "Preview image review-diagram.png",
      }),
    );

    const dialog = screen.getByRole("dialog", { name: "review-diagram.png" });
    expect(dialog).toHaveAttribute("open");
    expect(
      within(dialog).getByRole("img", { name: "review-diagram.png" }),
    ).toBeInTheDocument();
  });

  it("closes the image preview without closing the notification", async () => {
    render(
      <NotificationImages
        notificationId="notification-1"
        images={[{ index: 0, name: "review-diagram.png" }]}
      />,
    );
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Preview image review-diagram.png" }),
    );
    await user.click(screen.getByRole("button", { name: "Close" }));

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "Preview image review-diagram.png" }),
    ).toBeInTheDocument();
  });

  it("zooms the preview in, out, and resets it", async () => {
    render(
      <NotificationImages
        notificationId="notification-1"
        images={[{ index: 0, name: "review-diagram.png" }]}
      />,
    );
    const user = userEvent.setup();
    await user.click(
      screen.getByRole("button", { name: "Preview image review-diagram.png" }),
    );

    const dialog = screen.getByRole("dialog", { name: "review-diagram.png" });
    const previewImage = within(dialog).getByRole("img", {
      name: "review-diagram.png",
    });
    expect(within(dialog).getByText("100%")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Zoom in" }));
    expect(within(dialog).getByText("125%")).toBeInTheDocument();
    expect(previewImage).toHaveStyle({ width: "125%" });

    await user.click(within(dialog).getByRole("button", { name: "Zoom out" }));
    expect(within(dialog).getByText("100%")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Zoom in" }));
    await user.click(within(dialog).getByRole("button", { name: "Reset" }));
    expect(within(dialog).getByText("100%")).toBeInTheDocument();
    expect(previewImage).toHaveStyle({ width: "100%" });
  });
});
