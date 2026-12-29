import { Check, ScanSearch } from "lucide-react";
import { useState } from "react";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardFooter,
	CardHeader,
	CardTitle,
} from "@/components/ui/card";
import type {
	FormatId,
	FormatOption,
	MasterOrder,
	SonnetPreview,
} from "@/lib/types";

type StructureConfirmProps = {
	inferred: FormatOption & { alternatives: FormatOption[] };
	previews: SonnetPreview[];
	busy: boolean;
	onConfirm: (format: FormatId, master: MasterOrder | null) => void;
};

export function StructureConfirm({
	inferred,
	previews,
	busy,
	onConfirm,
}: StructureConfirmProps) {
	const [format, setFormat] = useState<FormatId>(inferred.format);
	const [master, setMaster] = useState<MasterOrder>(inferred.master ?? "last");
	const options = [inferred, ...inferred.alternatives];
	const selected = options.find((option) => option.format === format);

	return (
		<Card>
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<ScanSearch data-icon="inline-start" aria-hidden />
					We found {previews.length} sonnets × 14 lines
				</CardTitle>
				<CardDescription>
					Nothing is written until you confirm. Linked lines are chosen from
					this structure.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-4">
				<fieldset className="flex flex-col gap-1.5">
					<legend className="mb-1.5 text-xs font-medium">Format</legend>
					{options.map((option) => (
						<label
							key={`${option.format}-${option.master ?? "none"}-${option.sonnets}`}
							className="flex items-start gap-2 text-sm"
						>
							<input
								type="radio"
								name="detected-format"
								value={option.format}
								checked={format === option.format}
								onChange={() => setFormat(option.format)}
								className="mt-1"
							/>
							<span>
								{option.label ??
									(option.format === "heroic"
										? "Heroic crown"
										: `Crown of ${option.sonnets}`)}
								{option.format === "heroic" ? (
									<Badge variant="outline" className="ml-2">
										master generated
									</Badge>
								) : null}
							</span>
						</label>
					))}
				</fieldset>

				{selected?.format === "heroic" ? (
					<fieldset className="flex flex-col gap-1.5">
						<legend className="mb-1.5 text-xs font-medium">
							Master sonnet lines
						</legend>
						<label className="flex items-center gap-2 text-sm">
							<input
								type="radio"
								name="detected-master"
								value="last"
								checked={master === "last"}
								onChange={() => setMaster("last")}
							/>
							Closing lines, in order
						</label>
						<label className="flex items-center gap-2 text-sm">
							<input
								type="radio"
								name="detected-master"
								value="first"
								checked={master === "first"}
								onChange={() => setMaster("first")}
							/>
							Opening lines, in order
						</label>
					</fieldset>
				) : null}

				<div className="max-h-56 overflow-auto rounded-lg border">
					<table className="w-full text-left text-xs">
						<thead className="sticky top-0 bg-muted">
							<tr>
								<th className="px-2 py-1 font-medium">Sonnet</th>
								<th className="px-2 py-1 font-medium">First line</th>
								<th className="px-2 py-1 font-medium">Last line</th>
							</tr>
						</thead>
						<tbody>
							{previews.map((preview) => (
								<tr key={preview.sonnet} className="border-t">
									<td className="px-2 py-1 align-top text-muted-foreground">
										{preview.sonnet}
									</td>
									<td className="max-w-40 truncate px-2 py-1 align-top">
										{preview.firstLine}
									</td>
									<td className="max-w-40 truncate px-2 py-1 align-top">
										{preview.lastLine}
									</td>
								</tr>
							))}
						</tbody>
					</table>
				</div>
			</CardContent>
			<CardFooter>
				<Button
					className="w-full"
					disabled={busy}
					onClick={() => onConfirm(format, format === "heroic" ? master : null)}
				>
					<Check data-icon="inline-start" aria-hidden />
					Confirm structure
				</Button>
			</CardFooter>
		</Card>
	);
}
