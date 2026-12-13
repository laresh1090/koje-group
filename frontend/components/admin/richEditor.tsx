"use client";

import { useEffect, useState } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "@tiptap/extension-link";
import Image from "@tiptap/extension-image";
import ImageGalleryPicker from "./imageGalleryPicker";

/**
 * Rich HTML editor for campaign bodies. WYSIWYG (TipTap) by default with a
 * toggle to raw-HTML source. Images are inserted from the reusable gallery
 * (always as absolute URLs, which emails require).
 *
 * `value` is HTML; `onChange` fires with HTML on every edit.
 */
export default function RichEditor({
  value,
  onChange,
}: {
  value: string;
  onChange: (html: string) => void;
}) {
  const [mode, setMode] = useState<"rich" | "html">("rich");
  const [showGallery, setShowGallery] = useState(false);

  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ heading: { levels: [2, 3] } }),
      Link.configure({ openOnClick: false, autolink: true }),
      Image.configure({ inline: false }),
    ],
    content: value || "<p></p>",
    editorProps: { attributes: { class: "koje-prose" } },
    onUpdate: ({ editor }) => onChange(editor.getHTML()),
  });

  // Keep the editor in sync if the value is replaced externally (e.g. loaded
  // from the server) while in rich mode.
  useEffect(() => {
    if (editor && mode === "rich" && value !== editor.getHTML()) {
      editor.commands.setContent(value || "<p></p>", { emitUpdate: false });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, editor]);

  if (!editor) return <p>Loading editor…</p>;

  const btn = (
    active: boolean,
    label: string,
    onClick: () => void,
    title?: string
  ) => (
    <button
      type="button"
      className={active ? "is-active" : ""}
      onClick={onClick}
      title={title ?? label}
    >
      {label}
    </button>
  );

  const addLink = () => {
    const prev = editor.getAttributes("link").href as string | undefined;
    const url = window.prompt("Link URL", prev ?? "https://");
    if (url === null) return;
    if (url === "") {
      editor.chain().focus().unsetLink().run();
      return;
    }
    editor.chain().focus().extendMarkRange("link").setLink({ href: url }).run();
  };

  const insertImage = (absoluteUrl: string, alt: string) => {
    editor.chain().focus().setImage({ src: absoluteUrl, alt }).run();
    setShowGallery(false);
  };

  return (
    <div className="koje-editor">
      <div className="koje-editor-toolbar">
        {mode === "rich" ? (
          <>
            {btn(editor.isActive("bold"), "B", () =>
              editor.chain().focus().toggleBold().run()
            )}
            {btn(editor.isActive("italic"), "I", () =>
              editor.chain().focus().toggleItalic().run()
            )}
            {btn(editor.isActive("heading", { level: 2 }), "H2", () =>
              editor.chain().focus().toggleHeading({ level: 2 }).run()
            )}
            {btn(editor.isActive("heading", { level: 3 }), "H3", () =>
              editor.chain().focus().toggleHeading({ level: 3 }).run()
            )}
            {btn(editor.isActive("bulletList"), "• List", () =>
              editor.chain().focus().toggleBulletList().run()
            )}
            {btn(editor.isActive("orderedList"), "1. List", () =>
              editor.chain().focus().toggleOrderedList().run()
            )}
            {btn(editor.isActive("blockquote"), "❝", () =>
              editor.chain().focus().toggleBlockquote().run()
            )}
            {btn(editor.isActive("link"), "🔗 Link", addLink)}
            {btn(false, "🖼 Image", () => setShowGallery(true))}
            <span className="spacer" />
            {btn(false, "↺", () => editor.chain().focus().undo().run(), "Undo")}
            {btn(false, "↻", () => editor.chain().focus().redo().run(), "Redo")}
          </>
        ) : (
          <span style={{ padding: "4px 8px", fontSize: "0.8rem", color: "#777" }}>
            Editing raw HTML
          </span>
        )}
        <span className="spacer" />
        {btn(mode === "html", mode === "html" ? "Visual" : "< > HTML", () =>
          setMode((m) => (m === "rich" ? "html" : "rich"))
        )}
      </div>

      {mode === "rich" ? (
        <EditorContent editor={editor} />
      ) : (
        <textarea
          className="koje-editor-html"
          value={value}
          onChange={(e) => onChange(e.target.value)}
          spellCheck={false}
        />
      )}

      {showGallery && (
        <ImageGalleryPicker
          onPick={insertImage}
          onClose={() => setShowGallery(false)}
        />
      )}
    </div>
  );
}
