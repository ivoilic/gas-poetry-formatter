/**
 * Structure parsing: turn paragraph metadata into sonnet/line slots.
 *
 * Pure module. Input is a plain array of { text, heading, isListItem } so the
 * parser can be exercised from self-tests and from the node harness without
 * DocumentApp. The parser never writes and never guesses silently: it returns
 * either a validated structure candidate or an actionable reason.
 */

var SONNET_HEADING_RE =
	/^sonnet\s+(\d{1,2}|[ivxlcdm]{1,7})\s*(?:[.)\-–—(].*)?$/i;
var BARE_NUMERAL_RE = /^(\d{1,2}|[ivxlcdm]{1,7})[.):]?$/i;

/**
 * @param {Array<{text: string, heading?: string, isListItem?: boolean}>} paragraphs
 * @return {object} { state, reason, sonnets, inference }
 */
function parseStructure(paragraphs) {
	var items = [];
	for (var i = 0; i < paragraphs.length; i++) {
		var source = paragraphs[i] || {};
		var text = String(source.text == null ? "" : source.text);
		if (!text.trim()) continue;
		var heading = String(source.heading || "");
		items.push({
			index: i,
			text: text,
			isHeading: /^HEADING/.test(heading),
			isListItem: !!source.isListItem,
		});
	}

	if (!items.length) {
		return {
			state: "empty",
			reason: "The document has no text yet.",
			sonnets: [],
		};
	}

	var sections = sectionsFromHeadings(items);
	if (!sections) {
		sections = sectionsFromLineCount(items);
	}
	if (!sections) {
		return {
			state: "unsupported",
			reason:
				'Could not find sonnet boundaries. Start each sonnet with a heading such as "Sonnet 1", or keep exactly 14 non-empty lines per sonnet.',
			sonnets: [],
		};
	}

	var sonnets = [];
	for (var s = 0; s < sections.length; s++) {
		sonnets.push({
			lines: sections[s].lines.map(function (item) {
				return { index: item.index, text: item.text };
			}),
			headingIndex: sections[s].headingIndex,
		});
	}

	var inference = inferFormat(sonnets);
	return {
		state: "parsed",
		reason: "",
		sonnets: sonnets,
		inference: inference,
	};
}

/**
 * Number named in a sonnet heading, or null.
 * @param {{text: string, isHeading: boolean}} item
 * @return {?number}
 */
function sonnetHeadingNumber(item) {
	var text = String(item.text).trim();
	var match = SONNET_HEADING_RE.exec(text);
	if (match) return parseNumeral(match[1]);
	if (BARE_NUMERAL_RE.test(text) && (item.isHeading || text.length <= 4)) {
		return parseNumeral(BARE_NUMERAL_RE.exec(text)[1]);
	}
	return null;
}

/**
 * @param {string} value
 * @return {?number}
 */
function parseNumeral(value) {
	if (/^\d+$/.test(value)) return Number(value);
	var roman = String(value).toUpperCase();
	var map = { I: 1, V: 5, X: 10, L: 50, C: 100, D: 500, M: 1000 };
	var total = 0;
	var previous = 0;
	for (var i = roman.length - 1; i >= 0; i--) {
		var current = map[roman.charAt(i)];
		if (!current) return null;
		if (current < previous) total -= current;
		else {
			total += current;
			previous = current;
		}
	}
	return total || null;
}

/**
 * Sections delimited by sequential sonnet headings.
 * @param {Array<object>} items
 * @return {?Array<{lines: Array<object>, headingIndex: ?number}>}
 */
function sectionsFromHeadings(items) {
	var starts = [];
	for (var i = 0; i < items.length; i++) {
		var number = sonnetHeadingNumber(items[i]);
		if (number !== null) starts.push({ at: i, number: number });
	}
	if (starts.length < 2) return null;

	for (var k = 0; k < starts.length; k++) {
		if (starts[k].number !== k + 1) return null;
	}

	var sections = [];
	for (var s = 0; s < starts.length; s++) {
		var from = starts[s].at + 1;
		var to = s + 1 < starts.length ? starts[s + 1].at : items.length;
		var lines = [];
		for (var j = from; j < to; j++) {
			if (sonnetHeadingNumber(items[j]) !== null) continue;
			lines.push(items[j]);
		}
		if (lines.length !== LINES_PER_SONNET) return null;
		sections.push({ lines: lines, headingIndex: items[starts[s].at].index });
	}
	return sections;
}

