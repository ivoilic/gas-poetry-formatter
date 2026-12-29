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
 * Opens the React dialog against the active document.
 */
function openFormatter() {
	var html = HtmlService.createHtmlOutputFromFile("index")
		.setWidth(780)
		.setHeight(640)
		.setTitle("Poetry Formatter");
	DocumentApp.getUi().showModalDialog(html, "Poetry Formatter");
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
