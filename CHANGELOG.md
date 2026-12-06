# Changelog

All notable changes to APDL Language Tools are recorded here.

## 0.1.1

- `.dat` and `.inp` files now open as APDL, including Workbench input files such as `ds.dat`.
- Format Document leaves the fixed-format data after `NBLOCK`, `EBLOCK`, `CMBLOCK` and other `…BLOCK` commands untouched. Previously it removed the leading spaces from those lines, which would shift their columns.
- Data blocks are skipped when looking for variables, so large `.dat` files stay responsive; files over 500,000 lines are not searched for variables.

## 0.1.0

First release for testers.

- Highlighting for commands, control flow, comments (including `/COM` and `C***`), strings, `%substitution%`, labels and numbers.
- Variable highlighting for parameters defined by assignment, `*SET`, `*DIM`, `*GET`, `*DO` and APDL Math commands.
- Element type highlighting and hover help (`SHELL181`, `MASS21`, …).
- Hover help for commands, including MAPDL's four-character abbreviations.
- Full Ansys help pages in a side panel, read from local Ansys help.
- Command completion and argument hints.
- Auto-indent and Format Document for control blocks.
- Automatic detection of Ansys releases with local help; release switching from the status area, a command or the `apdl.ansysVersion` setting.
