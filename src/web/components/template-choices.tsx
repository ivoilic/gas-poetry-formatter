import { Crown, FileText, TriangleAlert } from "lucide-react";
import { useState } from "react";

import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import type { FormatId, MasterOrder, StanzaLayout } from "@/lib/types";

const layoutOptions: Array<{ value: StanzaLayout; label: string }> = [
	{ value: "4/4/4/2", label: "4 / 4 / 4 / 2 — English" },
	{ value: "8/6", label: "8 / 6 — Petrarchan" },
	{ value: "4/4/3/3", label: "4 / 4 / 3 / 3 — tercets" },
	{ value: "none", label: "Continuous 14 lines" },
];

type TemplateChoicesProps = {
	busy: boolean;
	replace?: boolean;
	onCancel?: () => void;
	onCreate: (
		format: FormatId,
		sonnets: number,
		options: { stanzas: StanzaLayout; master?: MasterOrder },
	) => void;
};

export function TemplateChoices({
	busy,
	replace = false,
	onCancel,
	onCreate,
}: TemplateChoicesProps) {
	const [crownCount, setCrownCount] = useState(7);
	const [heroicCount, setHeroicCount] = useState(15);
	const [crownLayout, setCrownLayout] = useState<StanzaLayout>("4/4/4/2");
	const [heroicLayout, setHeroicLayout] = useState<StanzaLayout>("4/4/4/2");
	const [master, setMaster] = useState<MasterOrder>("last");
	const [confirmed, setConfirmed] = useState(false);
	const blocked = replace && !confirmed;

	return (
		<div className="flex flex-col gap-2">
			{replace ? (
				<Alert variant="destructive" className="px-2 py-1.5">
					<TriangleAlert aria-hidden />
					<AlertTitle className="text-xs">
						Starting a new poem replaces this document
					</AlertTitle>
					<AlertDescription className="text-xs">
						The current structure, text, and sync history are discarded.
						<label className="mt-1 flex cursor-pointer items-start gap-2 text-xs">
							<input
								type="checkbox"
								checked={confirmed}
								onChange={(event) => setConfirmed(event.target.checked)}
								className="mt-0.5 cursor-pointer"
							/>
							<span>Replace the current document content</span>
						</label>
					</AlertDescription>
				</Alert>
			) : null}
			<Card size="sm">
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Crown data-icon="inline-start" aria-hidden />
						Crown of Sonnets
					</CardTitle>
					<CardDescription className="text-xs">
						Each sonnet&apos;s last line opens the next; the final line returns
						to the first.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<SonnetCountField
						id="crown-count"
						label="Sonnets"
						value={crownCount}
						min={2}
						max={20}
						standard={7}
						onChange={setCrownCount}
					/>
					<LayoutField
						id="crown-layout"
						value={crownLayout}
						onChange={setCrownLayout}
					/>
					<p className="text-xs text-muted-foreground">
						{crownCount} × 14 lines · {crownCount} links
					</p>
				</CardContent>
				<CardFooter>
					<Button
						className="w-full"
						size="sm"
						disabled={busy || blocked || crownCount < 2 || crownCount > 20}
						onClick={() =>
							onCreate("crown", crownCount, { stanzas: crownLayout })
						}
					>
						<FileText data-icon="inline-start" aria-hidden />
						Create Crown template
					</Button>
				</CardFooter>
			</Card>

			<Card size="sm">
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Crown data-icon="inline-start" aria-hidden />
						Heroic Crown
					</CardTitle>
					<CardDescription className="text-xs">
						{heroicCount - 1} chained sonnets. Sonnet {heroicCount} is generated
						from their linking lines.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-2">
					<SonnetCountField
						id="heroic-count"
						label="Sonnets (with master)"
						value={heroicCount}
						min={3}
						max={15}
						standard={15}
						onChange={setHeroicCount}
					/>
					<LayoutField
						id="heroic-layout"
						value={heroicLayout}
						onChange={setHeroicLayout}
					/>
					<fieldset className="flex flex-col gap-1">
						<legend className="mb-1 text-xs font-medium">Master lines</legend>
						<label className="flex cursor-pointer items-start gap-2 text-xs">
							<input
								type="radio"
								name="master-order"
								value="last"
								checked={master === "last"}
								onChange={() => setMaster("last")}
								className="mt-0.5 cursor-pointer"
							/>
							<span>Closing lines, in order (poem closes on its opening)</span>
						</label>
						<label className="flex cursor-pointer items-start gap-2 text-xs">
							<input
								type="radio"
								name="master-order"
								value="first"
								checked={master === "first"}
								onChange={() => setMaster("first")}
								className="mt-0.5 cursor-pointer"
							/>
							<span>Opening lines, in order</span>
						</label>
					</fieldset>
					<p className="text-xs text-muted-foreground">
						{heroicCount} × 14 lines · {heroicCount - 1} links
					</p>
					{heroicCount - 1 < 14 ? (
						<p className="text-xs text-amber-600">
							Master will have {heroicCount - 1} lines instead of 14.
						</p>
					) : null}
				</CardContent>
				<CardFooter>
					<Button
						className="w-full"
						size="sm"
						disabled={busy || blocked || heroicCount < 3 || heroicCount > 15}
						onClick={() =>
							onCreate("heroic", heroicCount, {
								stanzas: heroicLayout,
								master,
							})
						}
					>
						<FileText data-icon="inline-start" aria-hidden />
						Create Heroic template
					</Button>
				</CardFooter>
			</Card>
			{replace ? (
				<Button
					variant="ghost"
					size="sm"
					className="self-start"
					onClick={onCancel}
					disabled={busy}
				>
					Cancel
				</Button>
			) : null}
		</div>
	);
}

type SonnetCountFieldProps = {
	id: string;
	label: string;
	value: number;
	min: number;
	max: number;
	standard: number;
	onChange: (value: number) => void;
};

function SonnetCountField({
	id,
	label,
	value,
	min,
	max,
	standard,
	onChange,
}: SonnetCountFieldProps) {
	return (
		<div className="flex flex-col gap-1">
			<label htmlFor={id} className="text-xs font-medium">
				{label}
			</label>
			<div className="flex items-center gap-1">
				<Input
					id={id}
					type="number"
					min={min}
					max={max}
					step={1}
					value={value}
					onChange={(event) => onChange(Number(event.target.value))}
					className="h-8 w-20"
				/>
				<Button
					type="button"
					variant="ghost"
					size="sm"
					className="h-8 px-2 text-xs"
					onClick={() => onChange(standard)}
				>
					Standard ({standard})
				</Button>
			</div>
		</div>
	);
}

type LayoutFieldProps = {
	id: string;
	value: StanzaLayout;
	onChange: (value: StanzaLayout) => void;
};

function LayoutField({ id, value, onChange }: LayoutFieldProps) {
	return (
		<div className="flex flex-col gap-1">
			<label htmlFor={id} className="text-xs font-medium">
				Stanza layout
			</label>
			<select
				id={id}
				value={value}
				onChange={(event) => onChange(event.target.value as StanzaLayout)}
				className="h-8 w-full cursor-pointer rounded-lg border border-input bg-background px-2 text-xs"
			>
				{layoutOptions.map((option) => (
					<option key={option.value} value={option.value}>
						{option.label}
					</option>
				))}
			</select>
		</div>
	);
}
