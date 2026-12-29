import { Crown, Sparkles } from "lucide-react";
import { useState } from "react";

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
	{ value: "4/4/3/3", label: "4 / 4 / 3 / 3 — Petrarchan tercets" },
	{ value: "none", label: "Continuous 14 lines" },
];

type TemplateChoicesProps = {
	busy: boolean;
	onCreate: (
		format: FormatId,
		sonnets: number,
		options: { stanzas: StanzaLayout; master?: MasterOrder },
	) => void;
};

export function TemplateChoices({ busy, onCreate }: TemplateChoicesProps) {
	const [crownCount, setCrownCount] = useState(7);
	const [heroicCount, setHeroicCount] = useState(15);
	const [crownLayout, setCrownLayout] = useState<StanzaLayout>("4/4/4/2");
	const [heroicLayout, setHeroicLayout] = useState<StanzaLayout>("4/4/4/2");
	const [master, setMaster] = useState<MasterOrder>("last");

	return (
		<div className="grid gap-3 md:grid-cols-2">
			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Crown data-icon="inline-start" aria-hidden />
						Crown of Sonnets
					</CardTitle>
					<CardDescription>
						Each sonnet&apos;s last line opens the next. The final line returns
						to the first.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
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
						{crownCount} sonnets × 14 lines · {crownCount} linked lines
					</p>
				</CardContent>
				<CardFooter>
					<Button
						className="w-full"
						disabled={busy || crownCount < 2 || crownCount > 20}
						onClick={() =>
							onCreate("crown", crownCount, { stanzas: crownLayout })
						}
					>
						<Sparkles data-icon="inline-start" aria-hidden />
						Create Crown template
					</Button>
				</CardFooter>
			</Card>

			<Card>
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Crown data-icon="inline-start" aria-hidden />
						Heroic Crown of Sonnets
					</CardTitle>
					<CardDescription>
						The first {heroicCount - 1} sonnets chain like a crown. Sonnet{" "}
						{heroicCount} is generated from their linking lines.
					</CardDescription>
				</CardHeader>
				<CardContent className="flex flex-col gap-3">
					<SonnetCountField
						id="heroic-count"
						label="Sonnets (including the master)"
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
					<fieldset className="flex flex-col gap-1.5">
						<legend className="mb-1.5 text-xs font-medium">
							Master sonnet lines
						</legend>
						<label className="flex items-start gap-2 text-sm">
							<input
								type="radio"
								name="master-order"
								value="last"
								checked={master === "last"}
								onChange={() => setMaster("last")}
								className="mt-1"
							/>
							<span>Closing lines, in order (poem ends where it began)</span>
						</label>
						<label className="flex items-start gap-2 text-sm">
							<input
								type="radio"
								name="master-order"
								value="first"
								checked={master === "first"}
								onChange={() => setMaster("first")}
								className="mt-1"
							/>
							<span>Opening lines, in order</span>
						</label>
					</fieldset>
					<p className="text-xs text-muted-foreground">
						{heroicCount} sonnets × 14 lines · {heroicCount - 1} linked lines
					</p>
					{heroicCount - 1 < 14 ? (
						<p className="text-xs text-amber-600">
							The master sonnet will have {heroicCount - 1} lines instead of 14.
						</p>
					) : null}
				</CardContent>
				<CardFooter>
					<Button
						className="w-full"
						disabled={busy || heroicCount < 3 || heroicCount > 15}
						onClick={() =>
							onCreate("heroic", heroicCount, {
								stanzas: heroicLayout,
								master,
							})
						}
					>
						<Sparkles data-icon="inline-start" aria-hidden />
						Create Heroic template
					</Button>
				</CardFooter>
			</Card>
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
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-xs font-medium">
				{label}
			</label>
			<div className="flex items-center gap-2">
				<Input
					id={id}
					type="number"
					min={min}
					max={max}
					step={1}
					value={value}
					onChange={(event) => onChange(Number(event.target.value))}
					className="w-24"
				/>
				<Button
					type="button"
					variant="ghost"
					size="sm"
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
		<div className="flex flex-col gap-1.5">
			<label htmlFor={id} className="text-xs font-medium">
				Stanza layout
			</label>
			<select
				id={id}
				value={value}
				onChange={(event) => onChange(event.target.value as StanzaLayout)}
				className="h-9 rounded-lg border border-input bg-background px-2 text-sm"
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
