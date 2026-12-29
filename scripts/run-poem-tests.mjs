#!/usr/bin/env node
/**
 * Fixture tests against real public-domain English crowns of sonnets.
 *
 * See tests/fixtures/README.md for provenance. These tests pin two things:
 *  1. the parser recognises genuine crowns (including their seam variants), and
 *  2. the sync engine treats case/punctuation variants as "the same line", while
 *     still flagging real word-level variants from the editions.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const root = path.resolve(import.meta.dirname, "..");
const gasDir = path.join(root, "src/gas");
const fixtureDir = path.join(root, "tests/fixtures");

function signedMd5(value) {
	const digest = createHash("md5").update(String(value), "utf8").digest();
	return Array.from(digest, (byte) => (byte > 127 ? byte - 256 : byte));
}

const properties = new Map();
const context = {
	console,
	Logger: { log: () => {} },
	Utilities: {
		DigestAlgorithm: { MD5: "MD5" },
		Charset: { UTF_8: "UTF-8" },
		computeDigest: (_algorithm, value) => signedMd5(value),
	},
	PropertiesService: {
		getDocumentProperties: () => ({
			getProperty: (key) => (properties.has(key) ? properties.get(key) : null),
			setProperty: (key, value) => properties.set(key, String(value)),
			deleteProperty: (key) => properties.delete(key),
		}),
	},
	DocumentApp: {
		ParagraphHeading: {
			HEADING1: "HEADING1",
			HEADING2: "HEADING2",
			NORMAL: "NORMAL",
		},
		getActiveDocument: () => null,
		getUi: () => ({
			alert() {},
			showModalDialog() {},
			createMenu: () => menuBuilder(),
			createAddonMenu: () => menuBuilder(),
		}),
	},
	HtmlService: { createHtmlOutputFromFile: () => ({}) },
	LockService: {
		getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }),
	},
};

const gasFiles = (await readdir(gasDir))
	.filter((name) => name.endsWith(".gs"))
	.toSorted();
const parts = [];
for (const name of gasFiles)
	parts.push(await readFile(path.join(gasDir, name), "utf8"));
vm.runInNewContext(parts.join("\n"), context, { filename: "gas-bundle.gs" });

let failures = 0;
function check(condition, message) {
	if (condition) console.log("ok   " + message);
	else {
		failures++;
		console.error("FAIL " + message);
	}
}

function fixtureParagraphs(text) {
	return text.split("\n").map((line) => ({ text: line, heading: "NORMAL" }));
}

function textsFromParse(parsed) {
	const texts = {};
	parsed.sonnets.forEach((sonnet, sonnetIndex) => {
		sonnet.lines.forEach((line, lineIndex) => {
			texts[`${sonnetIndex + 1}:${lineIndex + 1}`] = line.text;
		});
	});
	return texts;
}

function groupsFrom(config) {
	return context.buildGroups(config);
}

function linkVariance(sonnets, format) {
	// Returns the link seams whose normalized text differs (edition variants).
	// The master sonnet is not part of the chain, so heroic crowns close on the
	// last authored sonnet instead of the final section.
	const authored = format === "heroic" ? sonnets.length - 1 : sonnets.length;
	const out = [];
	for (let i = 0; i + 1 < authored; i++) {
		if (!context.sameLine(sonnets[i][13], sonnets[i + 1][0])) {
			out.push(`${i + 1}->${i + 2}`);
		}
	}
	if (!context.sameLine(sonnets[authored - 1][13], sonnets[0][0])) {
		out.push(`${authored}->1`);
	}
	return out;
}

async function checkFixture(spec) {
	console.log(`\n# ${spec.name}`);

	const text = await readFile(path.join(fixtureDir, spec.file), "utf8");
	const paragraphs = fixtureParagraphs(text);
	const parsed = context.parseStructure(paragraphs);
	check(parsed.state === "parsed", `${spec.name}: parses`);
	check(
		parsed.sonnets.length === spec.sonnets,
		`${spec.name}: ${spec.sonnets} sonnets`,
	);
	check(
		parsed.sonnets.every((sonnet) => sonnet.lines.length === 14),
		`${spec.name}: every sonnet has 14 lines`,
	);
	check(
		parsed.inference.format === spec.format &&
			(parsed.inference.master ?? null) === spec.master,
		`${spec.name}: infers ${spec.format}${spec.master ? ` (${spec.master} lines)` : ""}`,
	);

	const sonnets = parsed.sonnets.map((sonnet) =>
		sonnet.lines.map((line) => line.text),
	);
	const variance = linkVariance(sonnets, spec.format);
	check(
		JSON.stringify(variance) === JSON.stringify(spec.variants),
		`${spec.name}: edition variants at ${spec.variants.join(", ") || "none"} (got ${variance.join(", ") || "none"})`,
	);

	if (spec.checkMaster) {
		const master = sonnets[sonnets.length - 1];
		const firstLines = sonnets.slice(0, -1).map((sonnet) => sonnet[0]);
		check(
			master.every((line, index) => line === firstLines[index]),
			`${spec.name}: master is exactly the first lines, in order`,
		);
	}

	const config = context.normalizeFormatOptions(spec.format, spec.sonnets, {
		master: spec.master,
	});
	const texts = textsFromParse(parsed);

	// Binding an existing poem adopts canonical direction and rewrites only the
	// seams that differ by more than typography.
	const canonical = context.analyzeStructure(config, texts, null, null);
	check(
		canonical.conflicts.length === 0,
		`${spec.name}: canonical adoption has no conflicts`,
	);
	const expectedFixes = groupsFrom(config)
		.filter((group) =>
			group.members.some(
				(slot) =>
					!context.sameLine(
						texts[`${slot.sonnet}:${slot.line}`],
						texts[`${group.members[0].sonnet}:${group.members[0].line}`],
					),
			),
		)
		.reduce((total, group) => total + group.members.length - 1, 0);
	check(
		canonical.autoChanges.length === expectedFixes,
		`${spec.name}: canonical adoption proposes ${expectedFixes} word-level fixes (got ${canonical.autoChanges.length})`,
	);

	// Apply the canonical fixes and confirm every link group is then exactly equal.
	const applied = { ...texts };
	for (const change of canonical.autoChanges) {
		applied[`${change.slot.sonnet}:${change.slot.line}`] = change.next;
	}
	const groups = groupsFrom(config);
	const consistent = groups.every((group) => {
		const values = group.members.map(
			(slot) => applied[`${slot.sonnet}:${slot.line}`],
		);
		return values.every((value) => context.sameLine(value, values[0]));
	});
	check(
		consistent,
		`${spec.name}: every link group is typographically consistent after apply`,
	);

	const afterApply = context.analyzeStructure(config, applied, {
		v: 1,
		slots: { ...applied },
	});
	check(
		afterApply.autoChanges.length === 0 && afterApply.conflicts.length === 0,
		`${spec.name}: applied poem is stable`,
	);

	// A real edit propagates to every copy in its group.
	const baseline = { v: 1, slots: { ...applied } };
	const group = groups[1];
	const source = group.members[0];
	const sourceKey = `${source.sonnet}:${source.line}`;
	const edited = { ...applied, [sourceKey]: "A newly written linking line" };
	const propagation = context.analyzeStructure(config, edited, baseline, null);
	const destKeys = group.members
		.slice(1)
		.map((slot) => `${slot.sonnet}:${slot.line}`);
	const propagated = propagation.autoChanges.map(
		(change) => `${change.slot.sonnet}:${change.slot.line}`,
	);
	check(
		destKeys.every((key) => propagated.includes(key)) &&
			propagated.length === destKeys.length,
		`${spec.name}: an edit propagates to all ${destKeys.length} other copies`,
	);
	check(
		propagation.autoChanges.every(
			(change) => change.next === "A newly written linking line",
		),
		`${spec.name}: copies receive the edited text`,
	);

	// Editing two copies differently is a conflict until resolved.
	const first = group.members[0];
	const second = group.members[1];
	const conflicted = {
		...applied,
		[`${first.sonnet}:${first.line}`]: "Version one",
		[`${second.sonnet}:${second.line}`]: "Version two",
	};
	const conflictPreview = context.analyzeStructure(
		config,
		conflicted,
		baseline,
		null,
	);
	check(
		conflictPreview.conflicts.length === 1,
		`${spec.name}: conflicting edits are detected`,
	);
	const resolved = context.analyzeStructure(config, conflicted, baseline, {
		[group.key]: `${second.sonnet}:${second.line}`,
	});
	check(
		resolved.conflicts.length === 0 &&
			resolved.autoChanges.every((change) => change.next === "Version two"),
		`${spec.name}: resolution chooses one version`,
	);

	// The same poem with explicit "Sonnet N" headings must parse identically.
	const headingRows = ["Crown"];
	for (let s = 0; s < sonnets.length; s++) {
		headingRows.push(`Sonnet ${s + 1}`, ...sonnets[s]);
	}
	const withHeadings = context.parseStructure(
		headingRows.map((line) => ({
			text: line,
			heading:
				line === "Crown"
					? "HEADING1"
					: line.startsWith("Sonnet ")
						? "HEADING2"
						: "NORMAL",
		})),
	);
	check(
		withHeadings.state === "parsed" &&
			withHeadings.sonnets.length === spec.sonnets &&
			withHeadings.inference.format === spec.format,
		`${spec.name}: same result with explicit headings`,
	);
}

await checkFixture({
	name: "Donne, La Corona (7 sonnets)",
	file: "donne-la-corona.txt",
	sonnets: 7,
	format: "crown",
	master: null,
	variants: ["2->3", "7->1"],
});

await checkFixture({
	name: "Wroth, A Crown of Sonnets Dedicated to Love (14 sonnets)",
	file: "wroth-crown.txt",
	sonnets: 14,
	format: "crown",
	master: null,
	variants: ["2->3", "5->6", "6->7"],
});

await checkFixture({
	name: "Wroth crown + master assembled from its first lines (constructed, 15 sonnets)",
	file: "wroth-heroic.txt",
	sonnets: 15,
	format: "heroic",
	master: "first",
	variants: ["2->3", "5->6", "6->7"],
	checkMaster: true,
});

console.log(
	failures ? `\n${failures} failure(s)` : "\npoem fixtures: all checks passed",
);
process.exitCode = failures ? 1 : 0;

function menuBuilder() {
	return {
		addItem() {
			return this;
		},
		addSeparator() {
			return this;
		},
		addToUi() {},
	};
}
