import { Link2 } from "lucide-react";
import { useState } from "react";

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

/**
 * A stable, well-separated hue per link group (golden-angle stepping), so the
 * same line in different sonnets shares one colour and nothing else does.
 */
function groupColor(index: number) {
	const hue = Math.round((index * 137.508) % 360);
	return {
		backgroundColor: `hsl(${hue} 78% 88%)`,
		borderColor: `hsl(${hue} 55% 55%)`,
	};
}

export function StructureMap({
	groups,
	sonnetCount,
	format,
	counts,
}: StructureMapProps) {
	const [activeGroup, setActiveGroup] = useState<string | null>(null);

	const bySlot = new Map<string, LinkGroup>();
	const groupIndex = new Map<string, number>();
	for (let i = 0; i < groups.length; i++) {
		groupIndex.set(groups[i].key, i);
		for (const member of groups[i].members) {
			bySlot.set(key(member), groups[i]);
		}
	}

	const rows = [];
	for (let sonnet = 1; sonnet <= sonnetCount; sonnet++) {
		const cells = [];
		for (let line = 1; line <= linesPerSonnet; line++) {
			const group = bySlot.get(key({ sonnet, line }));
			const count = counts?.[sonnet - 1]?.[line - 1] ?? 0;
			const isActive = group && group.key === activeGroup;
			const isDimmed = group && activeGroup !== null && !isActive;
			const partners = group
				? group.members
						.filter(
							(member) => member.sonnet !== sonnet || member.line !== line,
						)
						.map((member) => `sonnet ${member.sonnet} line ${member.line}`)
						.join(", ")
				: "";
			cells.push(
				<span
					key={line}
					title={
						group
							? `Linked with ${partners}. ${count} characters`
							: `${count} characters`
					}
					onMouseEnter={group ? () => setActiveGroup(group.key) : undefined}
					onMouseLeave={group ? () => setActiveGroup(null) : undefined}
					style={group ? groupColor(groupIndex.get(group.key) ?? 0) : undefined}
					className={[
						"inline-flex h-3.5 w-3.5 items-center justify-center rounded-[2px] border text-[7px] leading-none tabular-nums transition-opacity",
						group ? "text-foreground" : "border-border/60 bg-muted/40",
						isActive ? "ring-2 ring-foreground/50 ring-offset-1" : "",
						isDimmed ? "opacity-35" : "",
					].join(" ")}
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
					Each box shows the line&apos;s character count. Linked lines share a
					colour; hover one to highlight its partners.
				</p>
			</div>
		</section>
	);
}

function key(slot: Slot) {
	return `${slot.sonnet}:${slot.line}`;
}
