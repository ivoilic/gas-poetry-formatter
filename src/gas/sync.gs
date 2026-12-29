/**
 * Bidirectional sync: compare the document against the last-synced baseline,
 * decide a winner per equivalence group, and write only the lines that differ.
 */

/**
 * Keys that participate in a link group. Unconstrained lines never need reading
 * or storing, which keeps polling cheap.
 *
 * @param {object} config
 * @return {Array<string>}
 */
function constrainedSlotKeys(config) {
	var groups = buildGroups(config);
	var seen = {};
	var keys = [];
	for (var i = 0; i < groups.length; i++) {
		for (var j = 0; j < groups[i].members.length; j++) {
			var member = groups[i].members[j];
			var key = slotKey(member.sonnet, member.line);
			if (seen[key]) continue;
			seen[key] = true;
			keys.push(key);
		}
	}
	return keys;
}

/**
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {object} config
 * @return {Object<string, string>}
 */
function readSlotTexts(doc, config) {
	var slots = resolveSlots(doc, config);
	var texts = {};
	var keys = constrainedSlotKeys(config);
	for (var i = 0; i < keys.length; i++) {
		texts[keys[i]] = slots[keys[i]].getText();
	}
	return texts;
}

/**
 * Slot texts from the fast single-call read, or null when that read cannot be
 * parsed (the caller then uses the full paragraph read).
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {object} config
 * @return {?Object<string, string>}
 */
function readSlotTextsLite(doc, config) {
	var parsed = parseStructure(readTextLines(doc));
	if (parsed.state !== "parsed" || parsed.sonnets.length !== config.sonnets) {
		return null;
	}
	var texts = {};
	for (var s = 0; s < parsed.sonnets.length; s++) {
		for (var l = 0; l < parsed.sonnets[s].lines.length; l++) {
			texts[slotKey(s + 1, l + 1)] = parsed.sonnets[s].lines[l].text;
		}
	}
	return texts;
}

/**
 * Analysis read: fast path first, full paragraph read as a fallback.
 *
 * @param {GoogleAppsScript.Document.Document} doc
 * @param {object} config
 * @return {Object<string, string>}
 */
function readSlotTextsForAnalysis(doc, config) {
	var lite = readSlotTextsLite(doc, config);
	if (lite) return lite;
	return readSlotTexts(doc, config);
}

/**
 * @param {Object<string, object>} slots
 * @param {Array<object>} changes
 * @param {Object<string, string>} texts updated in place
 */
function writeChanges(slots, changes, texts) {
	for (var i = 0; i < changes.length; i++) {
		var change = changes[i];
		var key = slotKey(change.slot.sonnet, change.slot.line);
		writeSlotText(slots[key], change.next);
		texts[key] = change.next;
	}
}

/**
 * Analyze the document and produce a preview (never writes).
 *
 * @param {object} config
 * @param {Object<string, string>} texts
 * @param {?object} baseline
 * @param {Object<string, string>} resolutions groupKey -> slotKey
 * @return {object}
 */
function analyzeStructure(config, texts, baseline, resolutions) {
	var groups = buildGroups(config);
	var autoChanges = [];
	var conflicts = [];
	var warnings = [];
	var skipped = 0;
	var summary = [];

	for (var i = 0; i < groups.length; i++) {
		var group = groups[i];
		var changed = [];
		var memberViews = [];

		for (var m = 0; m < group.members.length; m++) {
			var slot = group.members[m];
			var key = slotKey(slot.sonnet, slot.line);
			var text = texts[key] == null ? "" : texts[key];
			var base = baseline ? baseline.slots[key] : undefined;
			memberViews.push({ slot: slot, key: key, text: text });
			if (baseline && base !== undefined && !sameLine(text, base)) {
				changed.push({ slot: slot, key: key, text: text });
			}
		}

		var distinct = distinctTexts(changed);
		var winner = null;
		var status = "in-sync";

		if (!baseline || !baseline.slots) {
			winner = memberViews[0];
			status = "will-sync";
		} else if (!changed.length || distinct.length === 1) {
			if (distinct.length === 1 && changed.length === 1) {
				winner = changed[0];
				status = "will-sync";
			}
		} else {
			var resolvedKey = resolutions && resolutions[group.key];
			if (resolvedKey) {
				winner = findMemberView(memberViews, resolvedKey);
			}
			if (!winner) {
				status = "conflict";
				conflicts.push({
					groupKey: group.key,
					values: distinct,
				});
			} else {
				status = "will-sync";
			}
		}

		if (winner) {
			for (var v = 0; v < memberViews.length; v++) {
				var view = memberViews[v];
				if (sameLine(view.text, winner.text)) {
					skipped++;
					continue;
				}
				autoChanges.push({
					slot: view.slot,
					winner: winner.slot,
					current: view.text,
					next: winner.text,
				});
				if (!winner.text.trim() && view.text.trim()) {
					warnings.push({
						code: "BLANKING",
						message:
							"Sonnet " +
							view.slot.sonnet +
							" line " +
							view.slot.line +
							" will be cleared.",
					});
				}
			}
		}

		summary.push({
			key: group.key,
			members: group.members,
			status: status,
		});
	}

	if (!baseline || !baseline.slots) {
		warnings.unshift({
			code: "BASELINE_INITIALIZED",
			message:
				"No sync history yet: the first member of each link will be treated as the source.",
		});
	}

	return {
		format: config.format,
		masterSource: config.master || null,
		fingerprint: textsFingerprint(constrainTexts(config, texts)),
		baseline: baseline && baseline.slots ? "ok" : "initialized",
		autoChanges: autoChanges,
		conflicts: conflicts,
		groups: summary,
		warnings: warnings,
		skipped: skipped,
	};
}

