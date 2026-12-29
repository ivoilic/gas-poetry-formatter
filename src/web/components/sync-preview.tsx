import { ArrowRight, Check, LoaderCircle, TriangleAlert } from "lucide-react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type { Slot, SyncPreview } from "@/lib/types";

type SyncPreviewProps = {
	preview: SyncPreview;
	resolutions: Record<string, string>;
	busy: boolean;
	onResolve: (groupKey: string, slotKey: string) => void;
	onApply: () => void;
	onClose: () => void;
};

export function SyncPreviewPanel({
	preview,
	resolutions,
	busy,
	onResolve,
	onApply,
	onClose,
}: SyncPreviewProps) {
	const unresolved = preview.conflicts.filter(
		(conflict) => !resolutions[conflict.groupKey],
	);
	const nothingToDo =
		preview.changes.length === 0 && preview.conflicts.length === 0;

	return (
		<Card size="sm">
			<CardHeader>
				<CardTitle className="flex items-center gap-2 text-sm">
					<ArrowRight data-icon="inline-start" aria-hidden />
					Format preview
				</CardTitle>
			</CardHeader>
			<CardContent className="flex max-h-64 flex-col gap-2 overflow-auto">
				{preview.warnings.map((warning) => (
					<Alert key={warning.code} className="px-2 py-1.5">
						<TriangleAlert aria-hidden />
						<AlertTitle className="text-xs">Heads up</AlertTitle>
						<AlertDescription className="text-xs">
							{warning.message}
						</AlertDescription>
					</Alert>
				))}

				{nothingToDo && !unresolved.length ? (
					<p className="text-xs text-muted-foreground">
						Everything is already formatted.
					</p>
				) : null}

				<div className="flex flex-col divide-y">
					{preview.changes.map((change) => (
						<div key={slotLabel(change.slot)} className="flex flex-col py-1">
							<span className="text-[10px] text-muted-foreground">
								{slotLabel(change.slot)} ← {slotLabel(change.winner)}
							</span>
							<span
								className="truncate text-xs text-muted-foreground line-through"
								title={change.current}
							>
								{change.current || "—"}
							</span>
							<span
								className="truncate text-xs font-medium"
								title={change.next}
							>
								{change.next || "—"}
							</span>
						</div>
					))}
				</div>

				{preview.conflicts.map((conflict) => (
					<fieldset key={conflict.groupKey} className="rounded-lg border p-1.5">
						<legend className="px-1 text-[10px] font-medium">
							Edited differently
						</legend>
						{conflict.values.map((value) => {
							const slot = slotKeyOf(value.slot);
							return (
								<label
									key={slot}
									className="flex cursor-pointer items-start gap-2 py-1 text-xs"
								>
									<input
										type="radio"
										name={`conflict-${conflict.groupKey}`}
										checked={resolutions[conflict.groupKey] === slot}
										onChange={() => onResolve(conflict.groupKey, slot)}
										className="mt-0.5 cursor-pointer"
									/>
									<span className="min-w-0">
										<Badge
											variant="outline"
											className="mr-1 h-4 px-1 text-[10px]"
										>
											{slotLabel(value.slot)}
										</Badge>
										<span className="break-words">{value.text || "—"}</span>
									</span>
								</label>
							);
						})}
					</fieldset>
				))}
			</CardContent>
			<CardFooter className="flex flex-wrap items-center gap-1.5 pt-1">
				<Button
					size="sm"
					disabled={
						busy ||
						unresolved.length > 0 ||
						(nothingToDo && !preview.changes.length)
					}
					onClick={onApply}
					aria-busy={busy}
				>
					{busy ? (
						<LoaderCircle
							data-icon="inline-start"
							className="animate-spin"
							aria-hidden
						/>
					) : (
						<Check data-icon="inline-start" aria-hidden />
					)}
					{busy
						? "Applying…"
						: preview.changes.length
							? `Apply ${preview.changes.length}`
							: "Apply"}
				</Button>
				<Button size="sm" variant="ghost" onClick={onClose} disabled={busy}>
					Close
				</Button>
				{unresolved.length ? (
					<span className="text-[10px] text-muted-foreground">
						Pick a version for each conflict.
					</span>
				) : null}
			</CardFooter>
		</Card>
	);
}

function slotLabel(slot: Slot) {
	return `Sonnet ${slot.sonnet} · Line ${slot.line}`;
}

function slotKeyOf(slot: Slot) {
	return `${slot.sonnet}:${slot.line}`;
}
