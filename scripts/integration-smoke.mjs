#!/usr/bin/env node
/**
 * End-to-end smoke test of the server logic against a fake Google Doc.
 *
 * Exercises template rendering, binding, state detection, preview, apply,
 * bidirectional propagation, conflict resolution, and the heroic master link.
 * DocumentApp itself is only stubbed at the object-model level.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const gasDir = path.resolve(import.meta.dirname, "../src/gas");

const fileNames = (await readdir(gasDir))
	.filter((name) => name.endsWith(".gs"))
	.toSorted();
const parts = [];
for (const name of fileNames)
	parts.push(await readFile(path.join(gasDir, name), "utf8"));

function signedMd5(value) {
	const digest = createHash("md5").update(String(value), "utf8").digest();
	return Array.from(digest, (byte) => (byte > 127 ? byte - 256 : byte));
}

const properties = new Map();
const documentProperties = {
	getProperty: (key) => (properties.has(key) ? properties.get(key) : null),
	setProperty: (key, value) => {
		if (String(value).length > 9216) throw new Error("property too large");
		properties.set(key, String(value));
	},
	deleteProperty: (key) => properties.delete(key),
};

class FakeParagraph {
	constructor(text) {
		this.text = text;
		this.heading = "NORMAL";
	}
	getType() {
		return "PARAGRAPH";
	}
	getText() {
		return this.text;
	}
	setText(value) {
		this.text = value;
		return this;
	}
	getHeading() {
		return this.heading;
	}
	setHeading(value) {
		this.heading = String(value);
		return this;
	}
}

class FakeBody {
	constructor() {
		this.children = [];
	}
	clear() {
		this.children = [];
		return this;
	}
	appendParagraph(text) {
		const paragraph = new FakeParagraph(String(text ?? ""));
		this.children.push(paragraph);
		return paragraph;
	}
	getParagraphs() {
		return this.children.slice();
	}
	getText() {
		return this.children.map((child) => child.getText()).join("\n");
	}
}

class FakeDocument {
	constructor(name) {
		this.name = name;
		this.body = new FakeBody();
		this.ranges = new Map();
	}
	getName() {
		return this.name;
	}
	getUrl() {
		return "https://docs.google.com/document/d/fake/edit";
	}
	getBody() {
		return this.body;
	}
	newRange() {
		const elements = [];
		return {
			addElement(element) {
				elements.push(element);
				return this;
			},
			build() {
				return { elements };
			},
		};
	}
	addNamedRange(name, range) {
		this.ranges.set(name, range);
	}
	getNamedRanges() {
		const doc = this;
		return [...this.ranges.entries()].map(([name, range]) => ({
			getName: () => name,
			getRange: () => ({
				getRangeElements: () =>
					range.elements.map((element) => ({
						getElement: () => element,
					})),
			}),
			remove: () => doc.ranges.delete(name),
		}));
	}
}

let activeDoc = new FakeDocument("Untitled document");

const context = {
	console,
	Logger: { log: () => {} },
	Utilities: {
		DigestAlgorithm: { MD5: "MD5" },
		Charset: { UTF_8: "UTF-8" },
		computeDigest: (_algorithm, value) => signedMd5(value),
	},
	PropertiesService: {
		getDocumentProperties: () => documentProperties,
		getUserProperties: () => documentProperties,
	},
	DocumentApp: {
		ParagraphHeading: {
			HEADING1: "HEADING1",
			HEADING2: "HEADING2",
			NORMAL: "NORMAL",
		},
		getActiveDocument: () => activeDoc,
		getUi: () => ({ alert() {}, showModalDialog() {} }),
	},
	HtmlService: {
		createHtmlOutputFromFile: () => ({
			setWidth() {
				return this;
			},
			setHeight() {
				return this;
			},
			setTitle() {
				return this;
			},
		}),
	},
	LockService: {
		getScriptLock: () => ({ tryLock: () => true, releaseLock: () => {} }),
	},
};

const source = parts.join("\n");
vm.runInNewContext(source, context, { filename: "gas-bundle.gs" });

let failures = 0;
function check(condition, message) {
	if (condition) {
		console.log("ok   " + message);
	} else {
		failures++;
		console.error("FAIL " + message);
	}
}

function resetDoc() {
	properties.clear();
	activeDoc = new FakeDocument("Test poem");
}

function slotParagraph(slot) {
	const slots = context.resolveSlots(activeDoc, context.readConfig());
	return slots[slot];
}

function textAt(slot) {
	return slotParagraph(slot).getText();
}

function edit(slot, text) {
	slotParagraph(slot).setText(text);
}

// --- Crown template lifecycle ------------------------------------------------
resetDoc();
context.createTemplate("crown", 7, { stanzas: "4/4/4/2" });
check(context.detectState().state === "bound", "template binds immediately");
check(context.detectState().sonnetCount === 7, "template reports 7 sonnets");

let preview = context.previewSync();
check(preview.autoChanges.length === 0, "fresh template is in sync");
check(preview.baseline === "ok", "template stores a placeholder baseline");

edit("1:14", "The closing line of one");
preview = context.previewSync();
check(preview.conflicts.length === 0, "single edit has no conflict");
check(
	preview.autoChanges.length === 1 &&
		preview.autoChanges[0].slot.sonnet === 2 &&
		preview.autoChanges[0].slot.line === 1,
	"single edit targets sonnet 2 line 1",
);
context.applySync(preview.fingerprint, {});
check(
	textAt("2:1") === "The closing line of one",
	"apply copies the edit into sonnet 2",
);
check(context.previewSync().autoChanges.length === 0, "apply is idempotent");

// bidirectional: edit the second copy
edit("2:1", "Edited in sonnet two");
preview = context.previewSync();
check(
	preview.autoChanges.length === 1 &&
		preview.autoChanges[0].slot.sonnet === 1 &&
		preview.autoChanges[0].slot.line === 14,
	"editing the second copy propagates back",
);
context.applySync(preview.fingerprint, {});
check(textAt("1:14") === "Edited in sonnet two", "second copy wins");

// conflict
edit("1:14", "Version A");
edit("2:1", "Version B");
preview = context.previewSync();
check(preview.conflicts.length === 1, "conflicting edits are detected");
let conflicted = false;
try {
	context.applySync(preview.fingerprint, {});
} catch (error) {
	conflicted = error.code === "CONFLICT";
}
check(conflicted, "apply refuses unresolved conflicts");
preview = context.previewSync();
context.applySync(preview.fingerprint, { g1: "2:1" });
check(textAt("1:14") === "Version B", "resolution applies the chosen version");

// stale fingerprint
edit("3:14", "moved on");
let stale = false;
try {
	context.applySync(preview.fingerprint, {});
} catch (error) {
	stale = error.code === "STALE";
}
check(stale, "stale preview is rejected");

// --- Heroic template + master link ------------------------------------------
resetDoc();
context.createTemplate("heroic", 15, { stanzas: "8/6", master: "last" });
check(context.detectState().state === "bound", "heroic template binds");
edit("1:14", "Opening into the master");
preview = context.previewSync();
const targets = preview.autoChanges.map(
	(change) => `${change.slot.sonnet}:${change.slot.line}`,
);
check(targets.includes("2:1"), "heroic chain link is updated");
check(targets.includes("15:1"), "master line 1 is updated");
context.applySync(preview.fingerprint, {});
check(
	textAt("15:1") === "Opening into the master",
	"master line receives the linking line",
);
check(
	textAt("2:1") === "Opening into the master",
	"chain copy receives the linking line",
);

// ring closure
edit("14:14", "The last closing line");
preview = context.previewSync();
check(
	preview.autoChanges.some(
		(change) => change.slot.sonnet === 1 && change.slot.line === 1,
	),
	"heroic ring closure updates sonnet 1 line 1",
);

// --- Arbitrary document -----------------------------------------------------
resetDoc();
for (let s = 1; s <= 5; s++) {
	activeDoc.getBody().appendParagraph(`Sonnet ${s}`).setHeading("HEADING2");
	for (let l = 1; l <= 14; l++) {
		activeDoc.getBody().appendParagraph(`S${s} L${l}`);
	}
}
const detection = context.detectStructure();
check(detection.previews.length === 5, "arbitrary doc detects 5 sonnets");
check(detection.inferred.format === "crown", "arbitrary doc infers crown");
context.bindStructure("crown", { sonnets: 5 }, detection.fingerprint);
check(context.detectState().state === "bound", "arbitrary doc binds");
check(context.detectState().sonnetCount === 5, "bound count matches");

// drift detection: only a broken layout drifts, not text edits
edit("4:5", "A text edit must not invalidate identity");
check(context.detectState().state === "bound", "text edits do not cause drift");

activeDoc.getBody().children.pop();
check(context.detectState().state === "drift", "deleting a line reports drift");
let blockedFormat = false;
try {
	context.previewSync();
} catch (error) {
	blockedFormat = error.code === "STRUCTURE_NOT_BOUND";
}
check(blockedFormat, "formatting refuses a broken layout instead of guessing");

// a template can replace an existing, even drifted, document
context.createTemplate("crown", 7, { stanzas: "4/4/4/2" });
const replaced = context.detectState();
check(replaced.state === "bound", "template replaces an existing document");
check(replaced.sonnetCount === 7, "replacement uses the requested count");
check(replaced.lineCount === 98, "replacement binds all 98 lines");
check(
	context.previewSync().autoChanges.length === 0,
	"replaced template starts in sync",
);

// incomplete layouts are tolerated by auto-format
const line45 = slotParagraph("4:5");
const line55 = slotParagraph("5:5");
line45.setText("");
line55.setText("");
const incompleteStatus = context.autoSync("").status;
check(
	incompleteStatus === "incomplete",
	`auto-format waits while a sonnet is incomplete (got ${incompleteStatus})`,
);
line45.setText("restored line");
line55.setText("restored line");
check(context.detectState().state === "bound", "restoring lines recovers");

// auto-sync: debounce on the first detection, then apply
edit("2:14", "Auto-sync source line");
let auto = context.autoSync("");
check(
	auto.status === "pending" && auto.changes === 1,
	"auto-sync waits for a stable fingerprint",
);
auto = context.autoSync(auto.fingerprint);
check(
	auto.status === "applied" && auto.applied === 1,
	"auto-sync applies on the second matching poll",
);
check(textAt("3:1") === "Auto-sync source line", "auto-sync copied the line");
check(context.autoSync("").status === "idle", "auto-sync is idle when clean");

edit("5:14", "Immediate commit line");
const immediate = context.autoSync("*");
check(
	immediate.status === "applied" && immediate.applied === 1,
	"immediate commit applies on the first poll",
);
check(
	textAt("6:1") === "Immediate commit line",
	"immediate commit copied the line",
);

edit("2:14", "Auto version A");
edit("3:1", "Auto version B");
check(
	context.autoSync("").status === "conflicts",
	"auto-sync refuses conflicting edits",
);

console.log(
	failures
		? `\n${failures} failure(s)`
		: "\nintegration smoke: all checks passed",
);
process.exitCode = failures ? 1 : 0;