/**
 * Keep only the slots that participate in link groups, so a fast read (all
 * lines) and a full read (constrained lines) produce the same fingerprint.
 *
 * @param {object} config
 * @param {Object<string, string>} texts
 * @return {Object<string, string>}
 */
function constrainTexts(config, texts) {
	var out = {};
	var keys = constrainedSlotKeys(config);
	for (var i = 0; i < keys.length; i++) {
		if (texts[keys[i]] !== undefined) out[keys[i]] = texts[keys[i]];
	}
	return out;
}

/**
 * @param {Array<{slot: object, key: string, text: string}>} views
 * @param {string} key
 * @return {?object}
 */
function findMemberView(views, key) {
	for (var i = 0; i < views.length; i++) {
		if (views[i].key === key) return views[i];
	}
	return null;
}

/**
 * @param {Array<{slot: object, text: string}>} changed
 * @return {Array<{slot: object, text: string}>}
 */
function distinctTexts(changed) {
	var seen = {};
	var out = [];
	for (var i = 0; i < changed.length; i++) {
		var text = changed[i].text;
		var key = normalizeLine(text);
		if (seen[key]) continue;
		seen[key] = true;
		out.push({ slot: changed[i].slot, text: text });
	}
	return out;
}

/**
 * Preview the next sync without writing anything.
 * @return {object}
 */
function previewSync() {
	var doc = activeDocument();
	var config = requireBoundConfig();
	var texts = readSlotTextsForAnalysis(doc, config);
	return analyzeStructure(config, texts, loadBaseline(), null);
}

/**
 * Apply a previewed sync.
 *
 * @param {string} fingerprint
 * @param {Object<string, string>} resolutions
 * @return {object}
 */
function applySync(fingerprint, resolutions) {
	return withScriptLock(function () {
		var doc = activeDocument();
		var config = requireBoundConfig();
		var texts = readSlotTexts(doc, config);
		var preview = analyzeStructure(
			config,
			texts,
			loadBaseline(),
			resolutions || {},
		);

		if (preview.fingerprint !== fingerprint) {
			throw apiError_(
				"STALE",
				"The document changed after the preview. Preview the sync again.",
			);
		}
		if (preview.conflicts.length) {
			throw apiError_(
				"CONFLICT",
				"Some linked lines were edited differently. Choose which text to keep.",
			);
		}

		writeChanges(resolveSlots(doc, config), preview.autoChanges, texts);
		saveBaseline(texts);

		return {
			applied: preview.autoChanges.length,
			skipped: preview.skipped,
			fingerprint: textsFingerprint(texts),
			baseline: "ok",
		};
	});
}

/**
 * Polled auto-format. `commitFingerprint` is normally the fingerprint the caller
 * saw on the previous poll (two-poll debounce); the sentinel `"*"` means "commit
 * this detection immediately" (one-poll debounce). Either way the write is
 * re-confirmed against the authoritative paragraph read first.
 *
 * @param {string} commitFingerprint fingerprint the caller saw last poll, or "*"
 * @return {{status: string, applied?: number, conflicts?: number,
 *           fingerprint?: string, changes?: number}}
 */
function autoSync(commitFingerprint) {
	return withScriptLock(function () {
		var doc = activeDocument();
		var config = requireBoundConfig();
		var texts;
		try {
			texts = readSlotTextsForAnalysis(doc, config);
		} catch (error) {
			if (error && error.code === "STRUCTURE_NOT_BOUND") {
				return { status: "incomplete" };
			}
			throw error;
		}
		var preview = analyzeStructure(config, texts, loadBaseline(), null);

		// No history yet: let the user run the first sync deliberately instead of
		// auto-canonicalising an existing poem behind their back.
		if (preview.baseline === "initialized") {
			return { status: "idle" };
		}
		if (preview.conflicts.length) {
			return { status: "conflicts", conflicts: preview.conflicts.length };
		}
		if (!preview.autoChanges.length) {
			return { status: "idle" };
		}
		var immediate = commitFingerprint === "*";
		if (!immediate && commitFingerprint !== preview.fingerprint) {
			return {
				status: "pending",
				fingerprint: preview.fingerprint,
				changes: preview.autoChanges.length,
			};
		}

		writeChanges(resolveSlots(doc, config), preview.autoChanges, texts);
		saveBaseline(texts);
		return { status: "applied", applied: preview.autoChanges.length };
	});
}

/**
 * @return {object}
 */
function requireBoundConfig() {
	var config = readConfig();
	if (!config) {
		throw apiError_(
			"STRUCTURE_NOT_BOUND",
			"Confirm the document structure before syncing.",
		);
	}
	return config;
}
