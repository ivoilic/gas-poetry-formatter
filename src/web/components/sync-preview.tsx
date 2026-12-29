import { ArrowRight, Check, TriangleAlert } from "lucide-react";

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
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<ArrowRight data-icon="inline-start" aria-hidden />
					Sync preview
				</CardTitle>
			</CardHeader>
			<CardContent className="flex max-h-72 flex-col gap-3 overflow-auto">
				{preview.warnings.map((warning) => (
					<Alert key={warning.code}>
						<TriangleAlert aria-hidden />
						<AlertTitle>Heads up</AlertTitle>
						<AlertDescription>{warning.message}</AlertDescription>
					</Alert>
				))}

				{nothingToDo && !unresolved.length ? (
					<p className="text-sm text-muted-foreground">
						Everything is in sync.
					</p>
				) : null}

				{preview.changes.length ? (
					<table className="w-full text-left text-xs">
						<thead>
							<tr className="text-muted-foreground">
								<th className="py-1 font-medium">Line</th>
								<th className="py-1 font-medium">Current</th>
								<th className="py-1 font-medium">After sync</th>
							</tr>
						</thead>
						<tbody>
							{preview.changes.map((change) => (
								<tr key={slotLabel(change.slot)} className="border-t align-top">
									<td className="py-1 pr-2 whitespace-nowrap text-muted-foreground">
										{slotLabel(change.slot)}
										<span className="ml-1 text-muted-foreground/70">
											← {slotLabel(change.winner)}
										</span>
									</td>
									<td className="max-w-48 truncate py-1 pr-2">
										{change.current || "—"}
									</td>
									<td className="max-w-48 truncate py-1 font-medium">
										{change.next || "—"}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				) : null}

				{preview.conflicts.map((conflict) => (
					<fieldset key={conflict.groupKey} className="rounded-lg border p-2">
						<legend className="px-1 text-xs font-medium">
							Edited differently
						</legend>
						{conflict.values.map((value) => {
							const slot = slotKeyOf(value.slot);
							return (
								<label
									key={slot}
									className="flex items-start gap-2 py-1 text-sm"
								>
									<input
										type="radio"
										name={`conflict-${conflict.groupKey}`}
										checked={resolutions[conflict.groupKey] === slot}
										onChange={() => onResolve(conflict.groupKey, slot)}
										className="mt-1"
									/>
									<span>
										<Badge variant="outline" className="mr-2">
											{slotLabel(value.slot)}
										</Badge>
										{value.text || "—"}
									</span>
								</label>
							);
						})}
					</fieldset>
				))}
			</CardContent>
			<CardFooter className="flex flex-wrap items-center gap-2">
				<Button
					disabled={
						busy ||
						unresolved.length > 0 ||
						(nothingToDo && !preview.changes.length)
					}
					onClick={onApply}
				>
					<Check data-icon="inline-start" aria-hidden />
					{preview.changes.length
						? `Apply ${preview.changes.length} change${
								preview.changes.length === 1 ? "" : "s"
							}`
						: "Apply"}
				</Button>
				<Button variant="ghost" onClick={onClose} disabled={busy}>
					Close preview
				</Button>
				{unresolved.length ? (
					<span className="text-xs text-muted-foreground">
						Choose which version to keep for each conflict.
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
