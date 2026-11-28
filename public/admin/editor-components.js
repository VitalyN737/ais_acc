// Custom blocks for Sveltia's Markdown editor ("+" / insert menu in every Body/Description field).
// Each block stores its options in an HTML-comment marker; the site reads them in
// src/services/remarkSveltiaBlocks.ts and styles them in src/index.css (.markdown-body).
(function () {
  const escapeHtml = (value) => String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");

  const select = (name, label, options, defaultValue) => ({
    name,
    label,
    widget: "select",
    default: defaultValue ?? options[0][1],
    options: options.map(([optionLabel, value]) => ({ label: optionLabel, value })),
  });

  // Options helpers shared by the components
  const defaultsOf = (fields) => Object.fromEntries(fields.map(({ name, default: value }) => [name, value]));
  const readOptions = (fields, source) => {
    const result = defaultsOf(fields);
    for (const { name, options } of fields) {
      if (options.some(({ value }) => value === source?.[name])) result[name] = source[name];
    }
    return result;
  };
  const parseAttrs = (attrs = "") => {
    const parsed = {};
    for (const [, key, value] of attrs.matchAll(/(\w+)="([^"]*)"/g)) parsed[key] = value;
    return parsed;
  };
  const writeAttrs = (fields, values) => fields.map(({ name }) => ` ${name}="${values[name]}"`).join("");

  /* ---------------------------------------------------------------- Table */

  const escapeCell = (value) => String(value ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\|/g, "\\|")
    .replace(/\n/g, "<br>");

  const splitRow = (line) => {
    const cells = [];
    let cell = "";
    let escaped = false;
    for (const character of line.trim()) {
      if (escaped) {
        cell += character;
        escaped = false;
      } else if (character === "\\") {
        escaped = true;
      } else if (character === "|") {
        cells.push(cell.trim());
        cell = "";
      } else {
        cell += character;
      }
    }
    cells.push(cell.trim());
    if (cells[0] === "") cells.shift();
    if (cells.at(-1) === "") cells.pop();
    return cells.map((value) => value.replace(/<br\s*\\?\/?\s*>/gi, "\n"));
  };

  const TABLE_STYLE = [
    select("borders", "Cell borders", [
      ["All borders", "all"],
      ["Horizontal lines only", "horizontal"],
      ["Vertical lines only", "vertical"],
      ["Outer frame only", "outer"],
      ["Inner lines only (no frame)", "inner"],
      ["No borders", "none"],
    ]),
    select("weight", "Border thickness", [["Thin", "thin"], ["Medium", "medium"], ["Thick", "thick"]]),
    select("color", "Border color", [["Subtle", "subtle"], ["Bright", "bright"], ["Blue", "accent"], ["Gold", "gold"]]),
    select("header", "First row is a header", [["Yes", "on"], ["No (looks like a normal row)", "off"]]),
    select("headerBg", "Header background", [
      ["Light gray", "subtle"], ["Stronger gray", "strong"], ["Blue", "accent"],
      ["Dark blue", "primary"], ["Gold", "gold"], ["None", "none"],
    ]),
    select("headerColor", "Header text color", [
      ["Default", "default"], ["White", "white"], ["Blue", "accent"], ["Gold", "gold"], ["Dark", "dark"],
    ]),
    select("headerSize", "Header font size", [["Small", "small"], ["Normal", "normal"], ["Large", "large"]], "normal"),
    select("headerCase", "Header letters", [["As typed", "normal"], ["UPPERCASE", "upper"]]),
    select("align", "Text alignment", [["Left", "left"], ["Center", "center"], ["Right", "right"]]),
    select("fontSize", "Table font size", [["Small", "small"], ["Normal", "normal"], ["Large", "large"]], "normal"),
    select("padding", "Cell spacing", [["Compact", "compact"], ["Normal", "normal"], ["Spacious", "spacious"]], "normal"),
    select("stripes", "Striped rows", [["No", "off"], ["Yes", "on"]]),
    select("hover", "Highlight row on mouse hover", [["No", "off"], ["Yes", "on"]]),
    select("width", "Table width", [["Full width", "full"], ["Fit content", "auto"]]),
  ];

  const buildTable = ({ headers = [], rows = [], ...rest }) => {
    const columns = headers.length ? headers : ["Column 1", "Column 2"];
    const header = `| ${columns.map(escapeCell).join(" | ")} |`;
    const divider = `| ${columns.map(() => "---").join(" | ")} |`;
    const body = rows.map(({ cells = [] }) =>
      `| ${columns.map((_, index) => escapeCell(cells[index] ?? "")).join(" | ")} |`,
    );
    const attrs = writeAttrs(TABLE_STYLE, readOptions(TABLE_STYLE, rest));
    return `<!-- sveltia-table${attrs} -->\n${[header, divider, ...body].join("\n")}\n<!-- /sveltia-table -->`;
  };

  const tablePreview = ({ headers = [], rows = [], ...rest }) => {
    const o = readOptions(TABLE_STYLE, rest);
    const line = `${{ thin: 1, medium: 2, thick: 4 }[o.weight]}px solid ${{ subtle: "#bbb", bright: "#666", accent: "#60a5fa", gold: "#fbbf24" }[o.color]}`;
    const cellBorder = {
      all: `border:${line}`,
      inner: `border:${line}`,
      horizontal: `border-top:${line};border-bottom:${line}`,
      vertical: `border-left:${line};border-right:${line}`,
    }[o.borders] || "border:0";
    const padding = { compact: "3px 6px", normal: "6px 10px", spacious: "12px 16px" }[o.padding];
    const cellStyle = `${cellBorder};padding:${padding};text-align:${o.align}`;
    const tableStyle = [
      "border-collapse:collapse",
      o.width === "auto" ? "" : "width:100%",
      `font-size:${{ small: "0.875em", normal: "1em", large: "1.15em" }[o.fontSize]}`,
      o.borders === "outer" ? `border:${line}` : "",
      o.borders === "inner" ? "border-style:hidden" : "",
    ].filter(Boolean).join(";");
    const headStyle = o.header === "off" ? ";font-weight:normal" : [
      "",
      `background:${{ subtle: "rgba(127,127,127,.15)", strong: "rgba(127,127,127,.35)", accent: "rgba(96,165,250,.35)", primary: "#003366", gold: "rgba(251,191,36,.35)", none: "transparent" }[o.headerBg]}`,
      o.headerColor === "default" ? "" : `color:${{ white: "#fff", accent: "#60a5fa", gold: "#d97706", dark: "#0a141f" }[o.headerColor]}`,
      `font-size:${{ small: "0.8em", normal: "1em", large: "1.2em" }[o.headerSize]}`,
      o.headerCase === "upper" ? "text-transform:uppercase;letter-spacing:.05em" : "",
    ].filter(Boolean).join(";");
    const columns = headers.length ? headers : ["Column 1", "Column 2"];
    const headingCells = columns.map((title) => `<th style="${cellStyle}${headStyle}">${escapeHtml(title)}</th>`).join("");
    const bodyRows = rows.map(({ cells = [] }, rowIndex) => `<tr style="${o.stripes === "on" && rowIndex % 2 ? "background:rgba(127,127,127,.1)" : ""}">${columns
      .map((_, index) => `<td style="${cellStyle}">${escapeHtml(cells[index] ?? "")}</td>`)
      .join("")}</tr>`).join("");
    return `<table style="${tableStyle}"><thead><tr>${headingCells}</tr></thead><tbody>${bodyRows}</tbody></table>`;
  };

  CMS.registerEditorComponent({
    id: "table",
    label: "Table",
    icon: "table",
    fields: [
      {
        name: "headers",
        label: "Columns",
        widget: "list",
        field: { name: "header", label: "Column heading", widget: "string" },
        default: ["Column 1", "Column 2"],
      },
      {
        name: "rows",
        label: "Rows",
        widget: "list",
        fields: [{
          name: "cells",
          label: "Cells",
          widget: "list",
          field: { name: "cell", label: "Cell", widget: "string" },
        }],
        default: [{ cells: ["", ""] }],
      },
      ...TABLE_STYLE,
    ],
    pattern: /^<!-- sveltia-table(?<attrs>[^>]*?)-->\s*\n(?<table>(?:\|.*\|\s*\n?)+)<!-- \/sveltia-table -->$/m,
    fromBlock: ({ groups: { attrs = "", table } = {} }) => {
      const lines = (table ?? "").trim().split("\n");
      return {
        ...readOptions(TABLE_STYLE, parseAttrs(attrs)),
        headers: splitRow(lines[0] ?? ""),
        rows: lines.slice(2).map((line) => ({ cells: splitRow(line) })),
      };
    },
    toBlock: buildTable,
    toPreview: tablePreview,
  });

  /* ----------------------------------------------------------- Text style */

  const TEXT_STYLE = [
    select("color", "Text color", [
      ["Default", "default"], ["White", "white"], ["Gray", "muted"], ["Blue", "accent"],
      ["Gold", "gold"], ["Red", "red"], ["Green", "green"], ["Purple", "purple"],
    ]),
    select("size", "Font size", [["Small", "small"], ["Normal", "normal"], ["Large", "large"], ["Extra large", "xlarge"]], "normal"),
    select("align", "Alignment", [["Left", "left"], ["Center", "center"], ["Right", "right"], ["Justify", "justify"]]),
    select("weight", "Weight", [["Normal", "normal"], ["Bold", "bold"]]),
    select("style", "Style", [["Normal", "normal"], ["Italic", "italic"]]),
    select("box", "Background / frame", [
      ["None", "none"], ["Gray box", "subtle"], ["Blue note", "accent"], ["Gold note", "gold"], ["Line on the left", "line"],
    ]),
  ];
  const TEXT_PREVIEW = {
    color: { default: "", white: "#fff", muted: "#64748b", accent: "#2563eb", gold: "#d97706", red: "#dc2626", green: "#16a34a", purple: "#9333ea" },
    size: { small: "0.875em", normal: "1em", large: "1.25em", xlarge: "1.6em" },
    box: {
      none: "",
      subtle: "background:rgba(127,127,127,.12);border:1px solid rgba(127,127,127,.3);border-radius:12px;padding:12px 16px",
      accent: "background:rgba(96,165,250,.15);border-left:4px solid #60a5fa;padding:12px 16px",
      gold: "background:rgba(251,191,36,.15);border-left:4px solid #fbbf24;padding:12px 16px",
      line: "border-left:4px solid rgba(127,127,127,.5);padding-left:16px",
    },
  };

  CMS.registerEditorComponent({
    id: "text-style",
    label: "Text style (color, size, alignment, box)",
    icon: "format_color_text",
    fields: [
      {
        name: "text",
        label: "Text (Markdown: **bold**, *italic*, [link](https://…), - list item)",
        widget: "text",
      },
      ...TEXT_STYLE,
    ],
    pattern: /^<!-- sveltia-text(?<attrs>[^>]*?)-->\s*\n(?<text>[\s\S]*?)\n\s*<!-- \/sveltia-text -->$/m,
    fromBlock: ({ groups: { attrs = "", text = "" } = {} }) => ({
      ...readOptions(TEXT_STYLE, parseAttrs(attrs)),
      text: text.trim(),
    }),
    toBlock: ({ text = "", ...rest }) =>
      `<!-- sveltia-text${writeAttrs(TEXT_STYLE, readOptions(TEXT_STYLE, rest))} -->\n\n${String(text).trim()}\n\n<!-- /sveltia-text -->`,
    toPreview: ({ text = "", ...rest }) => {
      const o = readOptions(TEXT_STYLE, rest);
      const style = [
        TEXT_PREVIEW.color[o.color] ? `color:${TEXT_PREVIEW.color[o.color]}` : "",
        `font-size:${TEXT_PREVIEW.size[o.size]}`,
        `text-align:${o.align}`,
        o.weight === "bold" ? "font-weight:700" : "",
        o.style === "italic" ? "font-style:italic" : "",
        TEXT_PREVIEW.box[o.box],
      ].filter(Boolean).join(";");
      const html = escapeHtml(text).split(/\n{2,}/).map((part) => `<p style="margin:0 0 .5em">${part.replace(/\n/g, "<br>")}</p>`).join("");
      return `<div style="${style}">${html}</div>`;
    },
  });

  /* -------------------------------------------------------------- Divider */

  CMS.registerEditorComponent({
    id: "divider",
    label: "Divider (horizontal line)",
    icon: "horizontal_rule",
    fields: [],
    pattern: /^\*\*\*$/m,
    fromBlock: () => ({}),
    toBlock: () => "***",
    toPreview: () => '<hr style="border:0;border-top:1px solid #999;margin:16px 0">',
  });
}());
