/**
 * Browser-only stand-in for the Apps Script backend (`pnpm run dev`).
 *
 * It deliberately contains no format rules: it just replays canned document
 * shapes so every UI state can be reviewed without a Google Doc. Pick a state
 * with ?mock=empty|parsed|bound|conflict|drift|unsupported.
 */

import type {
	DocState,
	Group,
	Slot,
	StructureState,
	SyncPreview,
} from "./types";

const params =
	typeof window === "undefined"
		? new URLSearchParams()
		: new URLSearchParams(window.location.search);

const scenario = params.get("mock") || "bound";

let state: StructureState =
	scenario === "conflict" ? "bound" : (scenario as StructureState);

const title = "My Crown of Sonnets";
const url = "https://docs.google.com/document/d/mock/edit";

const crownGroups: Group[] = [
	{ key: "g1", members: [slot(1, 14), slot(2, 1)], status: "will-sync" },
	{ key: "g2", members: [slot(2, 14), slot(3, 1)], status: "in-sync" },
	{ key: "g3", members: [slot(3, 14), slot(4, 1)], status: "in-sync" },
	{ key: "g4", members: [slot(4, 14), slot(5, 1)], status: "in-sync" },
	{ key: "g5", members: [slot(5, 14), slot(6, 1)], status: "in-sync" },
	{ key: "g6", members: [slot(6, 14), slot(7, 1)], status: "in-sync" },
	{ key: "g7", members: [slot(7, 14), slot(1, 1)], status: "in-sync" },
];

function slot(sonnet: number, line: number): Slot {
	return { sonnet, line };
}

function previews(count: number) {
	const rows = [];
	for (let sonnet = 1; sonnet <= count; sonnet++) {
		rows.push({
			sonnet,
			firstLine: `Opening line of sonnet ${sonnet}`,
			lastLine: `Closing line of sonnet ${sonnet}`,
		});
	}
	return rows;
}

function docState(): DocState {
	const base: DocState = {
		title: state === "empty" ? "Untitled document" : title,
		url,
		state,
	};
	if (state === "empty") return base;
	if (state === "unsupported") {
		return {
			...base,
			reason:
				"Could not find sonnet boundaries. Start each sonnet with a heading such as \u201cSonnet 1\u201d, or keep exactly 14 non-empty lines per sonnet.",
		};
	}
	if (state === "parsed") {
		return {
			...base,
			inferred: {
				format: "crown",
				master: null,
				sonnets: 7,
				alternatives: [],
			},
			previews: previews(7),
		};
	}
	return {
		...base,
		format: "crown",
		masterSource: null,
		sonnetCount: 7,
		lineCount: 98,
		groups: crownGroups.map((group) => ({
			key: group.key,
			members: group.members,
		})),
		lineCounts: Array.from({ length: 7 }, () =>
			Array.from({ length: 14 }, () => 8),
		),
		reason:
			state === "drift"
				? "The document layout changed; line links need to be rebuilt."
				: undefined,
	};
}

function syncPreview(): SyncPreview {
	const conflict = scenario === "conflict";
	return {
		format: "crown",
		masterSource: null,
		fingerprint: "mock-fingerprint",
		baseline: "ok",
		changes: conflict
			? []
			: [
					{
						slot: slot(2, 1),
						winner: slot(1, 14),
						current: "A first attempt at the closing line",
						next: "The line that closes sonnet one",
					},
					{
						slot: slot(7, 14),
						winner: slot(1, 1),
						current: "Where the crown began",
						next: "Where the crown began",
					},
				].filter((change) => change.current !== change.next),
		conflicts: conflict
			? [
					{
						groupKey: "g1",
						values: [
							{
								slot: slot(1, 14),
								text: "Version from the first sonnet",
							},
							{
								slot: slot(2, 1),
								text: "Version from the second sonnet",
							},
						],
					},
				]
			: [],
		groups: crownGroups,
		warnings:
			state === "drift"
				? [
						{
							code: "DRIFT",
							message: "The saved structure no longer matches the document.",
						},
					]
				: [],
	};
}

function notImplemented(name: string): never {
	throw new Error(`Mock server has no handler for ${name}.`);
}

export async function mockCall<T>(name: string, args: unknown[]): Promise<T> {
	switch (name) {
		case "apiGetDocState":
			return docState() as T;
		case "apiDetectStructure":
			return {
				state,
				title,
				url,
				inferred: {
					format: "crown",
					master: null,
					sonnets: 7,
					alternatives: [],
				},
				previews: previews(7),
				fingerprint: "mock-fingerprint",
				bound: state === "bound" || state === "drift",
			} as T;
		case "apiCreateTemplate": {
			state = "bound";
			const sonnets = Number(args[1] ?? 7);
			return { slotsCreated: sonnets * 14 } as T;
		}
		case "apiBindStructure":
			state = "bound";
			return { slotsCreated: 98 } as T;
		case "apiPreviewSync": {
			// Mirror the server contract (autoChanges), which the client maps.
			const preview = syncPreview();
			return {
				format: preview.format,
				masterSource: preview.masterSource,
				fingerprint: preview.fingerprint,
				baseline: preview.baseline,
				autoChanges: preview.changes,
				conflicts: preview.conflicts,
				groups: preview.groups,
				warnings: preview.warnings,
			} as T;
		}
		case "apiAutoSync":
			return { status: "idle" } as T;
		case "apiApplySync":
			return {
				applied: syncPreview().changes.length,
				skipped: 0,
				fingerprint: "mock-fingerprint",
				baseline: "ok",
			} as T;
		default:
			return notImplemented(name);
	}
}
