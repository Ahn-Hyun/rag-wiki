"use client";

import { useEffect, useMemo, useRef } from "react";
import type { JSONContent } from "@tiptap/core";
import { EditorContent, useEditor } from "@tiptap/react";
import { FloatingMenu } from "@tiptap/react/menus";

import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import Underline from "@tiptap/extension-underline";
import Typography from "@tiptap/extension-typography";
import TextAlign from "@tiptap/extension-text-align";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Table } from "@tiptap/extension-table";
import { TableRow } from "@tiptap/extension-table-row";
import { TableCell } from "@tiptap/extension-table-cell";
import { TableHeader } from "@tiptap/extension-table-header";

import { BlockIdExtension } from "@/lib/tiptap/block-id-extension";
import { SlashCommand } from "@/lib/tiptap/slash-command";

import { Toolbar, ToolbarGroup, ToolbarSeparator } from "@/components/tiptap-ui-primitive/toolbar/toolbar";
import { MarkButton } from "@/components/tiptap-ui/mark-button";
import { HeadingDropdownMenu } from "@/components/tiptap-ui/heading-dropdown-menu";
import { ListDropdownMenu } from "@/components/tiptap-ui/list-dropdown-menu";
import { BlockquoteButton } from "@/components/tiptap-ui/blockquote-button";
import { CodeBlockButton } from "@/components/tiptap-ui/code-block-button";
import { TextAlignButton } from "@/components/tiptap-ui/text-align-button";
import { UndoRedoButton } from "@/components/tiptap-ui/undo-redo-button";

export type NotionLikeEditorProps = {
  content: JSONContent;
  editable: boolean;
  placeholder?: string;
  onUpdate?: (doc: JSONContent) => void;
};

export function NotionLikeEditor({
  content,
  editable,
  placeholder = "Start writing...",
  onUpdate,
}: NotionLikeEditorProps) {
  const contentKey = useMemo(() => JSON.stringify(content), [content]);
  const lastUpdateKeyRef = useRef<string>("");

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    editorProps: {
      attributes: {
        class: "notion-like-editor",
      },
    },
    extensions: [
      StarterKit.configure({
        history: true,
        dropcursor: { width: 2 },
      }),
      Placeholder.configure({
        placeholder,
        emptyNodeClass: "is-empty with-slash",
      }),
      Typography,
      TextAlign.configure({
        types: ["heading", "paragraph"],
        defaultAlignment: "left",
      }),
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({
        resizable: false,
        lastColumnResizable: false,
        HTMLAttributes: { class: "tiptap-table" },
      }),
      TableRow,
      TableHeader,
      TableCell,
      Underline,
      Highlight.configure({ multicolor: true }),
      Link.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        HTMLAttributes: { rel: "noreferrer nofollow" },
      }),
      SlashCommand,
      BlockIdExtension,
    ],
    content,
    onUpdate: ({ editor }) => {
      const next = editor.getJSON();
      const nextKey = JSON.stringify(next);
      if (nextKey === lastUpdateKeyRef.current) return;
      lastUpdateKeyRef.current = nextKey;
      onUpdate?.(next);
    },
  });

  // 외부 content 변경 시 반영
  useEffect(() => {
    if (!editor) return;
    if (content) {
      // prop이 바뀔 때만 setContent
      if (contentKey !== lastUpdateKeyRef.current) {
        editor.commands.setContent(content, false);
        lastUpdateKeyRef.current = contentKey;
      }
    }
    editor.setEditable(editable);
  }, [editor, content, contentKey, editable]);

  if (!editor) return null;

  return (
    <div className="notion-like-editor-wrapper rounded-xl border border-slate-200 bg-white shadow-lg text-slate-900">
      {editable && (
        <Toolbar className="border-b border-slate-200 px-2 py-2 overflow-x-auto">
          <ToolbarGroup>
            <MarkButton editor={editor} type="bold" />
            <MarkButton editor={editor} type="italic" />
            <MarkButton editor={editor} type="underline" />
            <MarkButton editor={editor} type="strike" />
            <MarkButton editor={editor} type="code" />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup>
            <HeadingDropdownMenu editor={editor} levels={[1, 2, 3]} />
            <ListDropdownMenu editor={editor} />
            <BlockquoteButton editor={editor} />
            <CodeBlockButton editor={editor} />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup>
            <TextAlignButton editor={editor} align="left" />
            <TextAlignButton editor={editor} align="center" />
            <TextAlignButton editor={editor} align="right" />
          </ToolbarGroup>
          <ToolbarSeparator />
          <ToolbarGroup>
            <UndoRedoButton editor={editor} action="undo" />
            <UndoRedoButton editor={editor} action="redo" />
          </ToolbarGroup>
        </Toolbar>
      )}

      {editable && (
        <FloatingMenu editor={editor} className="notion-menu notion-menu-inline">
          <button
            onClick={() => editor.chain().focus().insertContent("/").run()}
            className="rounded-md border border-slate-200 bg-white px-2 py-1 text-sm hover:bg-slate-100"
          >
            +
          </button>
          <button
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            className={`rounded-md border px-2 py-1 text-sm ${
              editor.isActive("bulletList")
                ? "border-emerald-300/60 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white hover:bg-slate-100"
            }`}
          >
            • List
          </button>
          <button
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            className={`rounded-md border px-2 py-1 text-sm ${
              editor.isActive("heading", { level: 2 })
                ? "border-emerald-300/60 bg-emerald-50 text-emerald-700"
                : "border-slate-200 bg-white hover:bg-slate-100"
            }`}
          >
            H2
          </button>
        </FloatingMenu>
      )}

      <EditorContent editor={editor} className="prose max-w-none px-4 py-6 text-slate-900" />
    </div>
  );
}

