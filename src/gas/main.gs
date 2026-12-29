/**
 * Menu and dialog entry points for the Poetry Formatter Editor Add-on.
 *
 * The add-on is a standalone script with an `addOns.docs` manifest. It runs
 * inside the active document, so `DocumentApp.getActiveDocument()` and document
 * properties are both available without a doc ID.
 */

/**
 * Simple trigger: builds the add-on menu under Extensions.
 */
function onOpen() {
	DocumentApp.getUi()
		.createAddonMenu()
		.addItem("Open Poetry Formatter", "openFormatter")
		.addSeparator()
		.addItem("About", "showAbout")
		.addToUi();
}

/**
 * Runs once when the add-on is installed; create the menu immediately.
 * @param {object} event
 */
function onInstall(event) {
	onOpen(event);
}

/**
 * Opens the React UI in the document's right-side panel.
 *
 * Editor add-on sidebars have a fixed width (300 px); the layout in
 * `src/web` is designed for that narrow column.
 */
function openFormatter() {
	var html =
		HtmlService.createHtmlOutputFromFile("index").setTitle("Poetry Formatter");
	DocumentApp.getUi().showSidebar(html);
}

/**
 * Prebuilt about dialog.
 */
function showAbout() {
	DocumentApp.getUi().alert(
		"Poetry Formatter\n\n" +
			"Keeps the linked lines of a Crown of Sonnets or Heroic Crown of Sonnets in sync.\n\n" +
			"Line identity comes from the document structure, so existing poems work too.",
	);
}
