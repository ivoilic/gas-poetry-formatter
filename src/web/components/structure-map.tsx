import { Link2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Slot } from "@/lib/types";

const linesPerSonnet = 14;

type LinkGroup = { key: string; members: Slot[] };

type StructureMapProps = {
	groups: LinkGroup[];
	sonnetCount: number;
	format: "crown" | "heroic";
	counts?: number[][];
};

export function StructureMap({
	groups,
	sonnetCount,
	format,
	counts,
}: StructureMapProps) {
	const bySlot = new Map<string, LinkGroup>();
	for (const group of groups) {
		for (const member of group.members) {
			bySlot.set(key(member), group);
		}
	}

	const rows = [];
	for (let sonnet = 1; sonnet <= sonnetCount; sonnet++) {
		const cells = [];
		for (let line = 1; line <= linesPerSonnet; line++) {
			const group = bySlot.get(key({ sonnet, line }));
			const count = counts?.[sonnet - 1]?.[line - 1] ?? 0;
			cells.push(
				<span
					key={line}
					title={
						(group
							? `Linked with ${group.members
									.filter(
										(member) =>
											member.sonnet !== sonnet || member.line !== line,
									)
									.map(
										(member) => `sonnet ${member.sonnet} line ${member.line}`,
									)
									.join(", ")}. `
							: "") + `${count} characters`
					}
					className={
						group
							? "inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border border-primary/60 bg-primary/15 text-[7px] leading-none tabular-nums"
							: "inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border border-border/60 bg-muted/40 text-[7px] leading-none tabular-nums"
					}
				>
					{count}
				</span>,
			);
		}
		const isMaster = format === "heroic" && sonnet === sonnetCount;
		rows.push(
			<div key={sonnet} className="flex items-center gap-1.5">
				<span
					className="w-6 shrink-0 text-right text-[9px] leading-none text-muted-foreground"
					title={isMaster ? "master sonnet" : undefined}
				>
					{isMaster ? `${sonnet}*` : `#${sonnet}`}
				</span>
				<div className="flex gap-px">{cells}</div>
			</div>,
		);
	}

	return (
		<section className="flex flex-col gap-1.5">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-xs font-medium">Linked lines</h2>
				<Badge variant="outline" className="h-5 gap-1 px-1.5 text-[10px]">
					<Link2 data-icon="inline-start" aria-hidden />
					{bySlot.size}
				</Badge>
			</div>
			<div className="rounded-lg border bg-card p-1.5">
				<div className="flex flex-col gap-1">{rows}</div>
				<p className="mt-1.5 text-[10px] leading-tight text-muted-foreground">
					Filled squares are linked. Every copy stays editable; syncing copies
					your change to the others.
				</p>
			</div>
		</section>
	);
}

function key(slot: Slot) {
	return `${slot.sonnet}:${slot.line}`;
}
