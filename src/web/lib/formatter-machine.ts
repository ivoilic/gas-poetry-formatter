import { assign, createMachine, fromPromise } from "xstate";

import type {
	ApplyResult,
	DocState,
	FormatId,
	MasterOrder,
	StanzaLayout,
	StructureDetection,
	SyncPreview,
} from "./types";

/**
 * Side effects the machine is allowed to perform. In the app this is the
 * typed google.script.run client; in tests it is a fake.
 */
export type FormatterApi = {
	getDocState: () => Promise<DocState>;
	createTemplate: (
		format: FormatId,
		sonnets: number,
		options: { stanzas: StanzaLayout; master?: MasterOrder },
		replaceExisting: boolean,
	) => Promise<{ slotsCreated: number }>;
	detectStructure: () => Promise<StructureDetection>;
	bindStructure: (
		format: FormatId,
		options: { sonnets: number; master: MasterOrder | null },
		fingerprint: string,
	) => Promise<{ slotsCreated: number }>;
	previewSync: () => Promise<SyncPreview>;
	applySync: (
		fingerprint: string,
		resolutions: Record<string, string>,
	) => Promise<ApplyResult>;
	repairStructure: () => Promise<{ repaired: number }>;
};

type TemplateDraft = {
	kind: "template";
	format: FormatId;
	sonnets: number;
	options: { stanzas: StanzaLayout; master?: MasterOrder };
	replaceExisting: boolean;
};

type BindDraft = {
	kind: "bind";
	format: FormatId;
	master: MasterOrder | null;
};

type Draft = TemplateDraft | BindDraft | null;

export type FormatterContext = {
	doc: DocState | null;
	draft: Draft;
	preview: SyncPreview | null;
	resolutions: Record<string, string>;
	error: string | null;
	notice: string | null;
};

export type FormatterEvent =
	| { type: "REFRESH" }
	| { type: "NEW_POEM" }
	| { type: "CANCEL_NEW_POEM" }
	| { type: "RETRY" }
	| { type: "DISMISS_ERROR" }
	| {
			type: "CREATE_TEMPLATE";
			format: FormatId;
			sonnets: number;
			options: { stanzas: StanzaLayout; master?: MasterOrder };
	  }
	| { type: "CONFIRM_STRUCTURE"; format: FormatId; master: MasterOrder | null }
	| { type: "PREVIEW" }
	| { type: "RESOLVE"; groupKey: string; slot: string }
	| { type: "CLOSE_PREVIEW" }
	| { type: "APPLY" }
	| { type: "REPAIR" };

const initialContext: FormatterContext = {
	doc: null,
	draft: null,
	preview: null,
	resolutions: {},
	error: null,
	notice: null,
};

