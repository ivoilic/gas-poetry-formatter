import { Link2, RefreshCw, ScanSearch, TriangleAlert } from "lucide-react";
import { useCallback, useEffect, useState } from "react";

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
import { api, usingMockServer } from "@/lib/gas-api";
import type {
	DocState,
	FormatId,
	MasterOrder,
	StanzaLayout,
	SyncPreview,
} from "@/lib/types";

export default function App() {
	const [doc, setDoc] = useState<DocState | null>(null);
	const [error, setError] = useState<string | null>(null);
	const [notice, setNotice] = useState<string | null>(null);
	const [busy, setBusy] = useState(false);
	const [busyLabel, setBusyLabel] = useState<string | null>(null);
	const [preview, setPreview] = useState<SyncPreview | null>(null);
	const [resolutions, setResolutions] = useState<Record<string, string>>({});

	const run = useCallback(
		async <T,>(label: string, action: () => Promise<T>): Promise<T | null> => {
			setBusy(true);
			setBusyLabel(label);
			setError(null);
			setNotice(null);
			try {
				return await action();
			} catch (err) {
				setError(err instanceof Error ? err.message : String(err));
				return null;
			} finally {
				setBusy(false);
				setBusyLabel(null);
			}
		},
		[],
	);

	const refresh = useCallback(async () => {
		const next = await run("Reading document…", () => api.getDocState());
		if (next) setDoc(next);
	}, [run]);

	useEffect(() => {
		// Initial read from the document; subsequent reads come from actions.
		// oxlint-disable-next-line react/set-state-in-effect
		void refresh();
	}, [refresh]);

	const createTemplate = async (
		format: FormatId,
		sonnets: number,
		options: { stanzas: StanzaLayout; master?: MasterOrder },
	) => {
		const result = await run("Creating template…", () =>
			api.createTemplate(format, sonnets, options),
		);
		if (result) {
			setPreview(null);
			setNotice(
				`Template created with ${result.slotsCreated} lines. Type your poem in place of the placeholders.`,
			);
			await refresh();
		}
	};

	const bind = async (format: FormatId, master: MasterOrder | null) => {
		const bound = await run("Confirming structure…", async () => {
			const detection = await api.detectStructure();
			return api.bindStructure(
				format,
				{
					sonnets: detection.previews.length,
					master,
				},
				detection.fingerprint,
			);
		});
		if (bound) {
			setNotice(`Structure confirmed: ${bound.slotsCreated} lines linked.`);
			await refresh();
		}
	};

	const openPreview = async () => {
		const next = await run("Checking linked lines…", () => api.previewSync());
		if (next) {
			setResolutions({});
			setPreview(next);
		}
	};

	const apply = async () => {
		if (!preview) return;
		const result = await run("Syncing linked lines…", () =>
			api.applySync(preview.fingerprint, resolutions),
		);
		if (result) {
			setPreview(null);
			setNotice(
				result.applied
					? `Synced ${result.applied} line${result.applied === 1 ? "" : "s"}.`
					: "Everything was already in sync.",
			);
			await refresh();
		}
	};

	const repair = async () => {
		const result = await run("Rebuilding structure…", () =>
			api.repairStructure(),
		);
		if (result) {
			setPreview(null);
			setNotice(`Rebuilt links for ${result.repaired} lines.`);
			await refresh();
		}
	};

	const resolve = (groupKey: string, slot: string) => {
		setResolutions((current) => ({ ...current, [groupKey]: slot }));
	};

	return (
		<main className="mx-auto flex min-h-svh w-full max-w-3xl flex-col gap-3 p-4 text-sm">
			{usingMockServer ? (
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
					onRefresh={() => void refresh()}
					onRepair={() => void repair()}
				/>
			) : null}

			{error ? (
				<Alert variant="destructive">
					<TriangleAlert aria-hidden />
					<AlertTitle>Something went wrong</AlertTitle>
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}

			{notice ? (
				<Alert>
					<Link2 aria-hidden />
					<AlertTitle>Done</AlertTitle>
					<AlertDescription>{notice}</AlertDescription>
				</Alert>
			) : null}

			<p className="min-h-4 text-xs text-muted-foreground" aria-live="polite">
				{busyLabel ?? ""}
			</p>

			{!doc && !error ? (
				<p className="text-sm text-muted-foreground">Reading document…</p>
			) : null}

			{doc?.state === "empty" ? (
				<TemplateChoices busy={busy} onCreate={createTemplate} />
			) : null}

			{doc?.state === "parsed" && doc.inferred && doc.previews ? (
				<StructureConfirm
					inferred={doc.inferred}
					previews={doc.previews}
					busy={busy}
					onConfirm={(format, master) => void bind(format, master)}
				/>
			) : null}

			{doc?.state === "unsupported" ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<ScanSearch data-icon="inline-start" aria-hidden />
							No sonnet structure found
						</CardTitle>
						<CardDescription>
							{doc.reason ??
								"Start each sonnet with a heading such as “Sonnet 1”, or keep exactly 14 non-empty lines per sonnet."}
						</CardDescription>
					</CardHeader>
					<CardContent className="flex gap-2">
						<Button
							variant="outline"
							onClick={() => void refresh()}
							disabled={busy}
						>
							<RefreshCw data-icon="inline-start" aria-hidden />
							Check again
						</Button>
					</CardContent>
				</Card>
			) : null}

			{doc?.state === "bound" || doc?.state === "drift" ? (
				<div className="flex flex-col gap-3">
					<StructureMap
						groups={doc.groups ?? []}
						sonnetCount={doc.sonnetCount ?? 0}
						format={doc.format ?? "crown"}
					/>
					<div className="flex flex-wrap items-center gap-2">
						<Button
							onClick={() => void openPreview()}
							disabled={busy || doc.state === "drift"}
						>
							<Link2 data-icon="inline-start" aria-hidden />
							Preview sync
						</Button>
						{doc.state === "drift" ? (
							<Button
								variant="outline"
								onClick={() => void repair()}
								disabled={busy}
							>
								<RefreshCw data-icon="inline-start" aria-hidden />
								Rebuild structure
							</Button>
						) : null}
					</div>
				</div>
			) : null}

			{preview ? (
				<SyncPreviewPanel
					preview={preview}
					resolutions={resolutions}
					busy={busy}
					onResolve={resolve}
					onApply={() => void apply()}
					onClose={() => setPreview(null)}
				/>
			) : null}
		</main>
	);
}
