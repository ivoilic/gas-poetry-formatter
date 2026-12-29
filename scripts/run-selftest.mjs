#!/usr/bin/env node
/**
 * Runs src/gas/selftest.gs outside Apps Script.
 *
 * Loads every .gs file into a VM with minimal service stubs. Only pure logic and
 * the document-property baseline are exercised here; DocumentApp behavior is
 * verified in a real doc via `_docs/e2e-checklist.md`.
 */
import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";
import vm from "node:vm";

const gasDir = path.resolve(import.meta.dirname, "../src/gas");

function signedMd5(value) {
	const digest = createHash("md5").update(String(value), "utf8").digest();
	return Array.from(digest, (byte) => (byte > 127 ? byte - 256 : byte));
}

function fakeProperties() {
	const store = new Map();
	return {
		getProperty(key) {
			return store.has(key) ? store.get(key) : null;
		},
		setProperty(key, value) {
			if (String(value).length > 9216) {
				throw new Error("property value too large: " + key);
			}
			store.set(key, String(value));
		},
		deleteProperty(key) {
			store.delete(key);
		},
	};
}

const fileNames = (await readdir(gasDir))
	.filter((name) => name.endsWith(".gs"))
	.toSorted();

const parts = [];
for (const name of fileNames) {
	parts.push(await readFile(path.join(gasDir, name), "utf8"));
}

const source = parts.join("\n") + "\nrunSelfTests({ baseline: true });";

const documentProperties = fakeProperties();
const userProperties = fakeProperties();

const context = {
	console,
	Logger: { log: (message) => console.log(message) },
	Utilities: {
		DigestAlgorithm: { MD5: "MD5" },
		Charset: { UTF_8: "UTF-8" },
		computeDigest: (_algorithm, value) => signedMd5(value),
	},
	PropertiesService: {
		getDocumentProperties: () => documentProperties,
		getUserProperties: () => userProperties,
	},
	DocumentApp: {
		ParagraphHeading: {
			HEADING1: "HEADING1",
			HEADING2: "HEADING2",
			NORMAL: "NORMAL",
		},
		getActiveDocument: () => null,
		getUi: () => ({
			createMenu: () => menuBuilder(),
			createAddonMenu: () => menuBuilder(),
			alert() {},
			showModalDialog() {},
		}),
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
		getScriptLock: () => ({
			tryLock: () => true,
			releaseLock: () => {},
		}),
	},
};

try {
	vm.runInNewContext(source, context, { filename: "gas-bundle.gs" });
} catch (error) {
	console.error(error.stack || error.message || error);
	process.exitCode = 1;
}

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
