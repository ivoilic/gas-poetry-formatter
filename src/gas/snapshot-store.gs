/**
 * Sync baseline storage in document properties.
 *
 * Document properties are shared by every collaborator and travel with copies
 * of the document. A single property value is capped at 9 KB, so the baseline
 * is chunked at 8 KB with an explicit cap.
 */

var BASELINE_PREFIX = "pf:baseline:v1:";
var BASELINE_CHUNK_SIZE = 8000;
var BASELINE_MAX_CHUNKS = 8;

/**
 * @return {?object} { v, updatedAt, slots }
 */
function loadBaseline() {
	var props = PropertiesService.getDocumentProperties();
	var meta = readBaselineMeta(props);
	if (!meta || !meta.chunks) return null;

	var parts = [];
	for (var i = 0; i < meta.chunks; i++) {
		var chunk = props.getProperty(BASELINE_PREFIX + i);
		if (chunk == null) return null;
		parts.push(chunk);
	}
	var baseline;
	try {
		baseline = JSON.parse(parts.join(""));
	} catch (err) {
		return null;
	}
	if (!baseline || baseline.v !== 1 || !baseline.slots) return null;
	return baseline;
}

/**
 * @param {Object<string, string>} texts
 */
function saveBaseline(texts) {
	var props = PropertiesService.getDocumentProperties();
	var payload = JSON.stringify({
		v: 1,
		updatedAt: new Date().toISOString(),
		slots: texts,
	});

	var chunks = [];
	for (var i = 0; i < payload.length; i += BASELINE_CHUNK_SIZE) {
		chunks.push(payload.slice(i, i + BASELINE_CHUNK_SIZE));
	}
	if (chunks.length > BASELINE_MAX_CHUNKS) {
		throw apiError_(
			"BASELINE_QUOTA",
			"This document is too large to keep sync history, so the next sync will treat the current text as the baseline.",
		);
	}

	var previousChunks = (readBaselineMeta(props) || {}).chunks || 0;
	for (var c = 0; c < chunks.length; c++) {
		props.setProperty(BASELINE_PREFIX + c, chunks[c]);
	}
	for (var d = chunks.length; d < previousChunks; d++) {
		props.deleteProperty(BASELINE_PREFIX + d);
	}
	props.setProperty(
		BASELINE_PREFIX + "meta",
		JSON.stringify({ v: 1, chunks: chunks.length }),
	);
}

function clearBaseline() {
	var props = PropertiesService.getDocumentProperties();
	var previousChunks = (readBaselineMeta(props) || {}).chunks || 0;
	for (var i = 0; i < previousChunks; i++) {
		props.deleteProperty(BASELINE_PREFIX + i);
	}
	props.deleteProperty(BASELINE_PREFIX + "meta");
}

/**
 * @param {GoogleAppsScript.Properties.Properties} props
 * @return {?object}
 */
function readBaselineMeta(props) {
	var raw = props.getProperty(BASELINE_PREFIX + "meta");
	if (!raw) return null;
	try {
		return JSON.parse(raw);
	} catch (err) {
		return null;
	}
}
