import { Link2 } from "lucide-react";

import { Badge } from "@/components/ui/badge";
import type { Slot } from "@/lib/types";

type LinkGroup = { key: string; members: Slot[] };

const linesPerSonnet = 14;

type StructureMapProps = {
	groups: LinkGroup[];
	sonnetCount: number;
	format: "crown" | "heroic";
};

export function StructureMap({
	groups,
	sonnetCount,
	format,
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
			cells.push(
				<span
					key={line}
					title={
						group
							? `Linked with ${group.members
									.filter(
										(member) =>
											member.sonnet !== sonnet || member.line !== line,
									)
									.map(
										(member) => `sonnet ${member.sonnet} line ${member.line}`,
									)
									.join(", ")}`
							: undefined
					}
					className={
						group
							? "inline-flex size-3.5 items-center justify-center rounded-sm border border-primary/60 bg-primary/15"
							: "inline-flex size-3.5 items-center justify-center rounded-sm border border-border/60 bg-muted/40"
					}
				/>,
			);
		}
		rows.push(
			<div key={sonnet} className="flex items-center gap-2">
				<span className="w-12 shrink-0 text-right text-xs text-muted-foreground">
					{format === "heroic" && sonnet === sonnetCount
						? `#${sonnet} master`
						: `#${sonnet}`}
				</span>
				<div className="flex gap-0.5">{cells}</div>
			</div>,
		);
	}

	return (
		<section className="flex flex-col gap-2">
			<div className="flex items-center justify-between gap-2">
				<h2 className="text-sm font-medium">Linked lines</h2>
				<Badge variant="outline" className="gap-1">
					<Link2 data-icon="inline-start" aria-hidden />
					{breadth(bySlot)} linked
				</Badge>
			</div>
			<div className="rounded-lg border bg-card p-2">
				<div className="flex flex-col gap-1">{rows}</div>
				<p className="mt-2 text-xs text-muted-foreground">
					Filled squares are linked. Every copy stays editable — syncing copies
					the text you changed to the other copies.
				</p>
			</div>
		</section>
	);
}

function key(slot: Slot) {
	return `${slot.sonnet}:${slot.line}`;
}

function breadth(bySlot: Map<string, LinkGroup>) {
	return bySlot.size;
}
