# Best-effort PPTX export

`export.mjs` converts a generated visual-explainer HTML slide deck into a static `.pptx` file.

The HTML deck remains the source of truth. This exporter is intentionally best-effort and supports simple decks with `<section class="slide">` elements. It extracts slide titles, short text, bullets, simple tables, code blocks, and Mermaid source placeholders.

It does not preserve:

- animations or transitions;
- reader rail, outline, help, deep links, or resume state;
- responsive layout;
- custom web fonts;
- live Mermaid rendering, Chart.js, SVG, canvas, or JavaScript behavior.

## Usage

Install the two dependencies once, inside this `pptx/` directory (`${CLAUDE_SKILL_DIR}` is the installed skill directory):

```bash
npm install --prefix "${CLAUDE_SKILL_DIR}/pptx" --no-package-lock --no-audit --no-fund
node "${CLAUDE_SKILL_DIR}/pptx/export.mjs" ~/.agent-html/<project>/my-deck.html ~/.agent-html/<project>/my-deck.pptx
```

If you omit the output path, the exporter writes beside the input with a `.pptx` suffix.

Use the HTML output for final fidelity. Use the `.pptx` as a portable static handoff when a presentation file is required.
