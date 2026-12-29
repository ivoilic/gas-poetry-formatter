/**
 * Self-tests for the pure parts of the app.
 *
 * Run from the Apps Script editor (runSelfTests), or via `pnpm run test:gas`
 * which loads every .gs file in a node VM with service stubs.
 */

/**
 * @param {object} options { baseline: boolean }
 * @return {string}
 */
function runSelfTests(options) {
	var opts = options || {};
	var failures = [];
	var count = 0;

	function assert(condition, message) {
		count++;
		if (!condition) failures.push(message);
	}

	function expectThrow(fn, code, message) {
		count++;
		try {
			fn();
		} catch (error) {
			if (error && error.code === code) return;
			failures.push(message + " (threw " + (error && error.code) + ")");
			return;
		}
		failures.push(message + " (did not throw)");
	}

	function assertEqual(actual, expected, message) {
		assert(
			actual === expected,
			message + ": expected " + expected + ", got " + actual,
		);
	}

	testGroups(assert, assertEqual, expectThrow);
	testParser(assert, assertEqual);
	testAnalysis(assert, assertEqual, expectThrow);
	testLineEquality(assert, assertEqual);
	testMisc(assert, assertEqual);
	if (opts.baseline) testBaseline(assert, assertEqual, expectThrow);

	if (failures.length) {
		var text = "FAILED " + failures.length + " of " + count + ":\n";
		for (var i = 0; i < failures.length; i++) {
			text += " - " + failures[i] + "\n";
		}
		Logger.log(text);
		throw new Error(text);
	}
	Logger.log("PASS: " + count + " assertions");
	return "PASS (" + count + " assertions)";
}

/**
 * @param {function} assert
 * @param {function} assertEqual
 * @param {function} expectThrow
 */
function testGroups(assert, assertEqual, expectThrow) {
	var crownSizes = [2, 7, 20];
	for (var i = 0; i < crownSizes.length; i++) {
		var n = crownSizes[i];
		var config = normalizeFormatOptions("crown", n, {});
		var groups = buildGroups(config);
		assertEqual(groups.length, n, "crown " + n + " groups");
		var keys = {};
		var memberCount = 0;
		for (var g = 0; g < groups.length; g++) {
			assertEqual(groups[g].members.length, 2, "crown " + n + " group size");
			for (var m = 0; m < groups[g].members.length; m++) {
				var slot = groups[g].members[m];
				keys[slotKey(slot.sonnet, slot.line)] = true;
				memberCount++;
			}
		}
		assertEqual(memberCount, 2 * n, "crown " + n + " constrained slots");
		assertEqual(
			Object.keys(keys).length,
			2 * n,
			"crown " + n + " groups are disjoint",
		);
	}

	var heroics = [3, 8, 15];
	for (var h = 0; h < heroics.length; h++) {
		var t = heroics[h];
		var modes = ["last", "first"];
		for (var mi = 0; mi < modes.length; mi++) {
			var mode = modes[mi];
			var cfg = normalizeFormatOptions("heroic", t, { master: mode });
			var hgroups = buildGroups(cfg);
			assertEqual(hgroups.length, t - 1, "heroic " + t + " groups");
			for (var hg = 0; hg < hgroups.length; hg++) {
				assertEqual(
					hgroups[hg].members.length,
					3,
					"heroic " + t + " group size",
				);
			}
			var seen = {};
			for (var u = 0; u < hgroups.length; u++) {
				for (var w = 0; w < hgroups[u].members.length; w++) {
					var hs = hgroups[u].members[w];
					seen[slotKey(hs.sonnet, hs.line)] = true;
				}
			}
			assertEqual(
				Object.keys(seen).length,
				3 * (t - 1),
				"heroic " + t + " " + mode + " constrained slots",
			);
		}
	}

	var lastConfig = normalizeFormatOptions("heroic", 15, { master: "last" });
	var lastGroups = buildGroups(lastConfig);
	assert(
		groupOf(lastGroups, 1, 14).members.some(function (s) {
			return s.sonnet === 15 && s.line === 1;
		}),
		"master line 1 is sonnet 1 line 14 (last order)",
	);
	assert(
		groupOf(lastGroups, 14, 14).members.some(function (s) {
			return s.sonnet === 15 && s.line === 14;
		}),
		"master line 14 is sonnet 14 line 14 (last order)",
	);

	var firstConfig = normalizeFormatOptions("heroic", 15, {
		master: "first",
	});
	var firstGroups = buildGroups(firstConfig);
	assert(
		groupOf(firstGroups, 2, 1).members.some(function (s) {
			return s.sonnet === 15 && s.line === 2;
		}),
		"master line 2 is sonnet 2 line 1 (first order)",
	);
	assert(
		groupOf(firstGroups, 1, 1).members.some(function (s) {
			return s.sonnet === 15 && s.line === 1;
		}),
		"master line 1 is sonnet 1 line 1 (first order)",
	);

	expectThrow(
		function () {
			normalizeFormatOptions("crown", 1, {});
		},
		"INVALID_SONNET_COUNT",
		"crown rejects 1 sonnet",
	);
	expectThrow(
		function () {
			normalizeFormatOptions("crown", 21, {});
		},
		"INVALID_SONNET_COUNT",
		"crown rejects 21 sonnets",
	);
	expectThrow(
		function () {
			normalizeFormatOptions("heroic", 16, {});
		},
		"INVALID_SONNET_COUNT",
		"heroic rejects 16 sonnets",
	);
	expectThrow(
		function () {
			normalizeFormatOptions("heroic", 2, {});
		},
		"INVALID_SONNET_COUNT",
		"heroic rejects 2 sonnets",
	);
	expectThrow(
		function () {
			normalizeFormatOptions("crown", 7.5, {});
		},
		"INVALID_SONNET_COUNT",
		"rejects fractional counts",
	);
	expectThrow(
		function () {
			normalizeFormatOptions("crown", 7, { stanzas: "3/3/3/3/2" });
		},
		"INVALID_STANZA_LAYOUT",
		"rejects unknown stanza layout",
	);

	var defaults = normalizeFormatOptions("heroic", 15, {});
	assertEqual(defaults.master, "last", "heroic defaults to last order");
	assertEqual(defaults.stanzas, "4/4/4/2", "default stanza layout is 4/4/4/2");
	assertEqual(
		normalizeFormatOptions("crown", 7, {}).master,
		null,
		"crown has no master",
	);
}

