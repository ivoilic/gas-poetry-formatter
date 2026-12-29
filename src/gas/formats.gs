/**
 * Format registry and link-group resolution.
 *
 * Pure module: no DocumentApp, PropertiesService, or other services.
 * A "slot" is { sonnet, line } with 1-based indices; slots that must hold the
 * same text are grouped, and the group is the unit of sync.
 */

var LINES_PER_SONNET = 14;

var STANZA_LAYOUTS = {
	"4/4/4/2": [4, 4, 4, 2],
	"8/6": [8, 6],
	"4/4/3/3": [4, 4, 3, 3],
	none: [14],
};

var DEFAULT_STANZA_LAYOUT = "4/4/4/2";

var FORMAT_DEFS = {
	crown: {
		id: "crown",
		label: "Crown of Sonnets",
		standardSonnets: 7,
		minSonnets: 2,
		maxSonnets: 20,
		hasMaster: false,
	},
	heroic: {
		id: "heroic",
		label: "Heroic Crown of Sonnets",
		standardSonnets: 15,
		minSonnets: 3,
		maxSonnets: 15,
		hasMaster: true,
	},
};

/**
 * @param {number} sonnet
 * @param {number} line
 * @return {string}
 */
function slotKey(sonnet, line) {
	return sonnet + ":" + line;
}

/**
 * @param {string} key
 * @return {{sonnet: number, line: number}}
 */
function parseSlotKey(key) {
	var parts = String(key).split(":");
	return { sonnet: Number(parts[0]), line: Number(parts[1]) };
}

