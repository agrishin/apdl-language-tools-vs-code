// The commands database format. It has no VS Code dependency, so other
// editors (or a language server) can read it too.

export const SCHEMA_VERSION = 1;

export interface ArgumentInfo {
    /** As written in the synopsis, e.g. "NPT". "--" marks an unused field. */
    name: string;
    /** First paragraph of the argument's description; "" if the help has none. */
    description: string;
}

export interface CommandInfo {
    /** Exact command name, including any / or * prefix, e.g. "/PREP7", "*GET", "K". */
    name: string;
    /** Synopsis line, e.g. "K, NPT, X, Y, Z". */
    syntax: string;
    /** One-line purpose, e.g. "Defines a keypoint." */
    summary: string;
    /** Arguments in synopsis order. */
    args: ArgumentInfo[];
    /** Help page relative to the help folder, e.g. "ans_cmd/Hlp_C_K.html". */
    helpPage: string;
}

export interface ElementInfo {
    /** Element type name, e.g. "SHELL181". */
    name: string;
    /** One-line description, e.g. "4-Node Structural Shell". */
    summary: string;
    /** Help page relative to the help folder, e.g. "ans_elem/Hlp_E_SHELL181.html". */
    helpPage: string;
}

export interface CommandDatabase {
    schemaVersion: number;
    /** e.g. "2026 R1" */
    ansysRelease: string;
    /** Absolute path of <install>/commonfiles/help/en-us/help */
    helpRoot: string;
    commands: CommandInfo[];
    /** Element types from the element reference. */
    elements: ElementInfo[];
}
