# Reading the Wryte project format

This reference describes the files used by project versions 1 and 2. It is intended for reading a copy, including with tools independent of Wryte. A recovered manuscript cannot replace a complete project backup.

## Package layout

A project is a directory. macOS can display the whole directory as a document. In Finder, **Show Package Contents** reveals the files. Older projects may use the extension `.quire`.

```text
Book.wryte/
  project.json
  history.json
  Content/
    <item UUID>.rtf
    <another item UUID>.rtfd/
      TXT.rtf
      WryteAttributes.json
      <attachments>
  Snapshots/
    <checkpoint UUID>.rtf
    <another checkpoint UUID>.rtfd/
      TXT.rtf
      <optional sidecar and attachments>
  Files/
    <research files>
```

Only `project.json` is needed to read the index. The other members depend on the project. Read JSON as UTF-8. Timestamps are ISO 8601 strings. A UUID uses 32 hexadecimal digits in groups of 8, 4, 4, 4 and 12, separated by hyphens. Compare UUIDs case-insensitively. Look up actual directory entries on case-sensitive file systems.

## Recover a manuscript by hand

1. In `project.json`, find the entry in `roots` with `role` equal to `draft`. Section titles can be translated or renamed.
2. Visit its `children` in array order. Read each text before its children. Descend into folders as well. For a copy that respects Include in Book, skip an item and its descendants when `includeInCompile` is false. A missing flag means true.
3. For each `text`, look for its `id` under `Content`. Open either `<id>.rtf` or `<id>.rtfd/TXT.rtf` with an RTF reader. The filename carries the identity. Titles need not be unique, and directory order has no significance.
4. For earlier versions look up `snapshots` on the text, then use each snapshot’s own `id` under `Snapshots`. These files are independent versions. Keep them separate from the current manuscript.

If the index is unusable, individual text files can still be read. The original order and mapping to titles may be lost. Preserve unreferenced or conflict copies. If two files share an ID, or an expected body is missing, flag it for review. Never silently choose a winner or insert an empty scene.

[The Crossing](../examples/The%20Crossing.wryte/project.json) demonstrates the mapping. Its first scene has an ID ending in `003` and a checkpoint ending in `007`. The next scene ends in `004` and has an RTFD sidecar. The text ending in `005` is excluded.

## Project index

The root object contains a string `title`, a string `author` and an ordered `roots` array. Older projects can omit `id` and `formatVersion`. A missing version means 1. Version 2 supports boards. Projects without boards may still use version 1. Neither number is the application version. Stop automatic extraction for an unknown version and offer individual file recovery. Never rewrite the index from a partial model.

Optional fields can be absent. Readers should ignore unknown descriptive fields, keep the original package intact and flag unknown structural elements.

| Key | Meaning |
| --- | --- |
| `id` | Project UUID, independent of title and location |
| `draftTarget`, `sessionTarget` | Word goals, with zero meaning no goal |
| `isFiction`, `isScreenplay` | Boolean project preferences |
| `manuscriptNames` | `folders`, `chaptersAndScenes`, `chaptersAndSections` or `storiesAndScenes` |
| `labels`, `keywords` | Arrays of definitions with `id`, `name` and `colorHex` |
| `statuses` | Definitions with `id` and `name` |
| `collections` | `id`, `name`, `itemIDs` and optional `query`. A saved search uses the query in place of the explicit IDs |
| `metadataFields` | Definitions with `id`, `name`, `kind` and `showInOutliner`. Kinds are `text`, `number`, `date` and `checkbox` |
| `comments`, `academic`, `textStyles` | Annotations and named definitions described below |
| `compile` | Output settings described below |
| `importReport` | Optional record of an earlier import, including its source type, date, counts and messages |

### Binder items

Every item has a UUID `id`, a `title` and a `kind`. Item UUIDs must be unique across the tree. A `folder` groups children. A `text` has a body and may have children. A `file` refers to research material. A `board` stores planning data in the index. Only top-level folders have a `role` of `draft`, `research`, `trash` or `boards`. The last section can be absent. Root order and display names are unreliable ways to identify sections.

| Fields | Representation |
| --- | --- |
| `children`, `snapshots` | Ordered arrays, empty when omitted |
| `synopsis`, `notes` | Strings separate from the scene body. They may contain private writing |
| `created`, `modified` | Timestamps where recorded |
| `includeInCompile`, `wordTarget`, `isScreenplay` | Boolean inclusion, optional numeric goal and screenplay flag |
| `labelID`, `statusID`, `keywordIDs` | Optional definition UUIDs and a list of keyword UUIDs |
| `metadata` | Object keyed by field UUID. Values are strings, including numbers, YYYY-MM-DD dates and `true` or `false` |
| `corkboardPosition`, `corkboardLayout` | Position with numeric `x` and `y`, and layout `grid`, `freeform` or `lanes` |
| `fileName`, `originalFileName`, `sourceURL` | Local file under `Files`, display name and source address. A saved web link can have no offline file |
| `trashedFrom`, `trashedFromIndex`, `trashedFromRoot` | Former parent ID, position and section role, where known |
| `bookPage` | Optional `copyright`, `dedication`, `alsoBy`, `acknowledgements` or `aboutAuthor` |
| `post` | Optional publishing record with `site`, `postID`, `link`, `status`, `sent`, `categoryIDs`, `tags` and `pictures`. Each picture records `digest`, `mediaID` and `url` |
| `board` | Optional object with `notes`, `lines` and `groups` arrays |

