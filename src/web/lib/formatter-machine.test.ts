import { describe, expect, it, vi } from "vitest";
import { createActor } from "xstate";

import { createFormatterMachine, type FormatterApi } from "./formatter-machine";
import type {
	DocState,
	StructureDetection,
	StructureState,
	SyncPreview,
} from "./types";

function documentIn(state: StructureState): DocState {
	return {
		title: "Test poem",
		url: "https://docs.google.com/document/d/test/edit",
		state,
		format: "crown",
		masterSource: null,
		sonnetCount: 7,
		lineCount: 98,
		groups: [],
	};
}

function detection(): StructureDetection {
	return {
		state: "parsed",
		title: "Test poem",
		url: "https://docs.google.com/document/d/test/edit",
		inferred: {
			format: "crown",
			master: null,
			sonnets: 7,
			alternatives: [],
		},
		previews: Array.from({ length: 7 }, (_, index) => ({
			sonnet: index + 1,
			firstLine: `first ${index + 1}`,
			lastLine: `last ${index + 1}`,
		})),
		fingerprint: "fingerprint",
		bound: false,
	};
}

function syncPreview(): SyncPreview {
	return {
		format: "crown",
		masterSource: null,
		fingerprint: "fingerprint",
		baseline: "ok",
		changes: [
			{
				slot: { sonnet: 2, line: 1 },
				winner: { sonnet: 1, line: 14 },
				current: "old",
				next: "new",
			},
			{
				slot: { sonnet: 7, line: 14 },
				winner: { sonnet: 1, line: 1 },
				current: "old",
				next: "new",
			},
		],
		conflicts: [],
		groups: [],
		warnings: [],
	};
}

type ApiOverrides = {
	docStates?: DocState[];
	createTemplate?: FormatterApi["createTemplate"];
	previewSync?: FormatterApi["previewSync"];
	applySync?: FormatterApi["applySync"];
	repairStructure?: FormatterApi["repairStructure"];
	failGetDocState?: boolean;
};

function makeApi(overrides: ApiOverrides = {}) {
	const queue = [...(overrides.docStates ?? [documentIn("bound")])];
	const getDocState = vi.fn<FormatterApi["getDocState"]>(async () => {
		if (overrides.failGetDocState) {
			overrides.failGetDocState = false;
			throw new Error("No access to this document.");
		}
		if (queue.length > 1) return queue.shift() as DocState;
		return queue[0] as DocState;
	});
	const api: FormatterApi = {
		getDocState,
		createTemplate:
			overrides.createTemplate ?? vi.fn(async () => ({ slotsCreated: 98 })),
		detectStructure: vi.fn(async () => detection()),
		bindStructure: vi.fn(async () => ({ slotsCreated: 98 })),
		previewSync: overrides.previewSync ?? vi.fn(async () => syncPreview()),
		applySync:
			overrides.applySync ??
			vi.fn(async () => ({
				applied: 2,
				skipped: 0,
				fingerprint: "fingerprint",
				baseline: "ok",
			})),
		repairStructure:
			overrides.repairStructure ?? vi.fn(async () => ({ repaired: 98 })),
	};
	return { api, getDocState };
}

function start(api: FormatterApi) {
	const actor = createActor(createFormatterMachine(api));
	actor.start();
	return actor;
}

async function waitFor<T extends { value: unknown }>(
	actor: { getSnapshot: () => T },
	predicate: (snapshot: T) => boolean,
	timeout = 2000,
): Promise<T> {
	const startedAt = Date.now();
	while (Date.now() - startedAt < timeout) {
		const snapshot = actor.getSnapshot();
		if (predicate(snapshot)) return snapshot;
		await new Promise((resolve) => setTimeout(resolve, 5));
	}
	throw new Error(
		`Timed out waiting for state; current: ${JSON.stringify(actor.getSnapshot().value)}`,
	);
}

