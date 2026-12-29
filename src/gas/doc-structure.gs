/**
 * Document structure: config, state detection, template rendering, binding,
 * drift detection, and repair.
 */

var CONFIG_KEY = "pf:config";

/**
 * @return {?object}
 */
function readConfig() {
	var raw = PropertiesService.getDocumentProperties().getProperty(CONFIG_KEY);
	if (!raw) return null;
	var config;
	try {
		config = JSON.parse(raw);
	} catch (err) {
		return null;
	}
	if (!config || config.v !== 1 || !FORMAT_DEFS[config.format]) return null;
	return config;
}

/**
 * @param {{format: string, sonnets: number, master: ?string, stanzas: string}} config
 */
function writeConfig(config) {
	PropertiesService.getDocumentProperties().setProperty(
		CONFIG_KEY,
		JSON.stringify({
			v: 1,
			format: config.format,
			master: config.master || null,
			sonnets: config.sonnets,
			stanzas: config.stanzas || DEFAULT_STANZA_LAYOUT,
			boundAt: new Date().toISOString(),
		}),
	);
}

/**
 * Paragraph metadata for the pure parser.
 * @param {Array<object>} rows
 * @return {Array<{text: string, heading: string}>}
 */
function parserInput(rows) {
	var input = [];
	for (var i = 0; i < rows.length; i++) {
		input.push({
			text: rows[i].text,
			heading: rows[i].heading,
		});
	}
	return input;
}

/**
 * Current document state, as surfaced to the UI.
 * @return {object}
 */
function detectState() {
	var doc = activeDocument();
	var rows = readParagraphs(doc);
	var parsed = parseStructure(parserInput(rows));
	var config = readConfig();
	var base = {
		title: doc.getName(),
		url: doc.getUrl(),
	};

	if (!config) {
		if (parsed.state === "empty") {
			return merge(base, { state: "empty" });
		}
		if (parsed.state === "unsupported") {
			return merge(base, {
				state: "unsupported",
				reason: parsed.reason,
			});
		}
		return merge(base, {
			state: "parsed",
			inferred: parsed.inference,
			previews: structurePreviews(parsed),
		});
	}

	var expected = config.sonnets * LINES_PER_SONNET;
	var structureOk =
		parsed.state === "parsed" && parsed.sonnets.length === config.sonnets;
	var boundCount = Object.keys(readBoundSlots(doc)).length;
	var boundInfo = {
		format: config.format,
		masterSource: config.master,
		sonnetCount: config.sonnets,
		lineCount: expected,
		groups: buildGroups(config),
	};

	if (structureOk && boundCount >= expected) {
		return merge(base, merge(boundInfo, { state: "bound" }));
	}
	return merge(
		base,
		merge(boundInfo, {
			state: "drift",
			reason: structureOk
				? "The document layout changed; line links need to be rebuilt."
				: "The document no longer matches the bound structure. Re-detect or repair it.",
		}),
	);
}

/**
 * @param {object} a
 * @param {object} b
 * @return {object}
 */
function merge(a, b) {
	var out = {};
	var keys = Object.keys(a).concat(Object.keys(b));
	for (var i = 0; i < keys.length; i++) {
		var key = keys[i];
		if (b[key] !== undefined) out[key] = b[key];
		else if (a[key] !== undefined) out[key] = a[key];
	}
	return out;
}

/**
 * Render a template into the document and bind it.
 *
 * `replaceExisting` is the explicit "new poem in this document" path: it
 * discards the current structure (named ranges, config, baseline, body) after
 * the UI has confirmed the replacement. Without it, templates are only allowed
 * in an empty document.
 *
 * @param {string} format
 * @param {number} sonnets
 * @param {object} options
 * @param {boolean} replaceExisting
 * @return {object}
 */
function createTemplate(format, sonnets, options, replaceExisting) {
	return withScriptLock(function () {
		var doc = activeDocument();
		if (!replaceExisting && detectState().state !== "empty") {
			throw apiError_(
				"NOT_EMPTY",
				"This document already has content. Templates are only created in an empty document.",
			);
		}

		var config = normalizeFormatOptions(format, sonnets, options);

		if (replaceExisting) {
			removeBoundRanges(doc);
			clearBaseline();
		}

		var body = doc.getBody();
		body.clear();

		var layout = STANZA_LAYOUTS[config.stanzas];
		var slots = {};
		var texts = {};
		var heads = {};
		var def = formatDef(config.format);

		var title = body.appendParagraph(def.label);
		title.setHeading(DocumentApp.ParagraphHeading.HEADING1);

		for (var s = 1; s <= config.sonnets; s++) {
			var headingText =
				def.hasMaster && s === config.sonnets
					? "Sonnet " + s + " (Master Sonnet)"
					: "Sonnet " + s;
			var heading = body.appendParagraph(headingText);
			heading.setHeading(DocumentApp.ParagraphHeading.HEADING2);
			heads[String(s)] = heading;

			for (var l = 1; l <= LINES_PER_SONNET; l++) {
				var text = placeholder(s, l);
				var paragraph = body.appendParagraph(text);
				slots[slotKey(s, l)] = paragraph;
				texts[slotKey(s, l)] = text;
				if (endsStanza(l, layout)) {
					body.appendParagraph("");
				}
			}
		}

		bindRanges(doc, slots, heads);
		writeConfig(config);
		// Placeholders become the baseline so the first sync is a no-op instead of
		// copying one placeholder over another.
		saveBaseline(texts);

		return {
			format: config.format,
			sonnets: config.sonnets,
			slotsCreated: Object.keys(slots).length,
		};
	});
}