Research files can contain arbitrary data. Never treat a title, original filename, link target or attachment name as a trusted path. Do not follow symbolic links, fetch source URLs or run embedded objects to recover plain text.

A checkpoint entry contains `id`, `title`, `date` and `wordCount`. Checkpoint IDs are unique across checkpoints. Optional `anchoredNotes` holds the academic notes captured with that version. Earlier checkpoints can lack the field. The saved word count is descriptive, not a checksum.

### Rich text, annotations and links

An RTF body typically begins with `{\rtf1`. Read the bytes with an RTF decoder that understands code pages, escaped bytes, signed UTF-16 escapes, fallback characters and nested groups. Literal line breaks in the encoded file can be formatting whitespace. Apple writers can encode paragraph breaks as an escaped newline. Keep field display text separate from field instructions.

An RTFD directory contains `TXT.rtf` and can also contain pictures and a UTF-8 `WryteAttributes.json` sidecar. It can exist solely to carry annotations. A flattened RTFD stored as one binary file requires a compatible decoder. Preserve the complete directory or file for full fidelity.

The sidecar is an array of ranges like this one.

```json
[
  {
    "key": "WryteComment",
    "value": "023C922E-E799-4A11-91AA-000000000011",
    "location": 3,
    "length": 5
  }
]
```

`location` is zero-based and `length` is positive. Both use UTF-16 code units of the decoded attributed string, including paragraph separators and attachment characters. A supplementary character such as 🌊 takes two units. Apply ranges before changing newlines, expanding placeholders or escaping Markdown. Ignore out-of-bounds ranges. The plain-text reader does not reapply these attributes.

| Key | String value |
| --- | --- |
| `WryteComment` | UUID in project `comments` |
| `WryteStyle` | UUID in project `textStyles` |
| `WrytePictureSize` | Display dimensions in twips, for example `2400x1600`. Twenty twips equal one point |
| `WryteMarkdownEnd` | End of an emphasis shortcut. The value begins with `bold:` or `italic:` followed by the original font name |

Comments contain `id`, `itemID`, `text`, `isResolved`, `created` and `modified`. A comment’s text is stored independently of its range.

Internal RTF link targets can be `wryte://item/<UUID>` for a document, `wryte-note://<UUID>` for a note or `wryte-citation://<UUID>?locator=...` for a source with an optional locator. Treat these as references. Displaying plain text does not expand a citation or footnote.

### Other data in project.json

- **Academic material** — `academic` stores `style` (`apa` or `mla`), `includeBibliography`, `affiliation`, `course`, `instructor`, `dueDate`, `notes` and `sources`. Notes carry `id`, `itemID`, `kind` (`footnote` or `endnote`) and `text`. Sources carry `id`, `kind` (`book`, `article` or `website`), `authors` separated by newlines, `title`, `year`, `publisher`, `container`, `volume`, `issue`, `pages`, `doi`, `url`, `referenceOverride` and `isArchived`.
- **Named styles** — A style has `id`, `name`, `isArchived`, `definition` and an array of `overrides` pairing a format with a definition. Definitions include `fontFamily`, `fontSize`, `bold`, `italic`, `alignment` (`left`, `centre`, `right` or `justified`), `lineHeight`, `firstLineIndent`, `headIndent`, `spacingBefore` and `spacingAfter`.
- **Boards** — Notes store `id`, `text`, `x`, `y`, `width` and an optional `labelID`. Groups store `id`, `title`, `x`, `y`, `width`, `height` and optional `labelID`. Coordinates are in points. Lines have `id`, note IDs `from` and `to`, and `arrows` (`none`, `forward`, `backward` or `both`). IDs are distinct within a board. See [Night Watch](../examples/Night%20Watch.wryte/project.json).
- **Import reports** — `source`, optional `date`, arrays of `warnings` and `notices`, and integer counts of `folders`, `documents`, `words`, `researchDocuments`, `researchFiles`, `synopses`, `notes`, `labels`, `statuses`, `tags`, `links`, `checkpoints` and `comments`. Older reports can omit counts.

### Output preferences

These fields describe a previous choice of output. They do not change how the stored manuscript is decoded.

| Fields in `compile` | Values |
| --- | --- |
| `format` | `docx`, `rtf`, `pdf`, `epub`, `markdown`, `plainText`, `html`, `fdx` |
| `formatting` | `asWritten`, `manuscript`, `classic`, `modern`, `apa`, `mla`, `screenplay` |
| `pageSize` | `letter`, `a4`, `trade5x8`, `trade5_5x8_5`, `trade6x9` |
| `sceneSeparator` | `asterisks`, `hash`, `blankLine`, `none` |
| Heading and page flags | `includeTitlePage`, `folderTitlesAsHeadings`, `textTitlesAsHeadings`, `chapterPageBreaks`, `chaptersOnRightPages` |
| Other flags | `includeScriptNotes`, `includeHighlights`, `useGeneratedReaderCover` |
| Book details | Optional `coverFileName` in Files, `language` tag and stable `bookID` UUID |

## Writing history

Optional `history.json` has its own version number. In version 1, `days` maps each local calendar date to counts of words added and removed. It contains no revision text. Use Snapshots to recover earlier wording.

```json
{"formatVersion":1,"days":{"2026-01-04":{"added":14,"removed":0}}}
```