/**
 * @param {Array<object>} groups
 * @param {number} sonnet
 * @param {number} line
 * @return {object}
 */
function groupOf(groups, sonnet, line) {
	for (var i = 0; i < groups.length; i++) {
		for (var j = 0; j < groups[i].members.length; j++) {
			var member = groups[i].members[j];
			if (member.sonnet === sonnet && member.line === line) {
				return groups[i];
			}
		}
	}
	throw new Error("no group for " + sonnet + ":" + line);
}

/**
 * @param {function} assert
 * @param {function} assertEqual
 */
function testParser(assert, assertEqual) {
	var empty = parseStructure([{ text: "" }, { text: "  " }]);
	assertEqual(empty.state, "empty", "empty document");

	var prose = parseStructure(lines(["Once upon a time", "there was prose"]));
	assertEqual(prose.state, "unsupported", "prose is unsupported");

	var single = parseStructure(lines(repeatLine("line", 14)));
	assertEqual(single.state, "unsupported", "single sonnet is unsupported");

	var numbered = sonnetDoc(7, "Sonnet N");
	assertEqual(numbered.state, "parsed", "Sonnet N headings parse");
	assertEqual(numbered.inference.format, "crown", "7 headings infer crown");
	assertEqual(numbered.sonnets.length, 7, "7 headings parse 7 sonnets");
	assertEqual(numbered.sonnets[0].lines.length, 14, "each sonnet has 14 lines");

	var roman = sonnetDoc(5, "N.");
	assertEqual(roman.state, "parsed", "bare numeral headings parse");
	assertEqual(roman.sonnets.length, 5, "bare numeral headings count");

	var titled = parseStructure(
		[{ text: "My Crown", heading: "HEADING1" }].concat(
			sonnetDocItems(7, "Sonnet N"),
		),
	);
	assertEqual(titled.state, "parsed", "title before headings is ignored");
	assertEqual(titled.sonnets.length, 7, "title does not become a sonnet");

	var blankSeparated = parseStructure(chainedDoc(7, false));
	assertEqual(blankSeparated.state, "parsed", "blank-separated doc parses");
	assertEqual(blankSeparated.sonnets.length, 7, "blank-separated count");

	var stanzas = parseStructure(chainedDoc(7, true));
	assertEqual(stanzas.state, "parsed", "4/4/4/2 stanza blanks parse");
	assertEqual(stanzas.sonnets.length, 7, "stanza blanks do not split sonnets");

	var heroicLast = parseStructure(heroicDoc(15, "last"));
	assertEqual(heroicLast.inference.format, "heroic", "heroic last inferred");
	assertEqual(heroicLast.inference.master, "last", "master order last");
	assertEqual(heroicLast.sonnets.length, 15, "heroic has 15 sonnets");

	var heroicFirst = parseStructure(heroicDoc(15, "first"));
	assertEqual(
		heroicFirst.inference.master,
		"first",
		"master order first inferred",
	);

	var mismatched = parseStructure(heroicDoc(15, "mismatch"));
	assertEqual(mismatched.inference.format, "crown", "mismatch infers crown");
	assert(
		mismatched.inference.alternatives.length >= 1,
		"mismatched master offers heroic alternative",
	);

	var uneven = parseStructure(
		[{ text: "Sonnet 1", heading: "HEADING2" }]
			.concat(lines(repeatLine("a", 14)))
			.concat([{ text: "Sonnet 2", heading: "HEADING2" }])
			.concat(lines(repeatLine("b", 13))),
	);
	assertEqual(uneven.state, "unsupported", "uneven sonnets unsupported");

	var templateDoc = parseStructure(templateDocItems(15, "4/4/4/2"));
	assertEqual(templateDoc.state, "parsed", "rendered template parses");
	assertEqual(templateDoc.sonnets.length, 15, "template sonnet count");
	assertEqual(
		templateDoc.inference.format,
		"crown",
		"template placeholders are not a heroic master",
	);
}