/**
 * @param {number} sonnet
 * @param {number} line
 * @return {string}
 */
function placeholder(sonnet, line) {
	return "[Sonnet " + sonnet + " - Line " + line + "]";
}

/**
 * Parse the active document and return a confirmation candidate.
 * @return {object}
 */
function detectStructure() {
	var doc = activeDocument();
	var rows = readParagraphs(doc);
	var parsed = parseStructure(parserInput(rows));
	var state = detectState();

	if (parsed.state === "unsupported") {
		throw apiError_("PARSE_FAILED", parsed.reason);
	}
	if (parsed.state === "empty") {
		throw apiError_(
			"EMPTY_DOCUMENT",
			"The document is empty. Create a template instead.",
		);
	}

	return {
		state: state.state,
		title: state.title,
		url: state.url,
		inferred: parsed.inference,
		previews: structurePreviews(parsed),
		fingerprint: structureFingerprint(parsed),
		bound: state.state === "bound" || state.state === "drift",
	};
}

/**
 * Bind a confirmed parse to the document.
 *
 * @param {string} format
 * @param {object} options
 * @param {string} fingerprint from detectStructure
 * @return {object}
 */
function bindStructure(format, options, fingerprint) {
	return withScriptLock(function () {
		var doc = activeDocument();
		var rows = readParagraphs(doc);
		var parsed = parseStructure(parserInput(rows));
		if (parsed.state !== "parsed") {
			throw apiError_(
				"PARSE_FAILED",
				parsed.reason || "The document structure could not be confirmed.",
			);
		}
		if (structureFingerprint(parsed) !== fingerprint) {
			throw apiError_(
				"STALE",
				"The document changed while you were reviewing it. Refresh and confirm again.",
			);
		}

		var config = normalizeFormatOptions(
			format,
			options && options.sonnets ? options.sonnets : parsed.sonnets.length,
			options || {},
		);
		if (config.sonnets !== parsed.sonnets.length) {
			throw apiError_(
				"STRUCTURE_MISMATCH",
				"The confirmed sonnet count no longer matches the document.",
			);
		}

		var slots = {};
		var heads = {};
		for (var s = 0; s < parsed.sonnets.length; s++) {
			var sonnet = parsed.sonnets[s];
			for (var l = 0; l < sonnet.lines.length; l++) {
				var row = rows[sonnet.lines[l].index];
				slots[slotKey(s + 1, l + 1)] = row.paragraph;
			}
			if (sonnet.headingIndex !== null) {
				heads[String(s + 1)] = rows[sonnet.headingIndex].paragraph;
			}
		}

		removeBoundRanges(doc);
		bindRanges(doc, slots, heads);
		writeConfig(config);
		clearBaseline();

		return {
			format: config.format,
			masterSource: config.master,
			sonnets: config.sonnets,
			slotsCreated: Object.keys(slots).length,
		};
	});
}

/**
 * Remove existing slot/head ranges so they can be rebuilt.
 * @param {GoogleAppsScript.Document.Document} doc
 */
function removeBoundRanges(doc) {
	var ranges = doc.getNamedRanges();
	for (var i = 0; i < ranges.length; i++) {
		var name = ranges[i].getName();
		if (
			name.indexOf(LINE_RANGE_PREFIX) === 0 ||
			name.indexOf(HEAD_RANGE_PREFIX) === 0
		) {
			ranges[i].remove();
		}
	}
}

/**
 * Re-detect and rebind, keeping the existing configuration.
 * @return {object}
 */
function repairStructure() {
	return withScriptLock(function () {
		var doc = activeDocument();
		var config = readConfig();
		if (!config) {
			throw apiError_(
				"STRUCTURE_NOT_BOUND",
				"This document has no confirmed structure yet.",
			);
		}
		var rows = readParagraphs(doc);
		var parsed = parseStructure(parserInput(rows));
		if (parsed.state !== "parsed" || parsed.sonnets.length !== config.sonnets) {
			throw apiError_(
				"PARSE_FAILED",
				parsed.reason ||
					"The document no longer matches its confirmed structure.",
			);
		}

		var slots = {};
		var heads = {};
		for (var s = 0; s < parsed.sonnets.length; s++) {
			var sonnet = parsed.sonnets[s];
			for (var l = 0; l < sonnet.lines.length; l++) {
				slots[slotKey(s + 1, l + 1)] = rows[sonnet.lines[l].index].paragraph;
			}
			if (sonnet.headingIndex !== null) {
				heads[String(s + 1)] = rows[sonnet.headingIndex].paragraph;
			}
		}

		var missing = missingSlots(config, readBoundSlots(doc));
		removeBoundRanges(doc);
		bindRanges(doc, slots, heads);
		return { repaired: Object.keys(slots).length, missingSlots: missing };
	});
}

/**
 * @param {object} config
 * @param {Object<string, object>} boundSlots
 * @return {Array<{sonnet: number, line: number}>}
 */
function missingSlots(config, boundSlots) {
	var missing = [];
	var slots = allSlots(config);
	for (var i = 0; i < slots.length; i++) {
		var key = slotKey(slots[i].sonnet, slots[i].line);
		if (!boundSlots[key]) missing.push(slots[i]);
	}
	return missing;
}

/**
 * Resolve every slot to its paragraph, for sync.
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {object} config
 * @return {Object<string, object>}
 */
function resolveSlots(doc, config) {
	var bound = readBoundSlots(doc);
	var missing = missingSlots(config, bound);
	if (missing.length) {
		throw apiError_(
			"STRUCTURE_NOT_BOUND",
			"The document structure is out of date. Rebuild the structure, then sync again.",
		);
	}
	return bound;
}
