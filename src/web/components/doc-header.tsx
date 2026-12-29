import { ExternalLink, RefreshCw, Sparkles } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import type { DocState } from "@/lib/types";

const stateLabels: Record<DocState["state"], string> = {
	empty: "Empty document",
	parsed: "Structure found",
	bound: "Ready to sync",
	drift: "Structure changed",
	unsupported: "Not supported",
};

type DocHeaderProps = {
	doc: DocState;
	busy: boolean;
	onRefresh: () => void;
	onRepair: () => void;
};

export function DocHeader({ doc, busy, onRefresh, onRepair }: DocHeaderProps) {
	const summary =
		doc.sonnetCount !== undefined && doc.lineCount !== undefined
			? `${doc.sonnetCount} sonnets · ${doc.lineCount} lines`
			: null;
	const copyUrl = `${doc.url.replace(/\/edit.*$/, "")}/copy`;

	return (
		<header className="flex flex-col gap-2 border-b pb-3">
			<div className="flex items-start justify-between gap-3">
				<div className="min-w-0">
					<h1 className="truncate text-base font-semibold">
						<a
							href={doc.url}
							target="_blank"
							rel="noreferrer"
							className="inline-flex items-center gap-1 hover:underline"
						>
							{doc.title}
							<ExternalLink data-icon="inline-end" aria-hidden />
						</a>
					</h1>
					<p className="text-xs text-muted-foreground">
						{summary ?? "Poetry Formatter"}
					</p>
				</div>
				<Badge
					variant={doc.state === "drift" ? "destructive" : "secondary"}
					className="shrink-0"
				>
					{stateLabels[doc.state]}
				</Badge>
			</div>
			<div className="flex flex-wrap items-center gap-2">
				<Button size="sm" variant="outline" onClick={onRefresh} disabled={busy}>
					<RefreshCw data-icon="inline-start" aria-hidden />
					Refresh
				</Button>
				{doc.state === "drift" ? (
					<Button size="sm" onClick={onRepair} disabled={busy}>
						Rebuild structure
					</Button>
				) : null}
				<Button
					size="sm"
					variant="ghost"
					onClick={() => window.open(copyUrl, "_blank")}
				>
					<Sparkles data-icon="inline-start" aria-hidden />
					New poem
				</Button>
			</div>
		</header>
	);
}
