import { FileText, RefreshCw } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DocState } from "@/lib/types";

const stateLabels: Record<DocState["state"], string> = {
	empty: "Empty",
	parsed: "Found",
	bound: "Ready",
	drift: "Changed",
	unsupported: "Unsupported",
};

type DocHeaderProps = {
	doc: DocState;
	busy: boolean;
	showNewPoem: boolean;
	onRefresh: () => void;
	onRepair: () => void;
	onNewPoem: () => void;
};

export function DocHeader({
	doc,
	busy,
	showNewPoem,
	onRefresh,
	onRepair,
	onNewPoem,
}: DocHeaderProps) {
	const summary =
		doc.sonnetCount !== undefined && doc.lineCount !== undefined
			? `${doc.sonnetCount} sonnets · ${doc.lineCount} lines`
			: null;

	return (
		<header className="flex flex-col gap-1.5 border-b pb-2">
			<div className="flex items-center justify-between gap-2">
				<p className="text-[10px] text-muted-foreground">
					{summary ?? "Poetry Formatter"}
				</p>
				<Badge
					variant={doc.state === "drift" ? "destructive" : "secondary"}
					className="h-5 shrink-0 px-1.5 text-[10px]"
				>
					{stateLabels[doc.state]}
				</Badge>
			</div>
			<div className="flex flex-wrap items-center gap-1">
				<Button
					size="sm"
					variant="outline"
					className="h-7 px-2 text-xs"
					onClick={onRefresh}
					disabled={busy}
				>
					<RefreshCw data-icon="inline-start" aria-hidden />
					Refresh
				</Button>
				{doc.state === "drift" ? (
					<Button
						size="sm"
						className="h-7 px-2 text-xs"
						onClick={onRepair}
						disabled={busy}
					>
						Rebuild
					</Button>
				) : null}
				{showNewPoem ? (
					<Button
						size="sm"
						variant="ghost"
						className="h-7 px-2 text-xs"
						onClick={onNewPoem}
						disabled={busy}
					>
						<FileText data-icon="inline-start" aria-hidden />
						New poem
					</Button>
				) : null}
			</div>
		</header>
	);
}