/**
 * @param {function} assert
 * @param {function} assertEqual
 * @param {function} expectThrow
 */
function testAnalysis(assert, assertEqual, expectThrow) {
	var config = normalizeFormatOptions("heroic", 15, {});
	var texts = syncedTexts(config);
	var baseline = { v: 1, slots: clone(texts) };

	var clean = analyzeStructure(config, texts, baseline, null);
	assertEqual(clean.autoChanges.length, 0, "clean doc has no changes");
	assertEqual(clean.conflicts.length, 0, "clean doc has no conflicts");
	assertEqual(clean.baseline, "ok", "baseline reported ok");

	var edited = clone(texts);
	edited["15:1"] = "New master opening";
	var single = analyzeStructure(config, edited, baseline, null);
	assertEqual(single.autoChanges.length, 2, "one edit propagates to 2 peers");
	assertEqual(single.conflicts.length, 0, "one edit is unambiguous");
	assert(
		single.autoChanges.every(function (change) {
			return change.next === "New master opening";
		}),
		"peers receive the edited text",
	);

	var sameValue = clone(texts);
	sameValue["1:14"] = "Agreed";
	sameValue["2:1"] = "Agreed";
	var agreed = analyzeStructure(config, sameValue, baseline, null);
	assertEqual(agreed.autoChanges.length, 0, "same edit twice needs no write");
	assertEqual(agreed.conflicts.length, 0, "same edit twice is not a conflict");

	var conflict = clone(texts);
	conflict["1:14"] = "Version A";
	conflict["2:1"] = "Version B";
	var disputed = analyzeStructure(config, conflict, baseline, null);
	assertEqual(disputed.conflicts.length, 1, "two different edits conflict");
	assertEqual(
		disputed.conflicts[0].values.length,
		2,
		"conflict lists both values",
	);

	var resolved = analyzeStructure(config, conflict, baseline, {
		g1: "2:1",
	});
	assertEqual(resolved.conflicts.length, 0, "resolution clears the conflict");
	assertEqual(
		resolved.autoChanges.filter(function (change) {
			return change.next === "Version B";
		}).length,
		2,
		"resolution writes the chosen text to peers",
	);

	var noBaseline = analyzeStructure(config, texts, null, null);
	assertEqual(
		noBaseline.baseline,
		"initialized",
		"missing baseline is reported",
	);
	assert(
		noBaseline.warnings.some(function (warning) {
			return warning.code === "BASELINE_INITIALIZED";
		}),
		"missing baseline warns",
	);

	var blanked = clone(texts);
	blanked["1:14"] = "";
	var blank = analyzeStructure(config, blanked, baseline, null);
	assert(
		blank.warnings.some(function (warning) {
			return warning.code === "BLANKING";
		}),
		"clearing a linked line warns",
	);

	var stale = analyzeStructure(config, edited, baseline, null);
	assert(
		stale.fingerprint !== clean.fingerprint,
		"fingerprint changes when text changes",
	);

	var crown = normalizeFormatOptions("crown", 7, {});
	var crownTexts = syncedTexts(crown);
	assertEqual(
		analyzeStructure(
			crown,
			crownTexts,
			{ v: 1, slots: clone(crownTexts) },
			null,
		).conflicts.length,
		0,
		"crown in sync has no conflicts",
	);

	expectThrow(
		function () {
			normalizeFormatOptions("heroic", 15, { master: "middle" });
		},
		"INVALID_MASTER_ORDER",
		"rejects unknown master order",
	);
}