describe("formatter machine", () => {
	it("routes an empty document to the template view", async () => {
		const { api } = makeApi({ docStates: [documentIn("empty")] });
		const actor = start(api);
		const snapshot = await waitFor(actor, (s) => s.matches("empty"));
		expect(snapshot.context.doc?.state).toBe("empty");
	});

	it("creates a template, re-reads the document, and shows a notice", async () => {
		const { api, getDocState } = makeApi({
			docStates: [documentIn("empty"), documentIn("bound")],
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches("empty"));

		actor.send({
			type: "CREATE_TEMPLATE",
			format: "crown",
			sonnets: 7,
			options: { stanzas: "4/4/4/2" },
		});

		const snapshot = await waitFor(actor, (s) => s.matches("bound"));
		expect(api.createTemplate).toHaveBeenCalledWith(
			"crown",
			7,
			{ stanzas: "4/4/4/2" },
			false,
		);
		expect(getDocState).toHaveBeenCalledTimes(2);
		expect(snapshot.context.notice).toContain("98 lines");
		expect(actor.getSnapshot().context.error).toBeNull();
	});

	it("starts a new poem in the current document after confirmation", async () => {
		const { api } = makeApi({
			docStates: [documentIn("bound"), documentIn("bound")],
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));

		actor.send({ type: "NEW_POEM" });
		await waitFor(actor, (s) => s.matches("newPoem"));

		actor.send({
			type: "CREATE_TEMPLATE",
			format: "heroic",
			sonnets: 15,
			options: { stanzas: "8/6", master: "first" },
		});
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));

		expect(api.createTemplate).toHaveBeenCalledWith(
			"heroic",
			15,
			{ stanzas: "8/6", master: "first" },
			true,
		);
	});

	it("cancels a new poem without writing", async () => {
		const { api } = makeApi({ docStates: [documentIn("bound")] });
		const actor = start(api);
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));

		actor.send({ type: "NEW_POEM" });
		await waitFor(actor, (s) => s.matches("newPoem"));
		actor.send({ type: "CANCEL_NEW_POEM" });
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));

		expect(api.createTemplate).not.toHaveBeenCalled();
	});

	it("binds a confirmed structure for an arbitrary document", async () => {
		const { api } = makeApi({
			docStates: [documentIn("parsed"), documentIn("bound")],
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches("parsed"));

		actor.send({ type: "CONFIRM_STRUCTURE", format: "crown", master: null });

		const snapshot = await waitFor(actor, (s) => s.matches("bound"));
		expect(api.detectStructure).toHaveBeenCalledTimes(1);
		expect(api.bindStructure).toHaveBeenCalledWith(
			"crown",
			{ sonnets: 7, master: null },
			"fingerprint",
		);
		expect(snapshot.context.notice).toContain("Structure confirmed");
	});

	it("previews, resolves a conflict, and applies the sync", async () => {
		const preview = syncPreview();
		preview.conflicts = [
			{
				groupKey: "g1",
				values: [
					{ slot: { sonnet: 1, line: 14 }, text: "A" },
					{ slot: { sonnet: 2, line: 1 }, text: "B" },
				],
			},
		];
		const { api } = makeApi({
			docStates: [documentIn("bound")],
			previewSync: vi.fn(async () => preview),
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));

		actor.send({ type: "PREVIEW" });
		const reviewing = await waitFor(actor, (s) =>
			s.matches({ bound: "reviewing" }),
		);
		expect(reviewing.context.preview).not.toBeNull();

		actor.send({ type: "RESOLVE", groupKey: "g1", slot: "2:1" });
		expect(actor.getSnapshot().context.resolutions).toEqual({ g1: "2:1" });

		actor.send({ type: "APPLY" });
		const applied = await waitFor(actor, (s) => s.matches({ bound: "idle" }));
		expect(api.applySync).toHaveBeenCalledWith("fingerprint", { g1: "2:1" });
		expect(applied.context.notice).toBe("Synced 2 lines.");
		expect(applied.context.preview).toBeNull();
		expect(applied.context.resolutions).toEqual({});
	});

	it("closes a preview without touching the document", async () => {
		const { api } = makeApi({ docStates: [documentIn("bound")] });
		const actor = start(api);
		await waitFor(actor, (s) => s.matches({ bound: "idle" }));
		actor.send({ type: "PREVIEW" });
		await waitFor(actor, (s) => s.matches({ bound: "reviewing" }));
		actor.send({ type: "CLOSE_PREVIEW" });
		const closed = await waitFor(actor, (s) => s.matches({ bound: "idle" }));
		expect(closed.context.preview).toBeNull();
		expect(api.applySync).not.toHaveBeenCalled();
	});

	it("repairs a drifted document", async () => {
		const { api } = makeApi({
			docStates: [documentIn("drift"), documentIn("bound")],
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches("drift"));
		actor.send({ type: "REPAIR" });
		const repaired = await waitFor(actor, (s) => s.matches("bound"));
		expect(api.repairStructure).toHaveBeenCalledTimes(1);
		expect(repaired.context.notice).toContain("98");
	});

	it("surfaces a load failure and recovers on retry", async () => {
		const { api } = makeApi({
			docStates: [documentIn("bound")],
			failGetDocState: true,
		});
		const actor = start(api);
		const failed = await waitFor(actor, (s) => s.matches("failed"));
		expect(failed.context.error).toBe("No access to this document.");

		actor.send({ type: "RETRY" });
		const recovered = await waitFor(actor, (s) => s.matches("bound"));
		expect(recovered.context.error).toBeNull();
	});

	it("reports a bind rejection without losing the document", async () => {
		const { api } = makeApi({
			docStates: [documentIn("parsed")],
		});
		api.bindStructure = vi.fn(async () => {
			throw new Error("The document changed while you were reviewing it.");
		});
		const actor = start(api);
		await waitFor(actor, (s) => s.matches("parsed"));
		actor.send({ type: "CONFIRM_STRUCTURE", format: "crown", master: null });
		const failed = await waitFor(actor, (s) => s.matches("failed"));
		expect(failed.context.error).toContain("changed");
		expect(failed.context.doc?.state).toBe("parsed");

		actor.send({ type: "DISMISS_ERROR" });
		await waitFor(actor, (s) => s.matches("parsed"));
	});
});