export function createFormatterMachine(dependency: FormatterApi) {
	return createMachine({
		id: "formatter",
		types: {} as {
			context: FormatterContext;
			events: FormatterEvent;
		},
		initial: "loading",
		context: initialContext,
		states: {
			loading: {
				entry: assign({ error: null }),
				invoke: {
					id: "loadDoc",
					src: fromPromise(() => dependency.getDocState()),
					onDone: {
						target: "routing",
						actions: assign({
							doc: ({ event }) => event.output,
						}),
					},
					onError: {
						target: "failed",
						actions: assign({
							error: ({ event }) => messageOf(event.error),
						}),
					},
				},
			},

			// Transient state: pick a view from the document's reported state.
			routing: {
				always: [
					{
						guard: ({ context }) => context.doc?.state === "empty",
						target: "empty",
					},
					{
						guard: ({ context }) => context.doc?.state === "parsed",
						target: "parsed",
					},
					{
						guard: ({ context }) => context.doc?.state === "bound",
						target: "bound",
					},
					{
						guard: ({ context }) => context.doc?.state === "drift",
						target: "drift",
					},
					{ target: "unsupported" },
				],
			},

			empty: {
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
					CREATE_TEMPLATE: {
						target: "creatingTemplate",
						actions: assign({
							notice: null,
							draft: ({ event }) => ({
								kind: "template" as const,
								format: event.format,
								sonnets: event.sonnets,
								options: event.options,
								replaceExisting: false,
							}),
						}),
					},
				},
			},

			creatingTemplate: {
				invoke: {
					src: fromPromise(({ input }: { input: TemplateDraft }) =>
						dependency.createTemplate(
							input.format,
							input.sonnets,
							input.options,
							input.replaceExisting,
						),
					),
					input: ({ context }) => context.draft as TemplateDraft,
					onDone: {
						target: "loading",
						actions: assign({
							notice: ({ event }) =>
								`Template created with ${event.output.slotsCreated} lines. Type your poem in place of the placeholders.`,
						}),
					},
					onError: {
						target: "failed",
						actions: assign({
							error: ({ event }) => messageOf(event.error),
						}),
					},
				},
			},

			parsed: {
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
					CONFIRM_STRUCTURE: {
						target: "binding",
						actions: assign({
							notice: null,
							draft: ({ event }) => ({
								kind: "bind" as const,
								format: event.format,
								master: event.master,
							}),
						}),
					},
				},
			},

			binding: {
				invoke: {
					src: fromPromise(async ({ input }: { input: BindDraft }) => {
						const detection = await dependency.detectStructure();
						return dependency.bindStructure(
							input.format,
							{
								sonnets: detection.previews.length,
								master: input.master,
							},
							detection.fingerprint,
						);
					}),
					input: ({ context }) => context.draft as BindDraft,
					onDone: {
						target: "loading",
						actions: assign({
							notice: ({ event }) =>
								`Structure confirmed: ${event.output.slotsCreated} lines linked.`,
						}),
					},
					onError: {
						target: "failed",
						actions: assign({
							error: ({ event }) => messageOf(event.error),
						}),
					},
				},
			},

			bound: {
				initial: "idle",
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
				},
				states: {
					idle: {
						on: {
							PREVIEW: {
								target: "previewing",
								actions: assign({
									notice: null,
									preview: null,
									resolutions: {},
								}),
							},
						},
					},
					previewing: {
						invoke: {
							src: fromPromise(() => dependency.previewSync()),
							onDone: {
								target: "reviewing",
								actions: assign({
									preview: ({ event }) => event.output,
								}),
							},
							onError: {
								target: "#formatter.failed",
								actions: assign({
									error: ({ event }) => messageOf(event.error),
								}),
							},
						},
					},
					reviewing: {
						on: {
							RESOLVE: {
								actions: assign({
									resolutions: ({ context, event }) => ({
										...context.resolutions,
										[event.groupKey]: event.slot,
									}),
								}),
							},
							CLOSE_PREVIEW: {
								target: "idle",
								actions: assign({
									preview: null,
									resolutions: {},
								}),
							},
							APPLY: { target: "applying" },
						},
					},
					applying: {
						invoke: {
							src: fromPromise(
								({
									input,
								}: {
									input: {
										fingerprint: string;
										resolutions: Record<string, string>;
									};
								}) =>
									dependency.applySync(input.fingerprint, input.resolutions),
							),
							input: ({ context }) => ({
								fingerprint: context.preview?.fingerprint ?? "",
								resolutions: context.resolutions,
							}),
							onDone: {
								target: "#formatter.loading",
								actions: assign({
									preview: null,
									resolutions: {},
									notice: ({ event }) =>
										event.output.applied
											? `Synced ${event.output.applied} line${
													event.output.applied === 1 ? "" : "s"
												}.`
											: "Everything was already in sync.",
								}),
							},
							onError: {
								target: "#formatter.failed",
								actions: assign({
									error: ({ event }) => messageOf(event.error),
								}),
							},
						},
					},
				},
			},

			drift: {
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
					REPAIR: {
						target: "repairing",
						actions: assign({ notice: null }),
					},
				},
			},

			repairing: {
				invoke: {
					src: fromPromise(() => dependency.repairStructure()),
					onDone: {
						target: "loading",
						actions: assign({
							notice: ({ event }) =>
								`Rebuilt links for ${event.output.repaired} lines.`,
						}),
					},
					onError: {
						target: "failed",
						actions: assign({
							error: ({ event }) => messageOf(event.error),
						}),
					},
				},
			},

			unsupported: {
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
				},
			},

			// Starting over in the same document: choose a format, then replace.
			newPoem: {
				on: {
					REFRESH: { target: "loading", actions: assign({ notice: null }) },
					CANCEL_NEW_POEM: { target: "routing" },
					CREATE_TEMPLATE: {
						target: "creatingTemplate",
						actions: assign({
							notice: null,
							draft: ({ event }) => ({
								kind: "template" as const,
								format: event.format,
								sonnets: event.sonnets,
								options: event.options,
								replaceExisting: true,
							}),
						}),
					},
				},
			},

			failed: {
				on: {
					RETRY: { target: "loading", actions: assign({ notice: null }) },
					NEW_POEM: { target: "newPoem", actions: assign({ notice: null }) },
					DISMISS_ERROR: [
						{
							guard: ({ context }) => context.doc !== null,
							target: "routing",
						},
						{ target: "loading" },
					],
				},
			},
		},
	});
}

/** Label for the in-flight operation shown under the header. */
export function busyLabelOf(value: unknown): string | null {
	const key = stateKey(value);
	const labels: Record<string, string> = {
		loading: "Reading document…",
		creatingTemplate: "Creating template…",
		binding: "Confirming structure…",
		repairing: "Rebuilding structure…",
		"bound.previewing": "Checking linked lines…",
		"bound.applying": "Syncing linked lines…",
	};
	return labels[key] ?? null;
}

/** True while a server call is in flight (including the initial load). */
export function isBusy(value: unknown): boolean {
	const key = stateKey(value);
	return [
		"loading",
		"creatingTemplate",
		"binding",
		"repairing",
		"bound.previewing",
		"bound.applying",
	].includes(key);
}

export function stateKey(value: unknown): string {
	if (typeof value === "string") return value;
	if (value && typeof value === "object") {
		const entries = Object.entries(value);
		if (entries.length === 1) {
			const [parent, child] = entries[0];
			if (typeof child === "string") return `${parent}.${child}`;
		}
	}
	return "";
}

function messageOf(error: unknown): string {
	if (error instanceof Error) return error.message;
	if (typeof error === "string") return error;
	return "Something went wrong.";
}
