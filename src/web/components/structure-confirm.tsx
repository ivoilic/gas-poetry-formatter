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
		<Card size="sm">
			<CardHeader>
				<CardTitle className="flex items-center gap-2">
					<ScanSearch data-icon="inline-start" aria-hidden />
					Found {previews.length} sonnets × 14 lines
				</CardTitle>
				<CardDescription className="text-xs">
					Nothing is written until you confirm.
				</CardDescription>
			</CardHeader>
			<CardContent className="flex flex-col gap-2">
				<fieldset className="flex flex-col gap-1">
					<legend className="mb-1 text-xs font-medium">Format</legend>
					{options.map((option) => (
						<label
							key={`${option.format}-${option.master ?? "none"}-${option.sonnets}`}
							className="flex cursor-pointer items-start gap-2 text-xs"
						>
							<input
								type="radio"
								name="detected-format"
								value={option.format}
								checked={format === option.format}
								onChange={() => setFormat(option.format)}
								className="mt-0.5 cursor-pointer"
							/>
							<span>
								{option.label ??
									(option.format === "heroic"
										? "Heroic crown"
										: `Crown of ${option.sonnets}`)}
								{option.format === "heroic" ? (
									<Badge
										variant="outline"
										className="ml-1 h-4 px-1 text-[10px]"
									>
										master generated
									</Badge>
								) : null}
							</span>
						</label>
					))}
				</fieldset>

				{selected?.format === "heroic" ? (
					<fieldset className="flex flex-col gap-1">
						<legend className="mb-1 text-xs font-medium">Master lines</legend>
						<label className="flex cursor-pointer items-center gap-2 text-xs">
							<input
								type="radio"
								name="detected-master"
								value="last"
								checked={master === "last"}
								onChange={() => setMaster("last")}
							/>
							Closing lines, in order
						</label>
						<label className="flex cursor-pointer items-center gap-2 text-xs">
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

				<div className="max-h-48 divide-y overflow-auto rounded-lg border">
					{previews.map((preview) => (
						<div key={preview.sonnet} className="px-2 py-1">
							<span className="text-[10px] text-muted-foreground">
								Sonnet {preview.sonnet}
							</span>
							<div className="truncate text-xs" title={preview.firstLine}>
								{preview.firstLine}
							</div>
							<div
								className="truncate text-xs text-muted-foreground"
								title={preview.lastLine}
							>
								… {preview.lastLine}
							</div>
						</div>
					))}
				</div>
			</CardContent>
			<CardFooter>
				<Button
					className="w-full"
					size="sm"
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
