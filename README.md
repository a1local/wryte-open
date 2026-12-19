# Wryte Open

Read a Wryte manuscript on your own computer. Save a copy of the whole draft, one chapter, a scene or an earlier checkpoint. You can use Wryte Open without Wryte, an account or an internet connection.

## Read a project

1. Keep this folder together. If you have a ZIP, extract it first. Open [reader.html](reader.html) in a desktop browser that supports folder selection.
2. Click **Choose project folder** and select a fully downloaded copy of your `.wryte` project. The folder contains `project.json`. On a Mac, if Finder treats the project as one file, duplicate the project and remove the `.wryte` extension from the copy.
3. Choose **Whole manuscript**, a folder, a text or a checkpoint. Select **Plain text** or **Markdown**, then **Download**. Save the result outside your project.

Try [The Crossing](examples/The%20Crossing.wryte) first. The ferry leaves at six in the draft. Choose **First pass** under **Departure** to read the earlier version, where it leaves at five. [Night Watch](examples/Night%20Watch.wryte) shows a second format version with a separate planning board.

The browser may describe folder access as an upload. The page reads files locally. It has no server, analytics or remote assets. You can disconnect first. **Close project** clears the selection and preview. Downloaded copies stay on disk.

## What you get

The whole manuscript follows the saved chapter and scene order. It skips excluded branches, Research, boards and Trash. **Include excluded texts** includes omitted drafts within the selected folder. You can also explicitly select an individual excluded scene, research text or trashed text. Check the contents before sharing a copy.

Plain text includes titles and paragraph breaks. Markdown uses headings for the hierarchy and escapes literal markup. The word count covers recovered body text, excluding titles. It can differ from the count in the app. These are reading copies. Keep the original project for formatting, embedded files, links, comments, footnotes, notes, styles and other metadata. See the [file format](docs/format.md) for where to find them.

### If something is missing

- Check that sync has finished and the whole folder is available offline. Work from a copy while the project is closed.
- A missing, unreadable or ambiguous scene stops normal extraction. **Recover available texts and mark gaps** lets you make an explicitly incomplete copy. Check every warning and missing ID.
- If the index is damaged, choose **Open one RTF file**. Try an individual file under `Content` or `Snapshots`, or the `TXT.rtf` inside an `.rtfd` directory. A file in Snapshots may contain a different version of the same passage.
- Never delete an original file to resolve a conflict. Open both copies separately. Wryte Open cannot restore unsaved edits or recreate files that are absent.

## Command line

Use Node.js 22 or later. Run the following commands from this repository. There is no dependency installation or build step.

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

## Limits and development

The reader handles project formats 1 and 2, ordinary RTF and directory-based RTFD. It reads the RTF text controls used by Wryte. Some external RTF dialects, complex tables, legacy encodings and single-file RTFD need another reader. The browser and project library limit each loaded file to 64 MiB. Use trusted local copies. A successful extraction cannot verify that every original passage survived earlier edits or sync.

Run `npm test` for the library, recovery and command-line checks. For a browser check, open both examples, compare a downloaded draft with the CLI output, select a checkpoint and try an individual RTF. Include a small fictional test case with fixes. Never attach a real manuscript, screenshots of private notes or personal paths to an issue. Report sensitive problems privately to hello@wryte.net.

[MIT licence](LICENSE) for this repository. Writers retain the rights to their own manuscripts.
