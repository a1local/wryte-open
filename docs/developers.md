# Wryte Open for developers

[Back to the reader](../README.md) · [Project file format](format.md) · [Example projects](../examples/)

Use the command line to extract a manuscript or the JavaScript library to read one from another tool. The browser reader and the Node.js library share the project and RTF readers.

## Command line

Use Node.js 22 or later. Run the commands from the repository root. There is no dependency installation or build step.

```sh
node cli.js list "examples/The Crossing.wryte"
node cli.js extract "examples/The Crossing.wryte" --format markdown --output crossing.md
node cli.js extract "examples/The Crossing.wryte" --item 023C922E-E799-4A11-91AA-000000000002
node cli.js extract "examples/The Crossing.wryte" --checkpoint 023C922E-E799-4A11-91AA-000000000007
node cli.js recover "examples/The Crossing.wryte/Content/023C922E-E799-4A11-91AA-000000000003.rtf"
```

Use `list --json` to get the index with IDs, roles, inclusion flags and checkpoints. Use `--include-excluded` for omitted drafts. `--partial` marks missing passages if at least one text is readable. Exit codes are 0 for a completed operation, 1 for a failure and 2 for a partial extraction. Check warnings on standard error even when the command succeeds.

Output goes to standard output unless you specify `--output`, which requires a new file and an existing parent directory outside the project. Prefer this option to shell redirection, which can overwrite a file before the reader starts.

## Library

```js
const { readProject, recoverText, readRTF, countWords } = require('./src')

async function example() {
  const project = await readProject('examples/The Crossing.wryte')
  const chapter = project.items.find(item => item.title === 'The ferry')
  const copy = await project.extract({ item: chapter.id, format: 'markdown' })
  console.log(copy.text, copy.wordCount, copy.warnings)
}
example().catch(console.error)
```

- `readProject(directory)` resolves to an object with `title`, `version`, ordered `items` and `extract(options)`. The index is read first. Scene bodies are loaded only when requested.
- `extract` accepts an optional `item` or `checkpoint` UUID, `format` of `text` or `markdown`, and the booleans `includeExcluded` and `partial`. Its promise yields `text`, `headings` (level and UTF-16 start and exclusive end offsets), `documents`, `wordCount`, `missing` and `warnings`.
- `recoverText(path)` reads a standalone RTF file asynchronously. `readRTF(bytes)` accepts a Uint8Array synchronously. Both return text and warnings. `countWords(string)` counts whitespace-separated tokens containing a Unicode letter or number.

## Supported formats and limits

The reader handles project formats 1 and 2, ordinary RTF and directory-based RTFD. It reads the RTF text controls used by Wryte. Some external RTF dialects, complex tables, legacy encodings and single-file RTFD need another reader. The browser and project library limit each loaded file to 64 MiB. Use trusted local copies. A successful extraction cannot verify that every original passage survived earlier edits or sync.

## Tests and contributions

Run `npm test` for the library, recovery and command-line checks. For a browser check, open both examples, compare a downloaded draft with the CLI output, select a checkpoint and try an individual RTF. Include a small fictional test case with fixes. Never attach a real manuscript, screenshots of private notes or personal paths to an issue. Report sensitive problems privately to hello@wryte.net.