/**
 * Fallback: consecutive non-empty lines chunked into 14-line sonnets.
 * Tries the whole body first, then dropping a leading title line.
 * @param {Array<object>} items
 * @return {?Array<{lines: Array<object>, headingIndex: ?number}>}
 */
function sectionsFromLineCount(items) {
	var candidates = [items];
	if (items.length > 1) candidates.push(items.slice(1));

	for (var c = 0; c < candidates.length; c++) {
		var lines = candidates[c].filter(function (item) {
			return sonnetHeadingNumber(item) === null;
		});
		if (lines.length % LINES_PER_SONNET !== 0) continue;
		var count = lines.length / LINES_PER_SONNET;
		if (count < 2) continue;
		var sections = [];
		for (var s = 0; s < count; s++) {
			var chunk = lines.slice(
				s * LINES_PER_SONNET,
				(s + 1) * LINES_PER_SONNET,
			);
			if (chunk.length !== LINES_PER_SONNET) return null;
			sections.push({ lines: chunk, headingIndex: null });
		}
		return sections;
	}
	return null;
}

/**
 * @param {Array<{lines: Array<{text: string}>}>} sonnets
 * @return {object}
 */
function inferFormat(sonnets) {
	var total = sonnets.length;
	var authored = total - 1;
	var inference = {
		format: "crown",
		master: null,
		sonnets: total,
		alternatives: [],
	};

	if (authored >= 2) {
		var firstOrder = [];
		var lastOrder = [];
		for (var m = 1; m <= authored; m++) {
			firstOrder.push(sonnets[m - 1].lines[0].text);
			lastOrder.push(
				sonnets[m - 1].lines[LINES_PER_SONNET - 1].text,
			);
		}
		var masterLines = sonnets[total - 1].lines.map(function (line) {
			return line.text;
		});
		var matchesFirst = sameLines(masterLines, firstOrder);
		var matchesLast = sameLines(masterLines, lastOrder);

		if (matchesFirst && !matchesLast) {
			inference.format = "heroic";
			inference.master = "first";
		} else if (matchesLast) {
			inference.format = "heroic";
			inference.master = "last";
		}
	}

	var def = FORMAT_DEFS[inference.format];
	if (
		inference.format === "heroic" &&
		inference.sonnets > def.maxSonnets
	) {
		inference = {
			format: "crown",
			master: null,
			sonnets: total,
			alternatives: [],
		};
	}

	if (inference.format === "crown" && total >= 3) {
		inference.alternatives.push({
			format: "heroic",
			master: "last",
			sonnets: total,
			label: "Heroic crown — regenerate the master",
		});
	}

	return inference;
}

/**
 * @param {Array<string>} a
 * @param {Array<string>} b
 * @return {boolean}
 */
function sameLines(a, b) {
	if (a.length !== b.length) return false;
	for (var i = 0; i < a.length; i++) {
		if (String(a[i]).trim() !== String(b[i]).trim()) return false;
	}
	return true;
}

/**
 * Per-sonnet preview rows for the confirmation screen.
 * @param {object} parsed
 * @return {Array<{sonnet: number, firstLine: string, lastLine: string}>}
 */
function structurePreviews(parsed) {
	var rows = [];
	for (var i = 0; i < parsed.sonnets.length; i++) {
		var lines = parsed.sonnets[i].lines;
		rows.push({
			sonnet: i + 1,
			firstLine: lines[0] ? lines[0].text : "",
			lastLine: lines[lines.length - 1] ? lines[lines.length - 1].text : "",
		});
	}
	return rows;
}

/**
 * MD5 of the parsed slot texts, used to confirm the same structure is bound.
 * @param {object} parsed
 * @return {string}
 */
function structureFingerprint(parsed) {
	var parts = [];
	for (var s = 0; s < parsed.sonnets.length; s++) {
		for (var l = 0; l < parsed.sonnets[s].lines.length; l++) {
			parts.push(
				s + 1 + ":" + (l + 1) + ":" + parsed.sonnets[s].lines[l].text,
			);
		}
	}
	return md5Hex(parts.join("\u0000"));
}
