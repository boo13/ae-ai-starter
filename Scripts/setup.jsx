/**
 * setup.jsx
 *
 * Interactive setup script for ae-ai-starter.
 * Run from After Effects via File > Scripts > Run Script File...
 *
 * This script:
 *   1. Verifies an AEP is open
 *   2. Probes the project for compositions
 *   3. Shows a setup dialog for project configuration
 *   4. Generates Scripts/config.jsxinc
 *   5. Updates CLAUDE.md with project details
 *   6. Runs the analysis system
 *   7. Optionally generates a dockable ScriptUI panel
 *
 * All code is ES3/ExtendScript compatible.
 */

#include "lib/io.jsxinc"

(function () {
    // ------------------------------------------------------------------
    // Locate script and repo paths
    // ------------------------------------------------------------------
    var scriptFile = new File($.fileName);
    var scriptsDir = scriptFile.parent;           // Scripts/
    var repoRoot = scriptsDir.parent;             // repo root

    // ------------------------------------------------------------------
    // 1. Verify AEP is open
    // ------------------------------------------------------------------
    if (!app.project) {
        alert(
            "No After Effects project is open.\n\n" +
            "Please open your AEP file first, then run setup.jsx again."
        );
        return;
    }


    // ------------------------------------------------------------------
    // 2. Probe the project -- collect comp names
    // ------------------------------------------------------------------

    /**
     * Returns true if the given item (or any ancestor folder) has
     * "z_OLD" in its name. Used to filter deprecated/archived items.
     */
    function isInOldFolder(item) {
        if (!item || !item.parentFolder) return false;
        var folder = item.parentFolder;
        while (folder && folder !== app.project.rootFolder) {
            if (folder.name && folder.name.indexOf("z_OLD") !== -1) {
                return true;
            }
            folder = folder.parentFolder;
        }
        return false;
    }

    /**
     * Converts a project name to a filesystem-safe lowercase identifier.
     * E.g. "My Cool Project" -> "my_cool_project"
     */
    function toFileName(str) {
        return str
            .replace(/[^a-zA-Z0-9 _-]/g, "")
            .replace(/[\s-]+/g, "_")
            .toLowerCase();
    }

    var compNames = [];
    for (var i = 1; i <= app.project.numItems; i++) {
        var item = app.project.item(i);
        if (item instanceof CompItem && !isInOldFolder(item)) {
            compNames.push(item.name);
        }
    }

    compNames.sort(function (a, b) {
        var la = a.toLowerCase();
        var lb = b.toLowerCase();
        if (la < lb) return -1;
        if (la > lb) return 1;
        return 0;
    });


    // ------------------------------------------------------------------
    // Derive default project name from AEP filename
    // ------------------------------------------------------------------
    var defaultName = "MyProject";
    if (app.project.file) {
        var aepName = app.project.file.displayName;
        defaultName = aepName.replace(/\.(aep|aepx)$/i, "");
    }

    // ------------------------------------------------------------------
    // 3. Show setup dialog
    // ------------------------------------------------------------------
    var dlg = new Window("dialog", "ae-ai-starter Setup", undefined, { resizeable: false });

    // -- Title --
    var titleGroup = dlg.add("group");
    titleGroup.alignment = ["fill", "top"];
    var titleText = titleGroup.add("statictext", undefined, "Configure your project");
    titleText.alignment = ["center", "center"];
    try { titleText.graphics.font = ScriptUI.newFont("dialog", "BOLD", 14); } catch (_) {}

    dlg.add("panel", undefined, "");  // visual separator

    // -- Project Name --
    var nameGroup = dlg.add("group");
    nameGroup.alignment = ["fill", "top"];
    nameGroup.add("statictext", undefined, "Project Name:");
    var nameInput = nameGroup.add("edittext", undefined, defaultName);
    nameInput.characters = 30;
    nameInput.alignment = ["fill", "center"];

    // -- Main Composition (only shown when the project has comps) --
    var compDropdown = null;
    if (compNames.length > 0) {
        var compGroup = dlg.add("group");
        compGroup.alignment = ["fill", "top"];
        compGroup.add("statictext", undefined, "Main Composition:");
        compDropdown = compGroup.add("dropdownlist", undefined, compNames);
        compDropdown.alignment = ["fill", "center"];
        compDropdown.selection = 0;
    }

    dlg.add("panel", undefined, "");  // visual separator

    // -- Create UI Panel --
    var panelGroup = dlg.add("group");
    panelGroup.alignment = ["fill", "top"];
    var panelCheckbox = panelGroup.add("checkbox", undefined, "Create UI Panel (dockable ScriptUI palette)");
    panelCheckbox.value = false;

    dlg.add("panel", undefined, "");  // visual separator

    // -- Buttons --
    var btnGroup = dlg.add("group");
    btnGroup.alignment = ["right", "bottom"];
    var cancelBtn = btnGroup.add("button", undefined, "Cancel", { name: "cancel" });
    var okBtn = btnGroup.add("button", undefined, "OK", { name: "ok" });

    var result = dlg.show();
    if (result !== 1) return;  // user cancelled

    // ------------------------------------------------------------------
    // Gather dialog values
    // ------------------------------------------------------------------
    var projectName = nameInput.text;
    var mainCompName = (compDropdown && compDropdown.selection) ? compDropdown.selection.text : (compNames[0] || "");
    var createPanel = panelCheckbox.value;

    if (!projectName || projectName.replace(/\s/g, "").length === 0) {
        alert("Project name cannot be empty.");
        return;
    }

    // ------------------------------------------------------------------
    // Look up the selected comp for details
    // ------------------------------------------------------------------
    var mainComp = null;
    for (var c = 1; c <= app.project.numItems; c++) {
        var ci = app.project.item(c);
        if (ci instanceof CompItem && ci.name === mainCompName) {
            mainComp = ci;
            break;
        }
    }

    var compWidth = mainComp ? mainComp.width : 0;
    var compHeight = mainComp ? mainComp.height : 0;
    var compDuration = mainComp ? mainComp.duration : 0;
    var compFps = mainComp ? mainComp.frameRate : 0;

    // Format duration as seconds with 1 decimal
    var durationStr = compDuration.toFixed(1) + "s";

    // ------------------------------------------------------------------
    // 4a. Write Scripts/config.jsxinc
    // ------------------------------------------------------------------
    var configContent = [
        "/**",
        " * config.jsxinc \u2014 Project configuration",
        " * Generated by setup.jsx",
        " */",
        "var ProjectConfig = {",
        "    PROJECT_NAME: " + JSON.stringify(projectName) + ",",
        "    MAIN_COMP_NAME: " + JSON.stringify(mainCompName),
        "};"
    ].join("\n") + "\n";

    var configFile = new File(scriptsDir.fsName + "/config.jsxinc");
    writeTextFile(configFile, configContent);

    // ------------------------------------------------------------------
    // 4b. Update CLAUDE.md
    // ------------------------------------------------------------------
    var claudePath = repoRoot.fsName + "/CLAUDE.md";
    var claudeFile = new File(claudePath);
    var claudeUpdated = false;

    if (claudeFile.exists) {
        claudeFile.encoding = "UTF-8";
        claudeFile.open("r");
        var claudeContent = claudeFile.read();
        claudeFile.close();

        var compDetails = "- **Main Comp**: " + mainCompName +
            " (" + compWidth + "x" + compHeight +
            ", " + durationStr +
            ", " + compFps + "fps)";

        claudeContent = claudeContent.split("{{PROJECT_NAME}}").join(projectName);
        claudeContent = claudeContent.split("{{MAIN_COMP}}").join(mainCompName);
        claudeContent = claudeContent.split("{{PROJECT_DESCRIPTION}}").join("After Effects automation project");
        claudeContent = claudeContent.split("{{MAIN_COMP_DETAILS}}").join(compDetails);

        // Remove the placeholder fallback hint (no longer needed after setup)
        claudeContent = claudeContent.split("> If you see `{{placeholders}}` above, the user hasn't run `Scripts/setup.jsx` yet. Ask them to run it in After Effects first.\n\n").join("");

        writeTextFile(claudeFile, claudeContent);
        claudeUpdated = true;
    }

    // ------------------------------------------------------------------
    // 4c. Run the analysis system
    // ------------------------------------------------------------------
    var analysisScript = new File(scriptsDir.fsName + "/analyze/run_analysis.jsx");
    var analysisRan = false;
    if (analysisScript.exists && app.project.numItems > 0) {
        try {
            $.evalFile(analysisScript);
            analysisRan = true;
        } catch (e) {
            $.writeln("Analysis error: " + e.toString());
        }
    }

    // ------------------------------------------------------------------
    // 4d. Optionally create the UI panel
    // ------------------------------------------------------------------
    var panelCreated = false;
    var panelFileName = "";
    if (createPanel) {
        panelFileName = toFileName(projectName).replace(/_?panel$/i, "") + "_panel.jsx";
        var panelDir = ensureFolder(scriptsDir.fsName + "/panel");
        var panelFile = new File(panelDir.fsName + "/" + panelFileName);
        var panelContent = buildPanelScript(projectName, panelFileName);
        writeTextFile(panelFile, panelContent);
        panelCreated = true;

        // Ask about symlink
        showSymlinkDialog(panelFile);
    }

    // ------------------------------------------------------------------
    // 5. Completion message
    // ------------------------------------------------------------------
    var summary = "Setup complete!\n\n";
    summary += "- Config generated: Scripts/config.jsxinc\n";
    if (claudeUpdated) {
        summary += "- CLAUDE.md updated with project details\n";
    }
    if (analysisRan) {
        summary += "- Analysis report ready: Scripts/reports/\n";
    }
    if (panelCreated) {
        summary += "- Panel created: Scripts/panel/" + panelFileName + "\n";
    }

    alert(summary);

    // ==================================================================
    // Helper: Build the panel script content
    // ==================================================================

    /**
     * Generates the full source code for a dockable ScriptUI panel.
     * The project name is baked into the panel title.
     *
     * @param {string} name - Project name to embed in the panel title.
     * @param {string} fileName - Generated filename for the panel script.
     * @returns {string} Complete panel script source code.
     */
    function buildPanelScript(name, fileName) {
        var templateFile = new File(scriptsDir.fsName + "/panel/panel_template.jsxinc");
        if (!templateFile.exists) {
            throw new Error("Panel template not found: " + templateFile.fsName);
        }

        templateFile.encoding = "UTF-8";
        if (!templateFile.open("r")) {
            throw new Error("Unable to open panel template: " + templateFile.fsName);
        }

        var template = templateFile.read();
        templateFile.close();

        template = template.split("{{PANEL_FILE_NAME}}").join(fileName);
        template = template.split("{{PROJECT_NAME}}").join(name);
        template = template.split("{{PANEL_TITLE}}").join(name + " Automation Lab");

        return template;
    }

    // ==================================================================
    // Helper: Show symlink dialog
    // ==================================================================

    /**
     * Shows a dialog offering to create a symlink from the panel file
     * to AE's ScriptUI Panels folder.
     *
     * @param {File} sourceFile - The panel .jsx file to symlink.
     */
    function showSymlinkDialog(sourceFile) {
        // Detect AE ScriptUI Panels path
        var aeScriptUIPath = "";

        // Folder.appPackage is a standard ExtendScript static property that always
        // returns the actual running application (.app bundle on Mac, .exe on Win).
        // Its parent folder is the AE installation root — reliable across all versions.
        try {
            var appFolder = new Folder(Folder.appPackage).parent;
            if (appFolder) {
                var sep = ($.os.indexOf("Win") !== -1) ? "\\" : "/";
                aeScriptUIPath = appFolder.fsName + sep + "Scripts" + sep + "ScriptUI Panels";
            }
        } catch (_) {}

        var symlinkDlg = new Window("dialog", "Install Panel", undefined, { resizeable: false });

        symlinkDlg.add("statictext", undefined, "Create a symlink to the AE ScriptUI Panels folder?");
        symlinkDlg.add("statictext", undefined, "This makes the panel available in AE's Window menu.");

        var pathGroup = symlinkDlg.add("group");
        pathGroup.alignment = ["fill", "top"];
        pathGroup.add("statictext", undefined, "Target folder:");
        var pathInput = pathGroup.add("edittext", undefined, aeScriptUIPath);
        pathInput.characters = 45;
        pathInput.alignment = ["fill", "center"];

        var symBtnGroup = symlinkDlg.add("group");
        symBtnGroup.alignment = ["right", "bottom"];
        var symCancelBtn = symBtnGroup.add("button", undefined, "Skip", { name: "cancel" });
        var symOkBtn = symBtnGroup.add("button", undefined, "Create Symlink", { name: "ok" });

        var symResult = symlinkDlg.show();
        if (symResult !== 1) return;

        var targetDir = pathInput.text;
        if (!targetDir) return;

        var isWin = ($.os.indexOf("Win") !== -1);
        var sep = isWin ? "\\" : "/";

        // Ensure target directory exists. Folder.create() returns false
        // instead of throwing, so check the result.
        var targetFolder = new Folder(targetDir);
        if (!targetFolder.exists && !targetFolder.create()) {
            alert(
                "Could not create target folder:\n" + targetDir + "\n\n" +
                (isWin
                    ? "This folder usually needs administrator rights. Try running After Effects as administrator."
                    : "Check that you have permission to write there.")
            );
            return;
        }

        // Use the platform's native separator so mklink gets a clean Windows path.
        var linkDest = targetFolder.fsName + sep + sourceFile.displayName;
        var linkFile = new File(linkDest);

        var manualCmd = isWin
            ? 'mklink "' + linkDest + '" "' + sourceFile.fsName + '"'
            : 'sudo ln -sf "' + sourceFile.fsName + '" "' + linkDest + '"';

        // system.callSystem never throws when the command fails, so verify the
        // link actually exists afterwards instead of assuming success.
        var output = "";
        try {
            if (!isWin) {
                // Use osascript with administrator privileges so macOS prompts
                // for a password — required because the ScriptUI Panels folder
                // is owned by root and system.callSystem runs as the current user.
                var shellCmd = 'ln -sf \\"' + sourceFile.fsName + '\\" \\"' + linkDest + '\\"';
                var cmd = "osascript -e 'do shell script \"" + shellCmd + "\" with administrator privileges'";
                output = system.callSystem(cmd);
            } else {
                // mklink fails if the link already exists (e.g. re-running setup),
                // so remove an existing file first.
                if (linkFile.exists) {
                    linkFile.remove();
                }
                // mklink needs administrator rights, or Developer Mode on Windows 10+.
                var winCmd = 'cmd /c mklink "' + linkDest + '" "' + sourceFile.fsName + '" 2>&1';
                output = system.callSystem(winCmd);
            }
        } catch (e) {
            output = e.toString();
        }

        if (new File(linkDest).exists) {
            alert("Symlink created!\n\n" + linkDest + "\n\nRestart After Effects to see the panel in the Window menu.");
        } else {
            alert(
                "Could not create symlink.\n\n" +
                (isWin
                    ? "On Windows this needs administrator rights (or Developer Mode). Open Command Prompt as administrator and run:\n"
                    : "You can create it manually in Terminal:\n") +
                manualCmd + "\n\n" +
                (output ? "Details: " + output : "")
            );
        }
    }

})();