var LINE_PUNCTUATION_RE = /[^\p{L}\p{N}\s']/gu;

/**
 * Comparison form for a line: case-, punctuation- and whitespace-insensitive.
 *
 * Crowns conventionally repeat a line at a seam with the punctuation and
 * capitalisation adapted to its new position ("...might." / "...might,"), so
 * typographic equality is what "the same line" means. Words are never
 * normalised: "Immensitie" and "Immensity" still differ.
 *
 * @param {string} text
 * @return {string}
 */
function normalizeLine(text) {
	return String(text == null ? "" : text)
		.toLowerCase()
		.replace(LINE_PUNCTUATION_RE, " ")
		.replace(/\s+/g, " ")
		.trim();
}

/**
 * @param {string} a
 * @param {string} b
 * @return {boolean}
 */
function sameLine(a, b) {
	return normalizeLine(a) === normalizeLine(b);
}

/**
 * @param {{sonnet: number, line: number}} a
 * @param {{sonnet: number, line: number}} b
 * @return {number}
 */
function compareSlots(a, b) {
	return a.sonnet - b.sonnet || a.line - b.line;
}

/**
 * @param {string} format
 * @return {object}
 */
function formatDef(format) {
	var def = FORMAT_DEFS[format];
	if (!def) {
		throw apiError_(
			"INVALID_FORMAT",
			'Unknown format "' + format + '". Use "crown" or "heroic".',
		);
	}
	return def;
}

/**
 * Number of sonnets the user authors (excludes the generated master sonnet).
 * @param {{format: string, sonnets: number}} config
 * @return {number}
 */
function authoredSonnetCount(config) {
	return formatDef(config.format).hasMaster
		? config.sonnets - 1
		: config.sonnets;
}

/**
 * Validate and normalize template/bind options.
 *
 * @param {string} format
 * @param {number} sonnets
 * @param {object} options
 * @return {{format: string, sonnets: number, stanzas: string, master: ?string}}
 */
function normalizeFormatOptions(format, sonnets, options) {
	var def = formatDef(format);
	var count = Number(sonnets);
	if (!isFinite(count) || Math.floor(count) !== count) {
		throw apiError_(
			"INVALID_SONNET_COUNT",
			"Sonnet count must be a whole number.",
		);
	}
	if (count < def.minSonnets || count > def.maxSonnets) {
		throw apiError_(
			"INVALID_SONNET_COUNT",
			"Sonnet count must be between " +
				def.minSonnets +
				" and " +
				def.maxSonnets +
				" for " +
				def.label +
				".",
		);
	}

	var stanzas = (options && options.stanzas) || DEFAULT_STANZA_LAYOUT;
	if (!STANZA_LAYOUTS[stanzas]) {
		throw apiError_(
			"INVALID_STANZA_LAYOUT",
			'Unknown stanza layout "' + stanzas + '".',
		);
	}

	var master = null;
	if (def.hasMaster) {
		master = (options && options.master) || "last";
		if (master !== "last" && master !== "first") {
			throw apiError_(
				"INVALID_MASTER_ORDER",
				'Master order must be "last" or "first".',
			);
		}
	}

	return {
		format: def.id,
		sonnets: count,
		stanzas: stanzas,
		master: master,
	};
}

/**
 * Build the equivalence groups for a format configuration.
 *
 * Members are sorted in authoring order (lowest sonnet/line first); members[0]
 * is the canonical fallback winner when no change history exists.
 *
 * @param {{format: string, sonnets: number, master: ?string}} config
 * @return {Array<{key: string, members: Array<{sonnet: number, line: number}>}>}
 */
function buildGroups(config) {
	var def = formatDef(config.format);
	var groups = [];

	if (!def.hasMaster) {
		var total = config.sonnets;
		for (var i = 1; i <= total; i++) {
			var nextSonnet = i === total ? 1 : i + 1;
			groups.push({
				key: "g" + i,
				members: [
					{ sonnet: i, line: LINES_PER_SONNET },
					{ sonnet: nextSonnet, line: 1 },
				],
			});
		}
	} else {
		var authored = config.sonnets - 1;
		var masterSonnet = config.sonnets;
		for (var n = 1; n <= authored - 1; n++) {
			groups.push({
				key: "g" + n,
				members: [
					{ sonnet: n, line: LINES_PER_SONNET },
					{ sonnet: n + 1, line: 1 },
				],
			});
		}
		groups.push({
			key: "g" + authored,
			members: [
				{ sonnet: authored, line: LINES_PER_SONNET },
				{ sonnet: 1, line: 1 },
			],
		});

		var order = config.master === "first" ? "first" : "last";
		for (var m = 1; m <= authored; m++) {
			var source = {
				sonnet: m,
				line: order === "first" ? 1 : LINES_PER_SONNET,
			};
			var owner = groupContaining(groups, source);
			owner.members.push({ sonnet: masterSonnet, line: m });
		}
	}

	for (var g = 0; g < groups.length; g++) {
		groups[g].members.sort(compareSlots);
	}
	return groups;
}

/**
 * @param {Array<{key: string, members: Array<object>}>} groups
 * @param {{sonnet: number, line: number}} slot
 * @return {object}
 */
function groupContaining(groups, slot) {
	for (var i = 0; i < groups.length; i++) {
		var members = groups[i].members;
		for (var j = 0; j < members.length; j++) {
			if (members[j].sonnet === slot.sonnet && members[j].line === slot.line) {
				return groups[i];
			}
		}
	}
	throw apiError_("INTERNAL", "No link group contains this slot.");
}

/**
 * The lines a master sonnet is built from, in master line order.
 *
 * @param {{format: string, sonnets: number, master: ?string}} config
 * @return {Array<{sonnet: number, line: number}>}
 */
function masterSourceSlots(config) {
	var authored = authoredSonnetCount(config);
	var order = config.master === "first" ? 1 : LINES_PER_SONNET;
	var slots = [];
	for (var m = 1; m <= authored; m++) {
		slots.push({ sonnet: m, line: order });
	}
	return slots;
}

/**
 * @param {{format: string, sonnets: number}} config
 * @return {Array<{sonnet: number, line: number}>}
 */
function allSlots(config) {
	var slots = [];
	for (var s = 1; s <= config.sonnets; s++) {
		for (var l = 1; l <= LINES_PER_SONNET; l++) {
			slots.push({ sonnet: s, line: l });
		}
	}
	return slots;
}

/**
 * @param {number} line
 * @param {Array<number>} layout
 * @return {boolean} true when a blank paragraph belongs after this line
 */
function endsStanza(line, layout) {
	var sum = 0;
	for (var i = 0; i < layout.length - 1; i++) {
		sum += layout[i];
		if (sum === line) return true;
	}
	return false;
}
