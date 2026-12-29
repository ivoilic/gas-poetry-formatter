export type FormatId = "crown" | "heroic";
export type MasterOrder = "last" | "first";
export type StanzaLayout = "4/4/4/2" | "8/6" | "4/4/3/3" | "none";

export type Slot = { sonnet: number; line: number };

export type StructureState =
	| "empty"
	| "parsed"
	| "bound"
	| "drift"
	| "unsupported";

export type FormatOption = {
	format: FormatId;
	master: MasterOrder | null;
	sonnets: number;
	label?: string;
};

export type SonnetPreview = {
	sonnet: number;
	firstLine: string;
	lastLine: string;
};

export type DocState = {
	title: string;
	url: string;
	state: StructureState;
	format?: FormatId;
	masterSource?: MasterOrder | null;
	sonnetCount?: number;
	lineCount?: number;
	reason?: string;
	inferred?: FormatOption & { alternatives: FormatOption[] };
	previews?: SonnetPreview[];
	groups?: Array<{ key: string; members: Slot[] }>;
	lineCounts?: number[][];
};

export type StructureDetection = {
	state: string;
	title: string;
	url: string;
	inferred: FormatOption & { alternatives: FormatOption[] };
	previews: SonnetPreview[];
	fingerprint: string;
	bound: boolean;
};

export type GroupStatus = "in-sync" | "will-sync" | "conflict";

export type Group = {
	key: string;
	members: Slot[];
	status: GroupStatus;
};

export type SyncChange = {
	slot: Slot;
	winner: Slot;
	current: string;
	next: string;
};

export type SyncConflict = {
	groupKey: string;
	values: Array<{ slot: Slot; text: string }>;
};

export type SyncWarning = { code: string; message: string };

export type SyncPreview = {
	format: FormatId;
	masterSource: MasterOrder | null;
	fingerprint: string;
	baseline: "ok" | "initialized";
	changes: SyncChange[];
	conflicts: SyncConflict[];
	groups: Group[];
	warnings: SyncWarning[];
};

export type ApplyResult = {
	applied: number;
	skipped: number;
	fingerprint: string;
	baseline: string;
};

export type AutoSyncResult =
	| { status: "idle" }
	| { status: "pending"; fingerprint: string; changes: number }
	| { status: "applied"; applied: number }
	| { status: "conflicts"; conflicts: number }
	| { status: "incomplete" };

export type TemplateOptions = {
	stanzas?: StanzaLayout;
	master?: MasterOrder;
};
