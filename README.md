# Paper Map

Explore connections between papers in Zotero using the tags you add while reading. Click a line to see which highlights, comments, authors or library tags connect two papers.

**Zotero 10.0.x** · **English** · [MIT license](LICENSE) · [Release history](CHANGELOG.md)

![Paper Map showing connections between sample papers on aeroacoustics](docs/map.png)

## Install

1. Download **[Paper-Map.xpi](https://github.com/GEOgelmetti/zotero-paper-map/releases/latest/download/Paper-Map.xpi)** from the [latest release](https://github.com/GEOgelmetti/zotero-paper-map/releases/latest). These links become active when the first release is published.
2. Open **Tools → Plugins** in Zotero, click the gear and choose **Install Plugin From File…**. Select the XPI.
3. Select a collection or the library root and open **Tools → Paper Map**. Click **Refresh** after changing collections or adding annotations.

If you installed a local prototype through 2.3.0, remove the old Paper Map plugin first. The release uses a new permanent identifier. Removing the plugin leaves Zotero items and annotations in place.

## Try it with two papers

Tag a highlight in each paper with the same phrase, for example `Turbulence`. Open the map and click the dashed line. You can read both passages and their comments, jump back to either PDF, or copy a passage with its author, year, title, page and comment as plain text.

![Demo of filtering by tag, inspecting a connection and searching comments](docs/demo.gif)

### Read the map

Each black dot is a paper. Larger dots have more distinct neighbors within the current filters. Multiple shared tags make the line thicker. Nearby papers often have something in common, but distance has no fixed scientific meaning.

| Pattern | Connection |
| --- | --- |
| Solid | Shared library tags on papers or child notes |
| Dashed | Tags added to PDF annotations |
| Dotted | Matching author names |
| Dash-dot | Zotero Related Items |

A line can change pattern halfway when one paper uses a library tag and the other uses the same tag on a PDF annotation. Parallel lines show multiple kinds of connection. The greys come from [ColorBrewer Greys](https://cmap-docs.readthedocs.io/en/latest/catalog/sequential/colorbrewer%3Agreys_7/).

Toggle layers to change the map. Drag dots or the background, scroll to zoom, and use **Fit map** to recenter. Hover over a dot for its title and connection count. **Papers** lists every matching title.

### Compare what you read

Choose a tag to see its annotated passages across papers. **Compare** brings you back to the results after inspecting a paper. Search matches a continuous phrase in titles, authors, years, tags, highlighted text or PDF comments, ignoring case. It does not scan PDF body text or the contents of library notes.

![Passages with the same annotation tag shown together](docs/compare.png)

All screenshots use fictional examples.

## Scope and privacy

- The map includes direct collection members or top-level items in the selected library, including standalone PDFs. Only annotations available to Zotero can appear.
- Untagged highlights and comments remain searchable. Their text alone does not create links. Initials may differ from full names, and authors with identical names can match.
- Above 5,000 potential pairings across enabled groups, the map draws only the selected paper’s connections. All matching papers remain available.
- Paper Map reads your data locally and does not change library records or transmit papers, tags or notes. Zotero can contact GitHub for plugin updates. Copying a citation puts text on your system clipboard.

## Development and feedback

Build with Python 3.10+ and run the tests with Node.js 22+.

```sh
python build.py
node test.js
node tests/large.js
python tests/package.py
```

See the [release checklist](docs/maintainers.md) for platform checks and update packaging. [Report an issue](https://github.com/GEOgelmetti/zotero-paper-map/issues) with your Zotero version, operating system and steps to reproduce it. Please remove private paper titles and comments from screenshots.
