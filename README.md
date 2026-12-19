<h1 align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/images/wryte-open-dark.jpg">
    <img src="docs/images/wryte-open-light.jpg" width="100%" alt="Wryte Open">
  </picture>
</h1>

<p align="center">
  <strong>Read your Wryte manuscript in a browser, even if you no longer have the app.</strong><br>
  Save a chapter, a scene, an earlier draft or the whole book as plain text or Markdown.
</p>

<p align="center">
  <a href="https://github.com/a1local/wryte-open/archive/refs/heads/main.zip"><strong>Download Wryte Open (ZIP)</strong></a>
  &nbsp; · &nbsp; <a href="docs/format.md">File format</a>
  &nbsp; · &nbsp; <a href="docs/developers.md">Developer guide</a>
  &nbsp; · &nbsp; <a href="https://wryte.net/open/">Wryte Open on wryte.net</a>
</p>

## Open your book

1. **Unzip the download.** Keep the folder together and open `reader.html` in a desktop browser.
2. **Click Choose project folder.** Select a fully downloaded copy of your `.wryte` project. Look for the folder containing `project.json`.
3. **Choose what to save.** Pick **Whole manuscript**, a chapter, a scene or a checkpoint. Select **Plain text** or **Markdown**, then **Download**. Save the copy outside the project.

**Your writing stays on your computer.** Some browsers call folder access an upload. Wryte Open reads the files locally, leaves the originals untouched and works with the internet disconnected.

> **On a Mac** · If Finder treats your project as one file, duplicate it first. Remove the `.wryte` extension from the copy, then choose that folder in the reader.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/images/reader-dark.png">
  <img src="docs/images/reader-light.png" width="100%" alt="The Crossing open in the reader, with chapters and saved checkpoints on the left and a plain text preview on the right.">
</picture>

### Try a checkpoint

Open [The Crossing](examples/The%20Crossing.wryte) from the downloaded `examples` folder. In the current draft, the ferry leaves at six. Choose **First pass** under **Departure**. In that earlier draft, it leaves at five.

## What the reader saves

| Choose | What you get |
| --- | --- |
| **Whole manuscript** | Chapters and scenes in their saved order. Research, boards, Trash and excluded drafts stay out. |
| **Include excluded texts** | Omitted passages within the selected folder. You can also choose an individual excluded, research or trashed text directly. |
| **Plain text** | Titles, paragraphs and the words you wrote. |
| **Markdown** | Headings that follow the structure of your book, with literal punctuation escaped where needed. |

Keep your original project for images, formatting, links, comments, footnotes, notes and other metadata. The reader counts words in recovered body text, so the total can differ from Wryte’s. Check your copy before sharing it.

## Recover a missing passage

- **A scene is missing or unreadable.** Check that syncing has finished. Work from a copy with the project closed. Choose **Recover available texts and mark gaps** if you want an incomplete copy with missing sections marked.
- **The project won’t open.** Choose **Open one RTF file** and look in `Content` for the current text or `Snapshots` for earlier versions. Inside an `.rtfd` folder, choose `TXT.rtf`.
- **Two files appear to contain the same scene.** Keep both and open them separately. The reader cannot recover unsaved edits or recreate absent files.

The [file format guide](docs/format.md) explains how to match a title to a file by hand. The [developer guide](docs/developers.md) covers the command line, JavaScript library, supported formats and tests. The second example, [Night Watch](examples/Night%20Watch.wryte), includes a planning board.

## Help and licence

For help, contact [hello@wryte.net](mailto:hello@wryte.net). Use fictional text when reporting a problem. Keep manuscripts, private notes and personal file paths out of issue reports.

The [MIT licence](LICENSE) covers the code, documentation and fictional examples. You keep the rights to your writing. Wryte’s logo and artwork in `brand/` and `docs/images/` are separate from the code licence.

[Wryte for Mac, Windows, iPad and iPhone](https://wryte.net/) · [Support](https://wryte.net/support/)
