/**
 * test_symlink.jsx
 * ------------------------------------------------------------------------
 * Unit tests for Scripts/lib/symlink.jsxinc (panel install path handling
 * and repeat-run behavior). Pure logic, no open AEP needed.
 *
 * The cases live in symlink_cases.jsxinc and also run in CI via
 * `node Scripts/tests/run_node_tests.js`.
 *
 * Run from After Effects via File > Scripts > Run Script File...
 */
(function runSymlinkTests() {
    var testsFolder = File($.fileName).parent;
    var scriptsFolder = testsFolder.parent; // .../Scripts
    var libFile = File(scriptsFolder.fsName + "/lib/symlink.jsxinc");
    var casesFile = File(testsFolder.fsName + "/symlink_cases.jsxinc");
    if (!libFile.exists) throw new Error("symlink.jsxinc not found at: " + libFile.fsName);
    if (!casesFile.exists) throw new Error("symlink_cases.jsxinc not found at: " + casesFile.fsName);

    function log(msg) {
        if (typeof $.writeln === "function") {
            $.writeln(msg);
        }
    }

    function assert(condition, message) {
        if (!condition) {
            throw new Error(message || "Assertion failed");
        }
    }

    var tests = [];
    function addTest(name, fn) {
        tests.push({ name: name, fn: fn });
    }

    $.evalFile(libFile);
    $.evalFile(casesFile);
    registerSymlinkTests(addTest, assert);

    var failures = 0;
    for (var i = 0; i < tests.length; i++) {
        try {
            tests[i].fn();
            log("PASS: " + tests[i].name);
        } catch (err) {
            failures++;
            log("FAIL: " + tests[i].name + " -> " + err.toString());
        }
    }

    if (failures > 0) {
        throw new Error(failures + " test(s) failed out of " + tests.length);
    }
    log("All " + tests.length + " symlink tests passed.");
})();
