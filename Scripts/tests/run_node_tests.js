#!/usr/bin/env node
/**
 * run_node_tests.js
 * ------------------------------------------------------------------------
 * Runs the pure-logic ExtendScript tests in Node so they can run in CI
 * without After Effects. Each suite loads its .jsxinc files into a fresh
 * sandbox and registers its cases with the same addTest/assert pattern
 * the in-AE runners use.
 *
 * Usage: node Scripts/tests/run_node_tests.js
 */
"use strict";

const fs = require("fs");
const path = require("path");
const vm = require("vm");

const scriptsDir = path.resolve(__dirname, "..");

const suites = [
    {
        name: "symlink",
        files: ["lib/symlink.jsxinc", "tests/symlink_cases.jsxinc"],
        register: "registerSymlinkTests",
    },
];

let failures = 0;
let total = 0;

for (const suite of suites) {
    const context = vm.createContext({});
    for (const rel of suite.files) {
        const file = path.join(scriptsDir, rel);
        vm.runInContext(fs.readFileSync(file, "utf8"), context, { filename: file });
    }

    const tests = [];
    const addTest = (name, fn) => tests.push({ name, fn });
    const assert = (condition, message) => {
        if (!condition) throw new Error(message || "Assertion failed");
    };
    context[suite.register](addTest, assert);

    console.log(`\n${suite.name}`);
    for (const t of tests) {
        total++;
        try {
            t.fn();
            console.log(`  PASS: ${t.name}`);
        } catch (err) {
            failures++;
            console.log(`  FAIL: ${t.name} -> ${err.message}`);
        }
    }
}

console.log(`\n${total - failures}/${total} passed`);
process.exit(failures > 0 ? 1 : 0);
