/**
 * Server API surface for the dialog.
 *
 * google.script.run serializes return values and mangles thrown errors, so
 * every entry point returns an envelope: { ok, data } or { ok, error }.
 */

/**
 * @param {string} code
 * @param {string} message
 * @return {Error}
 */
function apiError_(code, message) {
	var error = new Error(message);
	error.code = code;
	error.poetryFormatter = true;
	return error;
}

/**
 * @param {function(): *} fn
 * @return {object}
 */
function apiCall_(fn) {
	try {
		return { ok: true, data: fn() };
	} catch (error) {
		if (error && error.poetryFormatter) {
			return {
				ok: false,
				error: {
					code: error.code || "INTERNAL",
					message: error.message || String(error),
				},
			};
		}
		return {
			ok: false,
			error: {
				code: "INTERNAL",
				message: (error && error.message) || String(error),
			},
		};
	}
}

/**
 * @return {object}
 */
function apiGetDocState() {
	return apiCall_(function () {
		return detectState();
	});
}

/**
 * @return {object}
 */
function apiDetectStructure() {
	return apiCall_(function () {
		return detectStructure();
	});
}

/**
 * @param {string} format
 * @param {object} options
 * @param {string} fingerprint
 * @return {object}
 */
function apiBindStructure(format, options, fingerprint) {
	return apiCall_(function () {
		return bindStructure(format, options, fingerprint);
	});
}

/**
 * @param {string} format
 * @param {number} sonnets
 * @param {object} options
 * @return {object}
 */
function apiCreateTemplate(format, sonnets, options) {
	return apiCall_(function () {
		return createTemplate(format, sonnets, options);
	});
}

/**
 * @return {object}
 */
function apiPreviewSync() {
	return apiCall_(function () {
		return previewSync();
	});
}

/**
 * @param {string} commitFingerprint
 * @return {object}
 */
function apiAutoSync(commitFingerprint) {
	return apiCall_(function () {
		return autoSync(String(commitFingerprint || ""));
	});
}

/**
 * @param {string} fingerprint
 * @param {object} resolutions
 * @return {object}
 */
function apiApplySync(fingerprint, resolutions) {
	return apiCall_(function () {
		return applySync(fingerprint, resolutions);
	});
}

/**
 * @return {object}
 */
function apiRepairStructure() {
	return apiCall_(function () {
		return repairStructure();
	});
}
