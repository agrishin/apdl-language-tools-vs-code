# APDL Language Tools

Free, open-source support for the Ansys Mechanical APDL language in Visual Studio Code, from PADT. It is the successor to PADT's PeDaL editor.

Command help comes from the **local Ansys help on your own machine**, so it always matches the release you use. The extension contains no Ansys documentation.

## Features

| Feature | What it does | Needs local help |
| --- | --- | --- |
| Highlighting | Commands, control flow, comments, strings, `%substitution%`, labels and numbers | No |
| Variable highlighting | Parameters you define are coloured wherever they are used | No |
| Auto-indent | Indents inside `*DO`, `*IF … THEN`, `*CREATE` and other blocks as you type | No |
| Format Document | Re-indents a whole script by its block structure | No |
| Hover help | Synopsis and summary of a command or element type | Yes |
| Help side panel | The full Ansys help page beside your code | Yes |
| Completion | Command names as you type | Yes |
| Argument hints | The command's arguments, with the one you are typing highlighted and described | Yes |

Files ending in `.mac`, `.apdl`, `.dat` and `.inp` open as APDL automatically, so Workbench input files (`ds.dat`) and scripts based on them work straight away.

**Using `.inp` or `.dat` for something else?** Other tools use these extensions too (Abaqus uses `.inp`, for example). To open them in another language instead, add a file association to your user settings, for example `"files.associations": { "*.inp": "abaqus" }`, using the language ID of the other extension, or `"plaintext"`. You can also change the language of a single open file by clicking the language name ("APDL") at the right of the status bar.

## Requirements

- VS Code 1.85 or later.
- For hover help, the help panel, completion and argument hints: an Ansys release with **local help installed**. Local help is a separate option in the Ansys installer. Without it, highlighting, auto-indent, formatting and variable highlighting still work, and the status area shows "Ansys help: not found".

The extension looks for Ansys under `C:\Program Files\ANSYS Inc` (and `/ansys_inc` or `/usr/ansys_inc` on Linux), and in the `AWP_ROOTxxx` environment variables the Ansys installer sets. Releases installed elsewhere are found through those variables.

## Installation

APDL Language Tools is not on the VS Code Marketplace yet. Install it from the `.vsix` file:

1. Download the latest `apdl-language-tools-<version>.vsix` from the [Releases page](https://github.com/agrishin/apdl-language-tools-vs-code/releases/latest) (under **Assets**).
2. In VS Code, open the **Extensions** view (Ctrl+Shift+X).
3. Click the **…** menu at the top of the Extensions view and choose **Install from VSIX…**.
4. Select the file you downloaded. VS Code confirms when the extension is installed.

You can also install it from a terminal:

    code --install-extension apdl-language-tools-<version>.vsix

**First use:** open an APDL file (`.mac`, `.apdl`, `.dat` or `.inp`). The first time, the extension reads your local Ansys help, which takes about 15 seconds and shows a progress notification. After that it starts instantly. Hover help, completion and argument hints need an Ansys release with local help installed; see Requirements.

**Updating:** download the newer `.vsix` and install it the same way. It replaces the old version.

**Uninstalling:** in the Extensions view, find **APDL Language Tools** and choose **Uninstall**.

**If `.mac` files still look different:** another APDL extension may be claiming them. Disable it in the Extensions view, or click the language name at the right of the status bar and choose **APDL**.

**Feedback:** please report problems and ideas under [Issues](https://github.com/agrishin/apdl-language-tools-vs-code/issues). For problems with highlighting or formatting, include the Ansys release, your VS Code version, and the few lines of APDL that misbehave.

## Getting started

1. Open an APDL file (`.mac` or `.apdl`).
2. The first time, the extension reads your local help. A progress notification appears for about 15 seconds. After that, the result is cached and loads instantly.
3. Hover over a command such as `TB` or an element type such as `SHELL181`, and click **Open full help** to see the full page in a side panel.

## Using the features

- **Hover help** works on full command names and on the four-character abbreviations MAPDL accepts, such as `FINI` for `FINISH`. Abbreviations that could mean two commands (for example `/POST` for `/POST1` or `/POST26`) show nothing.
- **The help panel** reuses one panel beside your editor. Links within the help open in the same panel, links to web pages open in your browser, and Ctrl+F searches the page.
- **Completion** appears at the start of a line or after `$`. Typing `/` or `*` opens the list straight away. Names are inserted in the case you type: `ks` gives `ksel`, `KS` gives `KSEL`.
- **Argument hints** appear when you type a comma after a command. Commas inside `'strings'` and array indexes such as `a(1,2)` are ignored.
- **Auto-indent:** pressing Enter after `*DO`, `*DOWHILE`, `*IF … THEN`, `*ELSEIF`, `*ELSE` or `*CREATE` indents the next line; typing `*ENDDO`, `*ENDIF`, `*ELSE` or `*END` moves the line back out.
- **Format Document** (Shift+Alt+F, or right-click → Format Document) re-indents control blocks using your editor's indent setting. It changes only the spaces at the start of lines, and it never touches:
  - the Python between `*PYTHON` and `*ENDPY`, where indentation has meaning;
  - the format lines after `*VWRITE`, `*VREAD`, `*MWRITE` and `*MSG`, where spaces can change the output;
  - `:label` lines;
  - the fixed-format data after `NBLOCK`, `EBLOCK`, `CMBLOCK` and other `…BLOCK` commands, as found in Workbench `.dat` files.

## Choosing the Ansys release

The extension uses the newest release that has local help. To use another one:

- click the release name in the `{}` language status area at the bottom right while an APDL file is open, or
- run **APDL: Select Ansys Release** from the Command Palette (Ctrl+Shift+P), or
- set `apdl.ansysVersion` to the release's three-digit folder version, for example `232` for 2023 R2. Leave it empty to always use the newest.

The first switch to a release reads its help (about 15 seconds); after that, switching is instant.

## What the colours mean

Colours come from your VS Code colour theme. The extension labels each part of an APDL script with a standard category, and the theme decides each category's colour. APDL doesn't map neatly onto general programming terms, so this is what each category means in APDL:

| You see | APDL examples | Category name (for settings) |
| --- | --- | --- |
| Control flow | `*DO`, `*DOWHILE`, `*IF`, `*ELSEIF`, `*ELSE`, `*ENDDO`, `*ENDIF`, `*CREATE`, `*END`, `*GO`, `*CYCLE`, `*EXIT`, `*RETURN`, `*REPEAT`, `*PYTHON`, `*ENDPY` | `keyword.control.apdl` |
| Commands | `K`, `MP`, `ET`, `NSEL`, `FINISH`; and `/` or `*` commands that are not control flow, such as `/PREP7`, `/SOLU`, `*GET`, `*DIM`, `*VWRITE` | `support.function.apdl`; `/` commands: `support.function.slash.apdl`; `*` commands: `support.function.star.apdl` |
| Comments | `! anything after an exclamation mark`, and whole lines starting with `/COM` or `C***` | `comment.line.exclamation.apdl`, `comment.line.command.apdl` |
| Numbers | `5`, `0.1`, `.33`, `10.e4`, `1e-3` | `constant.numeric.apdl` |
| Strings | `'Model A'` | `string.quoted.single.apdl` |
| Substitutions | `%xrange%` inside a string | `variable.other.substitution.apdl` |
| Labels | `:skip` | `entity.name.label.apdl` |
| Variables (parameters) | `xrange` in `xrange = 5` and wherever it is used later; names created by `*SET`, `*DIM`, `*GET`, `*DO` and APDL Math commands such as `*DMAT` and `*VEC` | semantic token `variable`; where it is defined: `variable.declaration` |
| Element types | `SHELL181`, `MASS21`, `SOLID185` | semantic token `type` |

To check the category of any text, put the cursor on it and run **Developer: Inspect Editor Tokens and Scopes** from the Command Palette.

### Changing the colours

Open your user settings file (Ctrl+Shift+P → **Preferences: Open User Settings (JSON)**) and add rules for the categories you want to change. Every name ends in `.apdl` or `:apdl`, so these rules affect APDL files only. For example:

```json
"editor.tokenColorCustomizations": {
  "textMateRules": [
    { "scope": "keyword.control.apdl", "settings": { "foreground": "#C586C0", "fontStyle": "bold" } },
    { "scope": "support.function.apdl", "settings": { "foreground": "#DCDCAA" } },
    { "scope": "comment.line.command.apdl", "settings": { "foreground": "#6A9955", "fontStyle": "italic" } }
  ]
},
"editor.semanticTokenColorCustomizations": {
  "rules": {
    "variable:apdl": "#79C0FF",
    "variable.declaration:apdl": { "foreground": "#79C0FF", "bold": true },
    "type:apdl": "#4EC9B0"
  }
}
```

**Variables look like plain text?** Some themes (the GitHub themes, for example) deliberately give variables the same colour as ordinary text. The `variable:apdl` rule above fixes that.

## Settings and commands

| Name | Description |
| --- | --- |
| `apdl.ansysVersion` | Release whose local help is used, as its three-digit folder version (`261` for 2026 R1). Empty: the newest release with local help. |
| **APDL: Select Ansys Release** | Pick a release from those found with local help. |

## Known limitations

- Hover help, the help panel, completion and argument hints need local Ansys help. Online help for releases without it is planned for version 0.2.
- The help panel has no Back button yet.
- A few collapsible sections in the help pages don't expand in the panel.
- If you define a variable that has the same name as a label used in an argument (for example a variable `x` and `NSEL,S,LOC,X`), that label is also coloured as a variable.
- About 3.5% of command arguments have no description in hover and hints, usually because their meaning depends on another argument. **Open full help** always shows the complete page.
- In very large files (over 500,000 lines, such as some Workbench `.dat` files), variables are not highlighted, to keep typing responsive. Everything else works.
- Linux install locations are supported but have not been tested yet.

## Feedback and development

Report problems and ideas on [GitHub](https://github.com/agrishin/apdl-language-tools-vs-code/issues).

To work on the extension: clone the repository, run `npm install`, and press F5 in VS Code to start a test window. `npm run test:extractor` runs the unit tests, and `npm run package` builds the `.vsix` file.

## License

MIT. Ansys and Mechanical APDL are trademarks of their respective owners. This extension is not affiliated with or endorsed by Ansys.
