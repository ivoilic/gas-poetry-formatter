/**
 * Google Docs I/O: active document access, paragraph snapshots, named-range
 * binding, hashing, and locking. All DocumentApp traffic lives here or in
 * doc-structure.gs.
 */

var LINE_RANGE_PREFIX = "pf:v1:line:";
var HEAD_RANGE_PREFIX = "pf:v1:head:";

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
 * Map of slot key -> paragraph from bound named ranges.
 * Reads all ranges in one call: never call getNamedRanges(name) per slot.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @return {Object<string, object>}
 */
function readBoundSlots(doc) {
	var ranges = doc.getNamedRanges();
	var slots = {};
	for (var i = 0; i < ranges.length; i++) {
		var range = ranges[i];
		var name = range.getName();
		if (name.indexOf(LINE_RANGE_PREFIX) !== 0) continue;
		var key = name.slice(LINE_RANGE_PREFIX.length);
		if (slots[key]) continue;
		var paragraph = firstParagraphOf(range);
		if (paragraph) slots[key] = paragraph;
	}
	return slots;
}

/**
 * @param {GoogleAppsScript.Document.NamedRange} range
 * @return {?object}
 */
function firstParagraphOf(range) {
	var elements = range.getRange().getRangeElements();
	for (var i = 0; i < elements.length; i++) {
		var element = elements[i].getElement();
		if (!element) continue;
		if (element.getType && element.getType() === "PARAGRAPH") {
			return element;
		}
		var paragraph = element.asParagraph ? element.asParagraph() : null;
		if (paragraph) return paragraph;
	}
	return null;
}

/**
 * Create the named range that binds a slot to its paragraph.
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {string} name
 * @param {object} paragraph
 */
function bindRange(doc, name, paragraph) {
	var range = doc.newRange().addElement(paragraph).build();
	doc.addNamedRange(name, range);
}

/**
 * Bind every slot paragraph, plus optional headings.
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {Object<string, object>} slotParagraphs
 * @param {Object<string, object>} headingParagraphs sonnet number -> paragraph
 */
function bindRanges(doc, slotParagraphs, headingParagraphs) {
	var keys = Object.keys(slotParagraphs);
	for (var i = 0; i < keys.length; i++) {
		bindRange(doc, LINE_RANGE_PREFIX + keys[i], slotParagraphs[keys[i]]);
	}
	var heads = Object.keys(headingParagraphs || {});
	for (var h = 0; h < heads.length; h++) {
		bindRange(doc, HEAD_RANGE_PREFIX + heads[h], headingParagraphs[heads[h]]);
	}
}

/**
 * @param {GoogleAppsScript.Document.Document} doc
 * @return {number} paragraphs bound to line ranges
 */
function countBoundSlots(doc) {
	return Object.keys(readBoundSlots(doc)).length;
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
