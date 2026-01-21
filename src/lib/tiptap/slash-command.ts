import { Extension } from "@tiptap/core";
import Suggestion from "@tiptap/suggestion";
import type { Editor } from "@tiptap/react";

type CommandItem = {
  title: string;
  description: string;
  icon: string;
  action: (editor: Editor) => void;
};

const COMMANDS: CommandItem[] = [
  {
    title: "제목 1",
    description: "큰 제목",
    icon: "H1",
    action: (editor) => editor.chain().focus().toggleHeading({ level: 2 }).run(),
  },
  {
    title: "제목 2",
    description: "중간 제목",
    icon: "H2",
    action: (editor) => editor.chain().focus().toggleHeading({ level: 3 }).run(),
  },
  {
    title: "글머리 기호",
    description: "순서 없는 목록",
    icon: "•",
    action: (editor) => editor.chain().focus().toggleBulletList().run(),
  },
  {
    title: "번호 매기기",
    description: "순서 있는 목록",
    icon: "1.",
    action: (editor) => editor.chain().focus().toggleOrderedList().run(),
  },
  {
    title: "인용",
    description: "인용 블록",
    icon: "❝",
    action: (editor) => editor.chain().focus().toggleBlockquote().run(),
  },
  {
    title: "코드 블록",
    description: "코드를 위한 영역",
    icon: "{ }",
    action: (editor) => editor.chain().focus().toggleCodeBlock().run(),
  },
  {
    title: "체크리스트",
    description: "할 일 목록",
    icon: "☑",
    action: (editor) => editor.chain().focus().toggleTaskList().run(),
  },
  {
    title: "구분선",
    description: "섹션 분리",
    icon: "—",
    action: (editor) => editor.chain().focus().setHorizontalRule().run(),
  },
  {
    title: "테이블",
    description: "2x2 테이블 삽입",
    icon: "⌗",
    action: (editor) =>
      editor.chain().focus().insertTable({ rows: 2, cols: 2, withHeaderRow: true }).run(),
  },
];

export const SlashCommand = Extension.create({
  name: "slash-command",

  addOptions() {
    return {
      suggestion: {
        char: "/",
        command: ({ editor, range, props }: { editor: Editor; range: { from: number; to: number }; props: CommandItem }) => {
          props.action(editor);
          editor.chain().focus().deleteRange(range).run();
        },
        items: ({ query }: { query: string }) =>
          COMMANDS.filter((item) =>
            item.title.toLowerCase().includes(query.toLowerCase()) ||
            item.description.toLowerCase().includes(query.toLowerCase())
          ),
        allowSpaces: true,
        render: () => {
          let component: HTMLDivElement | null = null;
          let popup: HTMLDivElement | null = null;
          let selectedIndex = 0;

          return {
            onStart: (props) => {
              if (!props.items) return;
              component = document.createElement("div");
              component.className = "slash-menu";

              popup = document.createElement("div");
              popup.className = "slash-menu-popup";
              popup.appendChild(component);

              document.body.appendChild(popup);
              renderItems(component, props, selectedIndex);
              positionPopup(popup, props.clientRect?.());
            },
            onUpdate: (props) => {
              if (!component || !popup) return;
              const len = props.items?.length ?? 0;
              selectedIndex = Math.max(0, Math.min(selectedIndex, Math.max(0, len - 1)));
              renderItems(component, props, selectedIndex);
              positionPopup(popup, props.clientRect?.());
            },
            onKeyDown: (props) => {
              const itemLength = props.items?.length ?? 0;
              if (itemLength === 0) return false;
              if (props.event.key === "Escape") {
                popup?.remove();
                return true;
              }
              if (props.event.key === "ArrowDown") {
                selectedIndex = (selectedIndex + 1) % Math.max(1, itemLength);
                renderItems(component!, props, selectedIndex);
                return true;
              }
              if (props.event.key === "ArrowUp") {
                selectedIndex = (selectedIndex - 1 + itemLength) % Math.max(1, itemLength);
                renderItems(component!, props, selectedIndex);
                return true;
              }
              if (props.event.key === "Enter") {
                const chosen = props.items[selectedIndex];
                if (chosen) {
                  chosen.action(props.editor);
                  props.editor.chain().focus().deleteRange(props.range).run();
                }
                return true;
              }
              return false;
            },
            onExit: () => {
              popup?.remove();
            },
          };
        },
      },
    };
  },

  addProseMirrorPlugins() {
    return [
      Suggestion({
        editor: this.editor,
        ...this.options.suggestion,
      }),
    ];
  },
});

function renderItems(
  container: HTMLDivElement,
  props: {
    items: CommandItem[];
    range: { from: number; to: number };
    editor: Editor;
  },
  selectedIndex: number,
) {
  const items = props.items ?? [];
  const { editor } = props;
  container.innerHTML = "";

  const list = document.createElement("div");
  list.className = "slash-menu-list";

  items.forEach((item, index) => {
    const option = document.createElement("button");
    option.className = "slash-menu-item";
    if (index === selectedIndex) {
      option.classList.add("active");
    }
    option.dataset.index = index.toString();

    const left = document.createElement("div");
    left.className = "slash-menu-icon";
    left.textContent = item.icon;

    const right = document.createElement("div");
    right.className = "slash-menu-text";
    const title = document.createElement("div");
    title.className = "slash-menu-title";
    title.textContent = item.title;
    const desc = document.createElement("div");
    desc.className = "slash-menu-desc";
    desc.textContent = item.description;
    right.appendChild(title);
    right.appendChild(desc);

    option.appendChild(left);
    option.appendChild(right);

    option.addEventListener("click", () => {
      item.action(editor);
      const tippy = option.closest(".slash-menu-popup");
      tippy?.remove();
    });

    list.appendChild(option);
  });

  container.appendChild(list);
}

function positionPopup(popup: HTMLDivElement, rect?: DOMRect | null) {
  if (!rect) return;
  popup.style.position = "absolute";
  popup.style.left = `${rect.left + window.scrollX}px`;
  popup.style.top = `${rect.bottom + window.scrollY + 8}px`;
  popup.style.zIndex = "9999";
}

