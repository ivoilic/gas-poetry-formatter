// @vitest-environment jsdom
import { fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * Renders the dialog against the browser mock server (no Apps Script).
 * The mock reads ?mock= at import time, so each test re-imports the app.
 */
async function renderApp(mock: string) {
	vi.resetModules();
	window.history.replaceState({}, "", `/?mock=${mock}`);
	const { default: App } = await import("./App");
	return render(<App />);
}

afterEach(() => {
	window.history.replaceState({}, "", "/");
});

describe("App with the mock server", () => {
	it("offers both templates in an empty document", async () => {
		await renderApp("empty");
		expect(await screen.findByText("Crown of Sonnets")).toBeTruthy();
		expect(screen.getByText("Heroic Crown")).toBeTruthy();
		expect(screen.getByText("Create Crown template")).toBeTruthy();
		expect(screen.getByText("Create Heroic template")).toBeTruthy();
	});

	it("shows the sonnet count and layout inputs with standard defaults", async () => {
		await renderApp("empty");
		const counts = await screen.findAllByRole("spinbutton");
		expect(counts).toHaveLength(2);
		expect((counts[0] as HTMLInputElement).value).toBe("7");
		expect((counts[1] as HTMLInputElement).value).toBe("15");
		expect(screen.getAllByLabelText("Stanza layout")).toHaveLength(2);
		expect(screen.getByText(/7 × 14 lines · 7 links/)).toBeTruthy();
	});

	it("asks for confirmation when a structure is detected", async () => {
		await renderApp("parsed");
		expect(await screen.findByText("Found 7 sonnets × 14 lines")).toBeTruthy();
		expect(screen.getByText("Confirm structure")).toBeTruthy();
		expect(screen.getByText("Sonnet 1")).toBeTruthy();
	});

	it("renders the linked-line map for a bound document", async () => {
		await renderApp("bound");
		expect(await screen.findByText("Linked lines")).toBeTruthy();
		expect(screen.getByText("Format")).toBeTruthy();
		expect(screen.getByText("Ready")).toBeTruthy();
		expect(screen.getByText("Auto Format")).toBeTruthy();
	});

	it("gives each linked group its own colour", async () => {
		const view = await renderApp("bound");
		await screen.findByText("Linked lines");
		const linked = Array.from(
			view.container.querySelectorAll<HTMLElement>("span[style]"),
		);
		expect(linked.length).toBe(14);
		const colors = new Set(
			linked.map((element) => element.style.backgroundColor),
		);
		expect(colors.size).toBe(7);
	});

	it("explains a broken structure instead of offering format", async () => {
		await renderApp("drift");
		expect(await screen.findByText("Changed")).toBeTruthy();
		expect(screen.getByText("Structure changed")).toBeTruthy();
		expect(screen.getByText("Check again")).toBeTruthy();
		expect(screen.queryByText("Format")).toBeNull();
	});

	it("explains an unsupported document", async () => {
		await renderApp("unsupported");
		expect(await screen.findByText("No sonnet structure found")).toBeTruthy();
		expect(screen.getByText("Check again")).toBeTruthy();
	});

	it("starts a new poem in the same document after confirmation", async () => {
		await renderApp("bound");
		fireEvent.click(await screen.findByText("New poem"));
		expect(
			await screen.findByText("Starting a new poem replaces this document"),
		).toBeTruthy();
		const create = screen.getByRole("button", {
			name: "Create Crown template",
		}) as HTMLButtonElement;
		expect(create.disabled).toBe(true);
		fireEvent.click(screen.getByRole("checkbox"));
		expect(create.disabled).toBe(false);
		expect(screen.getByText("Cancel")).toBeTruthy();
	});

	it("shows conflicts and blocks apply until resolved", async () => {
		await renderApp("conflict");
		fireEvent.click(await screen.findByText("Format"));
		expect(await screen.findByText("Edited differently")).toBeTruthy();
		const apply = screen.getByRole("button", { name: /^Apply/ });
		expect((apply as HTMLButtonElement).disabled).toBe(true);

		const choices = screen.getAllByRole("radio");
		expect(choices.length).toBeGreaterThan(0);
		fireEvent.click(choices[0]);
		expect((apply as HTMLButtonElement).disabled).toBe(false);
	});
});
