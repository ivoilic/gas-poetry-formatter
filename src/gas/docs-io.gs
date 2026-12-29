/**
 * Google Docs I/O: active document access, paragraph snapshots, hashing, and
 * locking. All DocumentApp traffic lives here or in doc-structure.gs.
 */

var LEGACY_RANGE_PREFIX = "pf:v1:";

/**
 * @return {GoogleAppsScript.Document.Document}
 */
function activeDocument() {
	var doc = DocumentApp.getActiveDocument();
	if (!doc) {
		throw apiError_(
			"NO_DOCUMENT",
			"Open a Google Doc and run Poetry Formatter from its menu.",
		);
	}
	return doc;
}

/**
 * Snapshot the body's paragraphs once.
 *
 * `Paragraph` has no `isListItem()` in the DocumentApp API (list items are a
 * different element class and are not returned by `getParagraphs()`), so only
 * text and heading style are read here.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @return {Array<{paragraph: object, text: string, heading: string}>}
 */
function readParagraphs(doc) {
	var body = doc.getBody();
	var paragraphs = body.getParagraphs();
	var rows = [];
	for (var i = 0; i < paragraphs.length; i++) {
		var paragraph = paragraphs[i];
		rows.push({
			paragraph: paragraph,
			text: paragraph.getText(),
			heading: String(paragraph.getHeading()),
		});
	}
	return rows;
}

/**
 * Remove named ranges written by earlier builds. Line identity is parse-based
 * now, so these anchors are no longer used, but they should not accumulate.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 */
function removeLegacyRanges(doc) {
	var ranges = doc.getNamedRanges();
	for (var i = ranges.length - 1; i >= 0; i--) {
		var name = ranges[i].getName();
		if (name.indexOf(LEGACY_RANGE_PREFIX) === 0) {
			ranges[i].remove();
		}
	}
}

/**
 * Fast read for polling: one `body.getText()` call instead of a `getText()` on
 * every paragraph. Heading styles are not available here, so the text-based
 * heading patterns in the parser do the work; callers fall back to the full
 * paragraph read when this cannot be parsed.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @return {Array<{text: string, heading: string}>}
 */
function readTextLines(doc) {
	var lines = String(doc.getBody().getText()).split("\n");
	var rows = [];
	for (var i = 0; i < lines.length; i++) {
		rows.push({ text: lines[i], heading: "" });
	}
	return rows;
}

/**
 * @param {string} value
 * @return {string}
 */
function md5Hex(value) {
	var bytes = Utilities.computeDigest(
		Utilities.DigestAlgorithm.MD5,
		value,
		Utilities.Charset.UTF_8,
	);
	var out = "";
	for (var i = 0; i < bytes.length; i++) {
		var hex = (bytes[i] < 0 ? bytes[i] + 256 : bytes[i]).toString(16);
		out += hex.length === 1 ? "0" + hex : hex;
	}
	return out;
}

/**
 * Fingerprint of the current slot texts for a configuration.
 * @param {Object<string, string>} texts
 * @return {string}
 */
function textsFingerprint(texts) {
	var keys = Object.keys(texts).sort();
	var parts = [];
	for (var i = 0; i < keys.length; i++) {
		parts.push(keys[i] + ":" + texts[keys[i]]);
	}
	return md5Hex(parts.join("\u0000"));
}

/**
 * Serialize a script-wide lock around a document mutation.
 * @param {function(): *} fn
 * @return {*}
 */
function withScriptLock(fn) {
	var lock = LockService.getScriptLock();
	if (!lock.tryLock(30000)) {
		throw apiError_(
			"BUSY",
			"Another Poetry Formatter operation is running. Try again in a moment.",
		);
	}
	try {
		return fn();
	} finally {
		lock.releaseLock();
	}
}

/**
 * @param {object} paragraph
 * @param {string} text
 */
function writeSlotText(paragraph, text) {
	if (/[\r\n]/.test(text)) {
		throw apiError_("INVALID_LINE_TEXT", "A line cannot contain a line break.");
	}
	paragraph.setText(text);
}
