// Formatting that plain Markdown can't express comes from custom Sveltia editor components
// (public/admin/editor-components.js). They write HTML-comment markers with options:
//
//   <!-- sveltia-table borders="outer" weight="thick" ... -->   followed by a Markdown table
//   <!-- sveltia-text color="accent" size="large" ... -->  ...Markdown...  <!-- /sveltia-text -->
//
// This plugin moves those options onto the rendered elements as data-* attributes
// (styled in src/index.css under .markdown-body) and drops every HTML comment from the output.
type Node = { type: string; value?: string; children?: Node[]; data?: Record<string, unknown> };

export const TABLE_OPTIONS: Record<string, string[]> = {
  borders: ["all", "none", "horizontal", "vertical", "outer", "inner"],
  weight: ["thin", "medium", "thick"],
  color: ["subtle", "bright", "accent", "gold"],
  header: ["on", "off"],
  headerBg: ["subtle", "strong", "accent", "primary", "gold", "none"],
  headerColor: ["default", "white", "accent", "gold", "dark"],
  headerSize: ["small", "normal", "large"],
  headerCase: ["normal", "upper"],
  align: ["left", "center", "right"],
  fontSize: ["small", "normal", "large"],
  padding: ["compact", "normal", "spacious"],
  stripes: ["off", "on"],
  hover: ["off", "on"],
  width: ["full", "auto"]
};

export const TEXT_OPTIONS: Record<string, string[]> = {
  color: ["default", "white", "muted", "accent", "gold", "red", "green", "purple"],
  size: ["small", "normal", "large", "xlarge"],
  align: ["left", "center", "right", "justify"],
  weight: ["normal", "bold"],
  style: ["normal", "italic"],
  box: ["none", "subtle", "accent", "gold", "line"]
};

const TABLE_MARKER = /^\s*<!--\s*sveltia-table\b([^>]*?)-->\s*$/;
const TEXT_OPEN = /^\s*<!--\s*sveltia-text\b([^>]*?)-->\s*$/;
const TEXT_CLOSE = /^\s*<!--\s*\/sveltia-text\s*-->\s*$/;
const COMMENT = /^\s*<!--[\s\S]*-->\s*$/;

const parseOptions = (attrs: string, allowed: Record<string, string[]>) => {
  const props: Record<string, string> = {};
  for (const [, key, value] of attrs.matchAll(/(\w+)="([^"]*)"/g)) {
    if (allowed[key]?.includes(value)) props[`data-${key.replace(/[A-Z]/g, c => `-${c.toLowerCase()}`)}`] = value;
  }
  return props;
};

const htmlMatch = (node: Node | undefined, pattern: RegExp) =>
  node?.type === "html" ? (node.value || "").match(pattern) : null;

// Sveltia's built-in table writes a line break inside a cell as a literal "\n"
const splitCellBreaks = (node: Node): Node[] => {
  if (node.type === "text" && node.value?.includes("\\n")) {
    return node.value.split("\\n").flatMap((part, index) => [
      ...(index ? [{ type: "break" }] : []),
      ...(part ? [{ type: "text", value: part }] : [])
    ]);
  }
  if (node.children) node.children = node.children.flatMap(splitCellBreaks);
  return [node];
};

const transform = (node: Node) => {
  if (!node.children) return;
  if (node.type === "tableCell") {
    node.children = node.children.flatMap(splitCellBreaks);
    return;
  }
  const result: Node[] = [];
  const source = node.children;

  for (let index = 0; index < source.length; index++) {
    const child = source[index];

    const textOpen = htmlMatch(child, TEXT_OPEN);
    if (textOpen) {
      // Wrap everything up to the matching close marker in a styled <div>
      let depth = 1;
      let end = index + 1;
      for (; end < source.length; end++) {
        if (htmlMatch(source[end], TEXT_OPEN)) depth++;
        if (htmlMatch(source[end], TEXT_CLOSE) && --depth === 0) break;
      }
      const wrapper: Node = {
        type: "sveltiaText",
        children: source.slice(index + 1, end),
        data: { hName: "div", hProperties: { className: ["styled-text"], ...parseOptions(textOpen[1], TEXT_OPTIONS) } }
      };
      transform(wrapper);
      result.push(wrapper);
      index = end;
      continue;
    }

    const tableMarker = htmlMatch(child, TABLE_MARKER);
    const next = source[index + 1];
    if (tableMarker && next?.type === "table") {
      const data = (next.data ||= {});
      data.hProperties = { ...(data.hProperties as object), ...parseOptions(tableMarker[1], TABLE_OPTIONS) };
    }

    if (child.type === "html" && COMMENT.test(child.value || "")) continue;
    transform(child);
    result.push(child);
  }

  node.children = result;
};

export default function remarkSveltiaBlocks() {
  return (tree: Node) => transform(tree);
}
