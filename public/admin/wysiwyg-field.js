// "wysiwyg" field type for Sveltia CMS: a TinyMCE editor that works like a normal word processor.
// Tables are edited in place, and all formatting (text, lists, colors, table/cell borders and
// backgrounds, merging cells...) comes from the same toolbar and menus.
// The field stores HTML. Older Markdown values are converted to HTML when they are opened.
// The site renders the HTML (sanitized) in src/App.tsx (RichText).
(function () {
  const TINYMCE_BASE = "https://cdn.jsdelivr.net/npm/tinymce@7.9.3";
  const MARKED_URL = "https://cdn.jsdelivr.net/npm/marked@18.3.0/+esm";
  const { React } = CMS;
  const h = React.createElement;

  let tinymceLoading;
  const loadTinyMCE = () => {
    if (window.tinymce) return Promise.resolve(window.tinymce);
    tinymceLoading ||= new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src = `${TINYMCE_BASE}/tinymce.min.js`;
      script.referrerPolicy = "origin";
      script.onload = () => resolve(window.tinymce);
      script.onerror = () => reject(new Error("TinyMCE failed to load"));
      document.head.appendChild(script);
    });
    return tinymceLoading;
  };

  let markedLoading;
  const isHtml = (value) => /^\s*</.test(value) && /<\/?[a-z][\s\S]*>/i.test(value);
  const toHtml = async (value) => {
    const text = typeof value === "string" ? value : Array.isArray(value) ? value.join("\n\n") : "";
    if (!text.trim() || isHtml(text)) return text;
    markedLoading ||= import(MARKED_URL);
    const { marked } = await markedLoading;
    // Sveltia's built-in table wrote line breaks inside cells as a literal "\n"
    const source = text.replace(/^(\|.*)$/gm, (row) => row.replace(/\\n/g, "<br>"));
    return marked.parse(source, { gfm: true, breaks: true });
  };

  // Mirrors the site's look (dark background, light text), so colors are chosen as they will appear
  const CONTENT_STYLE = `
    body { background: #0A141F; color: #f1f5f9; font-family: "Public Sans", system-ui, sans-serif;
           font-size: 16px; line-height: 1.6; margin: 12px 16px; }
    a { color: #60a5fa; }
    table { border-collapse: collapse; }
    th, td { border: 1px solid rgba(255,255,255,.2); padding: 8px 12px; vertical-align: top; }
    th { background: rgba(255,255,255,.1); }
    blockquote { border-left: 4px solid #60a5fa; margin-left: 0; padding-left: 16px; font-style: italic; }
    hr { border: 0; border-top: 1px solid rgba(255,255,255,.2); }
    img { max-width: 100%; height: auto; }
  `;

  const COLORS = [
    "F1F5F9", "White text", "FFFFFF", "White", "94A3B8", "Gray", "64748B", "Dark gray",
    "60A5FA", "Light blue", "003366", "Dark blue", "FBBF24", "Gold", "F87171", "Red",
    "4ADE80", "Green", "C084FC", "Purple", "0A141F", "Site background", "000000", "Black",
  ];

  const Control = (props) => {
    const { value, onChange, forID, pickFile } = props;
    const hostRef = React.useRef(null);
    const editorRef = React.useRef(null);
    const lastValueRef = React.useRef(undefined);
    const onChangeRef = React.useRef(onChange);
    const pickFileRef = React.useRef(pickFile);
    onChangeRef.current = onChange;
    pickFileRef.current = pickFile;
    const [error, setError] = React.useState("");

    React.useEffect(() => {
      let cancelled = false;
      let editor;
      (async () => {
        try {
          const [tinymce, html] = await Promise.all([loadTinyMCE(), toHtml(value)]);
          if (cancelled) return;
          [editor] = await tinymce.init({
            target: hostRef.current,
            license_key: "gpl",
            base_url: TINYMCE_BASE,
            suffix: ".min",
            promotion: false,
            branding: false,
            min_height: 320,
            max_height: 900,
            resize: true,
            plugins: "lists advlist link image table code autoresize charmap searchreplace fullscreen visualblocks wordcount",
            menubar: "edit insert format table tools",
            menu: {
              insert: { title: "Insert", items: "link image table hr charmap" },
              format: { title: "Format", items: "bold italic underline strikethrough superscript subscript | blocks fontsize align lineheight | forecolor backcolor | removeformat" },
            },
            toolbar: [
              "undo redo | blocks fontsize | bold italic underline strikethrough | forecolor backcolor",
              "alignleft aligncenter alignright alignjustify | bullist numlist outdent indent | link image table hr | removeformat code fullscreen",
            ].join(" | "),
            toolbar_mode: "wrap",
            // Table: the floating toolbar and the Table menu edit borders, backgrounds, merging...
            table_toolbar: "tableprops tabledelete | tableinsertrowbefore tableinsertrowafter tabledeleterow | tableinsertcolbefore tableinsertcolafter tabledeletecol | tablecellprops tablemergecells tablesplitcells | tablecellbackgroundcolor tablecellbordercolor tablecellborderwidth tablecellborderstyle",
            table_advtab: true,
            table_cell_advtab: true,
            table_row_advtab: true,
            table_appearance_options: true,
            table_style_by_css: true,
            table_default_attributes: {},
            table_default_styles: { width: "100%", "border-collapse": "collapse" },
            table_header_type: "sectionCells",
            table_border_widths: [
              { title: "None", value: "0px" }, { title: "Thin", value: "1px" },
              { title: "Medium", value: "2px" }, { title: "Thick", value: "4px" },
            ],
            table_cell_class_list: [],
            color_map: COLORS,
            color_cols: 4,
            custom_colors: true,
            font_size_formats: "12px 14px 16px 18px 20px 24px 28px 32px 40px",
            block_formats: "Paragraph=p; Heading 1=h1; Heading 2=h2; Heading 3=h3; Heading 4=h4; Quote=blockquote; Preformatted=pre",
            link_default_target: "_blank",
            link_assume_external_targets: true,
            image_caption: false,
            image_advtab: true,
            convert_urls: false,
            content_style: CONTENT_STYLE,
            // Images come from the CMS media library (same dialog as Image fields)
            file_picker_types: "image",
            file_picker_callback: async (callback) => {
              try {
                const picked = await pickFileRef.current?.();
                const file = Array.isArray(picked) ? picked[0] : picked;
                if (file?.value) callback(file.value, { alt: "" });
              } catch (pickError) {
                console.error(pickError);
              }
            },
            setup: (instance) => {
              instance.on("init", () => {
                instance.setContent(html || "");
                lastValueRef.current = typeof value === "string" ? value : undefined;
              });
              const emit = () => {
                const content = instance.getContent();
                if (content === lastValueRef.current) return;
                lastValueRef.current = content;
                onChangeRef.current(content);
              };
              instance.on("input change undo redo ExecCommand NodeChange keyup SetContent", () => {
                if (instance.initialized) emit();
              });
            },
          });
          if (cancelled) editor?.remove();
          else editorRef.current = editor;
        } catch (initError) {
          console.error(initError);
          if (!cancelled) setError(String(initError.message || initError));
        }
      })();
      return () => {
        cancelled = true;
        editorRef.current?.remove();
        editorRef.current = null;
      };
    }, []);

    // Value replaced from outside (e.g. switching locale or reverting the draft)
    React.useEffect(() => {
      const editor = editorRef.current;
      if (!editor || value === lastValueRef.current) return;
      toHtml(value).then((html) => {
        if (editorRef.current !== editor) return;
        lastValueRef.current = value;
        editor.setContent(html || "");
      });
    }, [value]);

    return h("div", { style: { width: "100%" } },
      error ? h("p", { style: { color: "#dc2626" } }, `Editor error: ${error}`) : null,
      h("textarea", { ref: hostRef, id: forID, defaultValue: "", style: { width: "100%", minHeight: 320 } }),
    );
  };

  const Preview = ({ value }) => {
    const [html, setHtml] = React.useState("");
    React.useEffect(() => { toHtml(value).then(setHtml); }, [value]);
    return h("div", { dangerouslySetInnerHTML: { __html: html } });
  };

  CMS.registerFieldType({ name: "wysiwyg", controlComponent: Control, previewComponent: Preview });
}());