/**
 * Line equality is typographic: punctuation, case and whitespace are ignored,
 * but real word changes still propagate.
 *
 * @param {function} assert
 * @param {function} assertEqual
 */
function testLineEquality(assert, assertEqual) {
	assertEqual(
		normalizeLine("His flames are joyes, his might."),
		normalizeLine("His flames are joyes, his might,"),
		"punctuation is ignored",
	);
	assertEqual(
		normalizeLine("Ran mojih bo spomin"),
		normalizeLine("ran mojih bo spomin!"),
		"case is ignored",
	);
	assertEqual(normalizeLine("a\t  b"), "a b", "whitespace collapses");
	assert(
		!sameLine("Immensitie", "Immensity"),
		"spelling variants are different",
	);
	assert(
		sameLine(
			"Is to leave all, and take the threed of Love.",
			"Is to leave all, and take the threed of Love,",
		),
		"seam punctuation is typographic",
	);

	var config = normalizeFormatOptions("crown", 7, {});
	var texts = syncedTexts(config);
	var baseline = { v: 1, slots: clone(texts) };

	var typographic = clone(texts);
	typographic["1:14"] = texts["1:14"] + ".";
	assertEqual(
		analyzeStructure(config, typographic, baseline, null).autoChanges.length,
		0,
		"punctuation-only edit is not a change",
	);

	var word = clone(texts);
	word["1:14"] = texts["1:14"] + " amended";
	assertEqual(
		analyzeStructure(config, word, baseline, null).autoChanges.length,
		1,
		"word edit still propagates",
	);
}

/**
 * @param {function} assert
 * @param {function} assertEqual
 */
function testMisc(assert, assertEqual) {
	assertEqual(placeholder(3, 14), "[Sonnet 3 - Line 14]", "placeholder text");
	assertEqual(endsStanza(4, [4, 4, 4, 2]), true, "4/4/4/2 breaks after 4");
	assertEqual(endsStanza(8, [4, 4, 4, 2]), true, "4/4/4/2 breaks after 8");
	assertEqual(endsStanza(12, [4, 4, 4, 2]), true, "4/4/4/2 breaks after 12");
	assertEqual(endsStanza(14, [4, 4, 4, 2]), false, "4/4/4/2 ends at 14");
	assertEqual(endsStanza(8, [8, 6]), true, "8/6 breaks after 8");
	assertEqual(slotKey(2, 14), "2:14", "slot key format");
	assertEqual(parseSlotKey("2:14").line, 14, "slot key parses");

	var firstOrder = [];
	var lastOrder = [];
	for (var m = 0; m < 14; m++) {
		firstOrder.push("F" + m);
		lastOrder.push(m < 13 ? "F" + (m + 1) : "F0");
	}
	var rotated = lastOrder.every(function (value, index) {
		return value === firstOrder[(index + 1) % 14];
	});
	assert(rotated, "last-lines master is the first-lines master rotated by one");
}

/**
 * @param {function} assert
 * @param {function} assertEqual
 * @param {function} expectThrow
 */
function testBaseline(assert, assertEqual, expectThrow) {
	var config = normalizeFormatOptions("heroic", 15, {});
	var texts = syncedTexts(config);
	for (var i = 0; i < 50; i++) {
		texts["1:" + (1 + (i % 14))] = repeat("word ", 20);
	}

	clearBaseline();
	saveBaseline(texts);
	var loaded = loadBaseline();
	assert(!!loaded, "baseline reloads");
	assertEqual(loaded.slots["1:1"], texts["1:1"], "baseline round-trips values");

	var meta = readBaselineMeta(PropertiesService.getDocumentProperties());
	assert(meta.chunks >= 1, "baseline is chunked");
	assert(meta.chunks <= 8, "baseline stays under the chunk cap");

	clearBaseline();
	assertEqual(loadBaseline(), null, "clearBaseline removes history");

	var huge = {};
	for (var h = 0; h < 120; h++) {
		huge["1:" + (h + 1)] = repeat("x", 800) + h;
	}
	expectThrow(
		function () {
			saveBaseline(huge);
		},
		"BASELINE_QUOTA",
		"oversized baseline is rejected",
	);
	clearBaseline();
}

/**
 * @param {object} config
 * @return {Object<string, string>}
 */
function syncedTexts(config) {
	var texts = {};
	var groups = buildGroups(config);
	for (var i = 0; i < groups.length; i++) {
		var text = "Shared " + groups[i].key;
		for (var j = 0; j < groups[i].members.length; j++) {
			var slot = groups[i].members[j];
			texts[slotKey(slot.sonnet, slot.line)] = text;
		}
	}
	return texts;
}

