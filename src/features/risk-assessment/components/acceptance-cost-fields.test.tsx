import { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it } from "vitest";
import { AcceptanceCostFields } from "./acceptance-cost-fields";
import { emptyAcceptanceCost } from "../schemas/acceptance-cost-schema";

afterEach(cleanup);
it("waits for Vietnamese keyboard composition before formatting without duplicating digits", () => {
  render(<Form />);
  const field = screen.getByLabelText<HTMLInputElement>("Cost to fix *");
  fireEvent.compositionStart(field);
  for (const value of ["1", "12", "123", "1234", "12345"]) {
    fireEvent.change(field, { target: { value } });
    expect(field).toHaveValue(value);
  }
  fireEvent.compositionEnd(field);
  expect(field).toHaveValue("12.345");
  expect(screen.getByTestId("saved").textContent).toContain('"costToFix":"12345"');
});
function Form() {
  const [value, setValue] = useState({ ...emptyAcceptanceCost });
  return <><AcceptanceCostFields value={value} onChange={setValue} /><output data-testid="saved">{JSON.stringify(value)}</output></>;
}
it("formats both VND amounts while keeping canonical values for the API", async () => {
  render(<Form />);
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Cost to fix *"), "12345");
  await user.click(screen.getByLabelText("Expected loss *"));
  await user.paste("50.000.000");
  expect(screen.getByLabelText("Cost to fix *")).toHaveValue("12.345");
  expect(screen.getByLabelText("Expected loss *")).toHaveValue("50.000.000");
  expect(screen.getByTestId("saved").textContent).toContain('"costToFix":"12345"');
  expect(screen.getByTestId("saved").textContent).toContain('"expectedLoss":"50000000"');
});
it("preserves USD decimal entry and pasted cents", async () => {
  render(<Form />);
  const user = userEvent.setup();
  await user.selectOptions(screen.getByLabelText("Currency *"), "USD");
  await user.type(screen.getByLabelText("Cost to fix *"), "12345.50");
  expect(screen.getByLabelText("Cost to fix *")).toHaveValue("12,345.50");
  await user.click(screen.getByLabelText("Expected loss *"));
  await user.paste("1,500.25");
  expect(screen.getByTestId("saved").textContent).toContain('"expectedLoss":"1500.25"');
});
it("keeps the caret near middle edits and deletes across grouping separators", async () => {
  render(<Form />);
  const user = userEvent.setup();
  const field = screen.getByLabelText<HTMLInputElement>("Cost to fix *");
  await user.type(field, "12345");
  field.setSelectionRange(3, 3);
  await user.keyboard("{Backspace}");
  expect(field).toHaveValue("1.345");
  expect(field.selectionStart).toBe(1);
  await user.keyboard("9");
  expect(field).toHaveValue("19.345");
});
it("does not truncate oversized amounts or silently discard USD cents on currency change", async () => {
  render(<Form />);
  const user = userEvent.setup();
  const field = screen.getByLabelText("Cost to fix *");
  fireEvent.change(field, { target: { value: "1234567890123" } });
  fireEvent.blur(field);
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByTestId("saved").textContent).toContain("1234567890123");
  await user.selectOptions(screen.getByLabelText("Currency *"), "USD");
  fireEvent.change(field, { target: { value: "123.50" } });
  await user.selectOptions(screen.getByLabelText("Currency *"), "VND");
  expect(field).toHaveAttribute("aria-invalid", "true");
  expect(screen.getByTestId("saved").textContent).toContain('"costToFix":"123.50"');
});
