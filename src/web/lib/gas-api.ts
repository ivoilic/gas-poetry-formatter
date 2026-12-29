import { mockCall } from "./mock-server";
import type {
	ApplyResult,
	AutoSyncResult,
	DocState,
	FormatId,
	MasterOrder,
	StanzaLayout,
	StructureDetection,
	SyncPreview,
} from "./types";

type ApiErrorBody = { code: string; message: string };
type ApiResult<T> = { ok: true; data: T } | { ok: false; error: ApiErrorBody };

export class ApiError extends Error {
	readonly code: string;

	constructor(code: string, message: string) {
		super(message);
		this.name = "ApiError";
		this.code = code;
	}
}

export const usingMockServer = typeof google === "undefined";

function unwrap<T>(result: ApiResult<T> | undefined): T {
	if (result && result.ok) return result.data;
	throw new ApiError(
		result?.error?.code ?? "INTERNAL",
		result?.error?.message ?? "The server returned no response.",
	);
}

async function call<T>(name: string, ...args: unknown[]): Promise<T> {
	if (usingMockServer) return mockCall<T>(name, args);
	return new Promise<T>((resolve, reject) => {
		const runner = google.script.run
			.withSuccessHandler((result: unknown) => {
				try {
					resolve(unwrap(result as ApiResult<T>));
				} catch (error) {
					reject(error);
				}
			})
			.withFailureHandler((error: Error) => {
				reject(new ApiError("CLIENT", error.message));
			});
		const fn = runner[name as keyof typeof runner];
		if (typeof fn !== "function") {
			reject(new ApiError("CLIENT", `Unknown server function "${name}".`));
			return;
		}
		(fn as (...callArgs: unknown[]) => void).apply(runner, args);
	});
}

export const api = {
	getDocState: () => call<DocState>("apiGetDocState"),
	detectStructure: () => call<StructureDetection>("apiDetectStructure"),
	bindStructure: (
		format: FormatId,
		options: {
			sonnets: number;
			master?: MasterOrder | null;
			stanzas?: StanzaLayout;
		},
		fingerprint: string,
	) =>
		call<{ slotsCreated: number }>(
			"apiBindStructure",
			format,
			options,
			fingerprint,
		),
	createTemplate: (
		format: FormatId,
		sonnets: number,
		options: { stanzas: StanzaLayout; master?: MasterOrder },
	) =>
		call<{ slotsCreated: number }>(
			"apiCreateTemplate",
			format,
			sonnets,
			options,
		),
	previewSync: () =>
		call<{
			autoChanges: SyncPreview["changes"];
			conflicts: SyncPreview["conflicts"];
			groups: SyncPreview["groups"];
			warnings: SyncPreview["warnings"];
			fingerprint: string;
			baseline: SyncPreview["baseline"];
			format: FormatId;
			masterSource: MasterOrder | null;
		}>("apiPreviewSync").then((raw): SyncPreview => ({
			format: raw.format,
			masterSource: raw.masterSource,
			fingerprint: raw.fingerprint,
			baseline: raw.baseline,
			changes: raw.autoChanges,
			conflicts: raw.conflicts,
			groups: raw.groups,
			warnings: raw.warnings,
		})),
	autoSync: (commitFingerprint: string) =>
		call<AutoSyncResult>("apiAutoSync", commitFingerprint),
	applySync: (fingerprint: string, resolutions: Record<string, string>) =>
		call<ApplyResult>("apiApplySync", fingerprint, resolutions),
	repairStructure: () => call<{ repaired: number }>("apiRepairStructure"),
};
