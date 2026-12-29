import { useMachine } from "@xstate/react";
import {
	Link2,
	LoaderCircle,
	RefreshCw,
	ScanSearch,
	TriangleAlert,
} from "lucide-react";
import { useCallback, useMemo, useState } from "react";

import { DocHeader } from "@/components/doc-header";
import { StructureConfirm } from "@/components/structure-confirm";
import { StructureMap } from "@/components/structure-map";
import { SyncPreviewPanel } from "@/components/sync-preview";
import { TemplateChoices } from "@/components/template-choices";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import {
	busyLabelOf,
	createFormatterMachine,
	isBusy,
	stateKey,
} from "@/lib/formatter-machine";
import { api, usingMockServer } from "@/lib/gas-api";
import { useAutoSync } from "@/lib/use-auto-sync";

const hideMockBanner =
	typeof window !== "undefined" &&
	new URLSearchParams(window.location.search).get("banner") === "0";

export default function App() {
	const machine = useMemo(() => createFormatterMachine(api), []);
	const [snapshot, send] = useMachine(machine);
	const { doc, preview, resolutions, error, notice } = snapshot.context;
	const [autoNote, setAutoNote] = useState<string | null>(null);
	const [autoConflict, setAutoConflict] = useState(false);
	const [autoError, setAutoError] = useState<string | null>(null);

	const onAutoApplied = useCallback((count: number) => {
		setAutoNote(
			count === 1 ? "Auto-formatted 1 line." : `Auto-formatted ${count} lines.`,
		);
		setAutoError(null);
	}, []);
	const onAutoConflict = useCallback(() => {
		setAutoConflict(true);
		setAutoNote(null);
	}, []);
	const onAutoError = useCallback((message: string) => {
		setAutoError(message);
	}, []);

	const autoSync = useAutoSync({
		active: snapshot.matches({ bound: "idle" }) && !preview,
		onApplied: onAutoApplied,
		onConflict: onAutoConflict,
		onError: onAutoError,
	});

	const busy = isBusy(snapshot.value);
	const busyLabel = busyLabelOf(snapshot.value);
	const key = stateKey(snapshot.value);
	const failed = key === "failed";
	const boundView = key.startsWith("bound");
	const reviewing = key === "bound.reviewing" || key === "bound.applying";

	return (
		<main className="mx-auto flex min-h-svh w-full max-w-[320px] flex-col gap-2 p-3 text-sm">
			{usingMockServer && !hideMockBanner ? (
				<Alert>
					<TriangleAlert aria-hidden />
					<AlertTitle>Preview data</AlertTitle>
					<AlertDescription>
						Running without Apps Script. States can be selected with
						?mock=empty, parsed, bound, conflict, drift, or unsupported.
					</AlertDescription>
				</Alert>
			) : null}

			{doc ? (
				<DocHeader
					doc={doc}
					busy={busy}
					showNewPoem={
						!snapshot.matches("empty") && !snapshot.matches("newPoem")
					}
					onRefresh={() => send({ type: "REFRESH" })}
					onNewPoem={() => send({ type: "NEW_POEM" })}
				/>
			) : null}

			{failed && error ? (
				<Alert variant="destructive">
					<TriangleAlert aria-hidden />
					<AlertTitle>Something went wrong</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
					<div className="mt-2 flex gap-2">
						<Button
							size="sm"
							variant="outline"
							onClick={() => send({ type: "RETRY" })}
						>
							Try again
						</Button>
						{doc ? (
							<Button
								size="sm"
								variant="ghost"
								onClick={() => send({ type: "DISMISS_ERROR" })}
							>
								Dismiss
							</Button>
						) : null}
					</div>
				</Alert>
			) : null}

			{notice ? (
				<Alert>
					<Link2 aria-hidden />
					<AlertTitle>Done</AlertTitle>
					<AlertDescription>{notice}</AlertDescription>
				</Alert>
			) : null}

			{snapshot.matches("bound") ? (
				<div className="flex flex-col gap-1">
					<div className="flex items-center gap-2">
						<Button
							size="lg"
							className="flex-1 text-sm"
							onClick={() => send({ type: "PREVIEW" })}
							disabled={busy}
							aria-busy={busy}
						>
							{busy ? (
								<LoaderCircle
									data-icon="inline-start"
									className="animate-spin"
									aria-hidden
								/>
							) : null}
							Format
						</Button>
						<label className="flex cursor-pointer items-center gap-1 whitespace-nowrap text-xs">
							<input
								type="checkbox"
								checked={autoSync.enabled}
								onChange={(event) => autoSync.setEnabled(event.target.checked)}
								className="cursor-pointer"
							/>
							Auto Format
						</label>
					</div>
					{autoNote ? (
						<p className="text-[10px] text-muted-foreground">{autoNote}</p>
					) : null}
				</div>
			) : null}

			{autoConflict && !preview ? (
				<Alert variant="destructive">
					<TriangleAlert aria-hidden />
					<AlertTitle className="text-xs">Conflicting edits found</AlertTitle>
					<AlertDescription className="text-xs">
						Two copies of a linked line were edited differently, so Auto Format
						stopped.
						<Button
							size="sm"
							variant="outline"
							className="mt-1 h-7 px-2 text-xs"
							onClick={() => {
								setAutoConflict(false);
								send({ type: "PREVIEW" });
							}}
						>
							Review conflicts
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{autoError ? (
				<Alert>
					<TriangleAlert aria-hidden />
					<AlertTitle className="text-xs">Auto Format paused</AlertTitle>
					<AlertDescription className="text-xs">
						{autoError}
						<Button
							size="sm"
							variant="outline"
							className="mt-1 h-7 px-2 text-xs"
							onClick={() => {
								setAutoError(null);
								send({ type: "REFRESH" });
							}}
						>
							Refresh
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			<p className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
				{failed ? "" : (busyLabel ?? "")}
			</p>

			{snapshot.matches("loading") && !doc ? (
				<p className="text-sm text-muted-foreground">Reading document…</p>
			) : null}

			{snapshot.matches("empty") || snapshot.matches("newPoem") ? (
				<TemplateChoices
					busy={busy}
					replace={snapshot.matches("newPoem")}
					onCancel={() => send({ type: "CANCEL_NEW_POEM" })}
					onCreate={(format, sonnets, options) =>
						send({ type: "CREATE_TEMPLATE", format, sonnets, options })
					}
				/>
			) : null}

			{snapshot.matches("parsed") && doc?.inferred && doc.previews ? (
				<StructureConfirm
					inferred={doc.inferred}
					previews={doc.previews}
					busy={busy}
					onConfirm={(format, master) =>
						send({ type: "CONFIRM_STRUCTURE", format, master })
					}
				/>
			) : null}

			{snapshot.matches("unsupported") ? (
				<Card size="sm">
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<ScanSearch data-icon="inline-start" aria-hidden />
							No sonnet structure found
						</CardTitle>
						<CardDescription>
							{doc?.reason ??
								"Start each sonnet with a heading such as “Sonnet 1”, or keep exactly 14 non-empty lines per sonnet."}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex gap-2">
						<Button
							variant="outline"
							onClick={() => send({ type: "REFRESH" })}
							disabled={busy}
						>
							<RefreshCw data-icon="inline-start" aria-hidden />
							Check again
						</Button>
					</CardContent>
				</Card>
			) : null}

			{boundView ? (
				<StructureMap
					groups={doc?.groups ?? []}
					sonnetCount={doc?.sonnetCount ?? 0}
					format={doc?.format ?? "crown"}
					counts={doc?.lineCounts}
				/>
			) : null}

			{snapshot.matches("drift") ? (
				<Alert>
					<TriangleAlert aria-hidden />
					<AlertTitle className="text-xs">Structure changed</AlertTitle>
					<AlertDescription className="text-xs">
						{doc?.reason ??
							"Each sonnet needs exactly 14 non-empty lines. Restore the missing lines, or use New poem to start over."}
						<Button
							size="sm"
							variant="outline"
							className="mt-1 ml-0 flex h-7 px-2 text-xs"
							onClick={() => send({ type: "REFRESH" })}
							disabled={busy}
						>
							<RefreshCw data-icon="inline-start" aria-hidden />
							Check again
						</Button>
					</AlertDescription>
				</Alert>
			) : null}

			{preview && reviewing ? (
				<SyncPreviewPanel
					preview={preview}
					resolutions={resolutions}
					busy={busy}
					onResolve={(groupKey, slot) =>
						send({ type: "RESOLVE", groupKey, slot })
					}
					onApply={() => send({ type: "APPLY" })}
					onClose={() => send({ type: "CLOSE_PREVIEW" })}
				/>
			) : null}
		</main>
	);
}
