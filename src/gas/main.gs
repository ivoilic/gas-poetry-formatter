/**
 * Menu and dialog entry points for the container-bound app.
 *
 * This is a bound script: no doGet, no web app deployment. The menu is added on
 * every document open and the UI runs in a modal dialog on the active document.
 */

/**
 * Simple trigger: builds the Poetry Formatter menu.
 */
function onOpen() {
	DocumentApp.getUi()
		.createMenu("Poetry Formatter")
		.addItem("Open Poetry Formatter", "openFormatter")
		.addSeparator()
		.addItem("About", "showAbout")
		.addToUi();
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