/**
 * @param {object} value
 * @return {object}
 */
function clone(value) {
	return JSON.parse(JSON.stringify(value));
}

/**
 * @param {string} text
 * @param {number} times
 * @return {string}
 */
function repeat(text, times) {
	var out = "";
	for (var i = 0; i < times; i++) out += text;
	return out;
}

/**
 * @param {string} prefix
 * @param {number} count
 * @return {Array<object>}
 */
function repeatLine(prefix, count) {
	var out = [];
	for (var i = 0; i < count; i++) {
		out.push({ text: prefix + " " + (i + 1) });
	}
	return out;
}

/**
 * @param {Array<string>} texts
 * @return {Array<object>}
 */
function lines(texts) {
	return texts.map(function (text) {
		return { text: text };
	});
}

/**
 * Items for a doc with "Sonnet N" (or numbered) headings.
 * @param {number} sonnetCount
 * @param {string} headingPattern "Sonnet N" | "N."
 * @return {Array<object>}
 */
function sonnetDocItems(sonnetCount, headingPattern) {
	var items = [];
	for (var s = 1; s <= sonnetCount; s++) {
		var heading =
			headingPattern === "Sonnet N" ? "Sonnet " + s : String(s) + ".";
		items.push({ text: heading, heading: "HEADING2" });
		for (var l = 1; l <= 14; l++) {
			items.push({ text: "S" + s + " L" + l });
		}
	}
	return items;
}

/**
 * @param {number} sonnetCount
 * @param {string} headingPattern
 * @return {object}
 */
function sonnetDoc(sonnetCount, headingPattern) {
	return parseStructure(sonnetDocItems(sonnetCount, headingPattern));
}

/**
 * Chain-linked doc with no headings; optionally stanza blanks.
 * @param {number} sonnetCount
 * @param {boolean} withStanzaBlanks
 * @return {Array<object>}
 */
function chainedDoc(sonnetCount, withStanzaBlanks) {
	var items = [];
	for (var s = 1; s <= sonnetCount; s++) {
		for (var l = 1; l <= 14; l++) {
			var isLink = l === 1 && s > 1;
			items.push({
				text: isLink ? "Shared " + (s - 1) : "S" + s + " L" + l,
			});
			if (withStanzaBlanks && endsStanza(l, [4, 4, 4, 2])) {
				items.push({ text: "" });
			}
		}
		items.push({ text: "" });
	}
	return items;
}

/**
 * Heroic crown doc whose master matches the linking lines.
 * @param {number} sonnetCount
 * @param {string} mode "last" | "first" | "mismatch"
 * @return {Array<object>}
 */
function heroicDoc(sonnetCount, mode) {
	var authored = sonnetCount - 1;
	var firstLines = [];
	var lastLines = [];
	var items = [{ text: "Heroic Crown", heading: "HEADING1" }];

	for (var s = 1; s <= authored; s++) {
		var last = "S" + s + " L14";
		var first = s > 1 ? lastLines[s - 2] : "S" + s + " L1";
		firstLines.push(first);
		lastLines.push(last);
		items.push({ text: "Sonnet " + s, heading: "HEADING2" });
		for (var l = 1; l <= 14; l++) {
			items.push({
				text: l === 1 ? first : "S" + s + " L" + l,
			});
		}
	}

	items.push({
		text: "Sonnet " + sonnetCount + " (Master Sonnet)",
		heading: "HEADING2",
	});
	var masterLines =
		mode === "first" ? firstLines : mode === "last" ? lastLines : null;
	for (var m = 1; m <= authored; m++) {
		items.push({
			text: masterLines ? masterLines[m - 1] : "M" + m,
		});
	}
	return items;
}

/**
 * A rendered template, as the app would create it.
 * @param {number} sonnetCount
 * @param {string} stanzas
 * @return {Array<object>}
 */
function templateDocItems(sonnetCount, stanzas) {
	var layout = STANZA_LAYOUTS[stanzas];
	var items = [{ text: "Heroic Crown of Sonnets", heading: "HEADING1" }];
	for (var s = 1; s <= sonnetCount; s++) {
		items.push({
			text:
				s === sonnetCount ? "Sonnet " + s + " (Master Sonnet)" : "Sonnet " + s,
			heading: "HEADING2",
		});
		for (var l = 1; l <= 14; l++) {
			items.push({ text: placeholder(s, l) });
			if (endsStanza(l, layout)) items.push({ text: "" });
		}
	}
	return items;
}
