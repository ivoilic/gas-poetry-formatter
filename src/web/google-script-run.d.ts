/**
 * Type definitions for `google.script.run`.
 *
 * Apps Script's HtmlService injects `google.script.run` into the page so the
 * dialog can call top-level server functions exposed from `src/gas/`.
 */
type ScriptRunner = {
	withSuccessHandler(handler: (value: unknown) => void): ScriptRunner;
	withFailureHandler(handler: (error: Error) => void): ScriptRunner;
	withUserObject(object: unknown): ScriptRunner;
};

declare const google: {
	script: {
		run: ScriptRunner;
	};
};
