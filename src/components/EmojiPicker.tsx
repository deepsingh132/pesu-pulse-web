import { Smile, X } from "lucide-react";
import {
  useEffect,
  useId,
  useRef,
  useState,
  type RefObject,
} from "react";

import { cx } from "./ui";

const RECENT_KEY = "pesu-pulse-emoji-recent";

const CATEGORIES = [
  {
    key: "smileys",
    label: "Smileys",
    emojis: [
      "😀", "😃", "😄", "😁", "😆", "😅", "😂", "🤣",
      "😊", "🙂", "🙃", "😉", "😌", "😍", "🥰", "😘",
      "😗", "😙", "😚", "😋", "😛", "😜", "🤪", "😝",
      "🤑", "🤗", "🤭", "🫢", "🫣", "🤫", "🤔", "🫡",
      "🤐", "🤨", "😐", "😑", "😶", "🫥", "😏", "😒",
      "🙄", "😬", "😮‍💨", "🤥", "😔", "😪", "😴", "🤤",
      "😷", "🤒", "🤕", "🤢", "🤮", "🤧", "🥵", "🥶",
      "🥴", "😵", "😵‍💫", "🤯", "🤠", "🥳", "🥸", "😎",
      "🤓", "🧐", "😕", "😟", "🙁", "😮", "😯", "😲",
      "😳", "🥺", "😦", "😧", "😨", "😰", "😥", "😢",
      "😭", "😱", "😖", "😣", "😞", "😓", "😩", "😫",
      "🥱", "😤", "😡", "😠", "🤬", "😈", "👿", "💀",
      "💩", "🤡", "👹", "👺", "👻", "👽", "👾", "🤖",
      "😺", "😸", "😹", "😻", "😼", "😽", "🙀", "😿",
      "😾",
    ],
  },
  {
    key: "gestures",
    label: "Gestures",
    emojis: [
      "👋", "🤚", "🖐️", "✋", "🖖", "🫱", "🫲", "🫳",
      "🫴", "👌", "🤌", "🤏", "✌️", "🤞", "🫰", "🤟",
      "🤘", "🤙", "👈", "👉", "👆", "🖕", "👇", "☝️",
      "🫵", "👍", "👎", "✊", "👊", "🤛", "🤜", "👏",
      "🙌", "🫶", "👐", "🤲", "🤝", "🙏", "💅", "🤳",
      "💪", "🦾", "🦿", "🦵", "🦶", "👂", "🦻", "👃",
      "🧠", "🫀", "🫁", "🦷", "🦴", "👀", "👁️", "👅",
      "👄", "🫦",
    ],
  },
  {
    key: "animals",
    label: "Animals",
    emojis: [
      "🐶", "🐱", "🐭", "🐹", "🐰", "🦊", "🐻", "🐼",
      "🐨", "🐯", "🦁", "🐮", "🐷", "🐸", "🐵", "🙈",
      "🙉", "🙊", "🐒", "🐔", "🐧", "🐦", "🐤", "🐣",
      "🐥", "🦆", "🦅", "🦉", "🦇", "🐺", "🐗", "🐴",
      "🦄", "🐝", "🪲", "🐛", "🦋", "🐌", "🐞", "🐜",
      "🪰", "🪱", "🦟", "🦗", "🕷️", "🕸️", "🦂", "🐢",
      "🐍", "🦎", "🦖", "🦕", "🐙", "🦑", "🦐", "🦞",
      "🦀", "🐡", "🐠", "🐟", "🐬", "🐳", "🐋", "🦈",
      "🐊", "🐅", "🐆", "🦓", "🦍", "🦧", "🐘", "🦛",
      "🦏", "🐪", "🐫", "🦒", "🦘", "🐃", "🐂", "🐄",
      "🐎", "🐖", "🐏", "🐑", "🦙", "🐐", "🦌", "🐕",
      "🐩", "🦮", "🐈", "🐓", "🦃", "🦚", "🦜", "🦢",
      "🦩", "🕊️", "🐇", "🦝", "🦨", "🦡", "🦦", "🦥",
      "🐁", "🐀", "🐿️", "🦔", "🐾", "🐉", "🐲", "🌵",
      "🎄", "🌲", "🌳", "🌴", "🌱", "🌿", "☘️", "🍀",
      "🍃", "🍂", "🍁", "🍄", "🌾", "💐", "🌷", "🌹",
      "🥀", "🌺", "🌸", "🌼", "🌻", "🌞", "🌝", "🌚",
      "🌙", "🌎", "🌍", "🌏", "🪐", "💫", "⭐", "🌟",
      "✨", "⚡", "☄️", "💥", "🔥", "🌪️", "🌈", "☀️",
      "🌤️", "⛅", "🌥️", "☁️", "🌦️", "🌧️", "⛈️", "🌩️",
      "🌨️", "❄️", "☃️", "⛄", "🌬️", "💨", "💧", "💦",
      "☔", "☂️", "🌊", "🌫️",
    ],
  },
  {
    key: "food",
    label: "Food",
    emojis: [
      "🍏", "🍎", "🍐", "🍊", "🍋", "🍌", "🍉", "🍇",
      "🍓", "🫐", "🍈", "🍒", "🍑", "🥭", "🍍", "🥥",
      "🥝", "🍅", "🍆", "🥑", "🥦", "🥬", "🥒", "🌶️",
      "🫑", "🌽", "🥕", "🫒", "🧄", "🧅", "🥔", "🍠",
      "🥐", "🥯", "🍞", "🥖", "🥨", "🧇", "🥞", "🧈",
      "🍳", "🧀", "🥗", "🥙", "🌮", "🌯", "🫔", "🥪",
      "🥟", "🥠", "🍜", "🍝", "🍲", "🍛", "🍣", "🍱",
      "🥘", "🍚", "🍙", "🍘", "🍥", "🥮", "🍡", "🍢",
      "🍧", "🍨", "🍦", "🥧", "🧁", "🍰", "🎂", "🍮",
      "🍭", "🍬", "🍫", "🍿", "🍩", "🍪", "🌰", "🥜",
      "🍯", "🥛", "🍼", "☕", "🫖", "🍵", "🧃", "🥤",
      "🧋", "🍶", "🍺", "🍻", "🥂", "🍷", "🥃", "🍸",
      "🍹", "🧉", "🍾",
    ],
  },
  {
    key: "activity",
    label: "Activity",
    emojis: [
      "⚽", "🏀", "🏈", "⚾", "🥎", "🎾", "🏐", "🏉",
      "🥏", "🎱", "🪀", "🏓", "🏸", "🏒", "🏑", "🥍",
      "🏏", "🪃", "🥅", "⛳", "🪁", "🏹", "🎣", "🤿",
      "🥊", "🥋", "🎽", "🛹", "🛼", "🛷", "⛸️", "🥌",
      "🎿", "⛷️", "🏂", "🪂", "🏋️", "🤼", "🤸", "⛹️",
      "🤺", "🤾", "🏌️", "🏇", "🧘", "🏄", "🏊", "🤽",
      "🚣", "🧗", "🚵", "🚴", "🏆", "🥇", "🥈", "🥉",
      "🏅", "🎖️", "🏵️", "🎗️", "🎫", "🎟️", "🎪", "🤹",
      "🎭", "🩰", "🎨", "🎬", "🎤", "🎧", "🎼", "🎹",
      "🥁", "🪘", "🎷", "🎺", "🪗", "🎸", "🪕", "🎻",
      "🎲", "♟️", "🎯", "🎳", "🎮", "🎰", "🧩",
    ],
  },
  {
    key: "travel",
    label: "Travel",
    emojis: [
      "🚗", "🚕", "🚙", "🚌", "🚎", "🏎️", "🚓", "🚑",
      "🚒", "🚐", "🛻", "🚚", "🚛", "🚜", "🦯", "🦽",
      "🦼", "🛴", "🚲", "🛵", "🏍️", "🛺", "🚨", "🚔",
      "🚍", "🚘", "🚖", "🚡", "🚠", "🚟", "🚃", "🚋",
      "🚞", "🚝", "🚄", "🚅", "🚈", "🚂", "🚆", "🚇",
      "🚊", "🚉", "✈️", "🛫", "🛬", "🛩️", "💺", "🛰️",
      "🚀", "🛸", "🚁", "🛶", "⛵", "🚤", "🛥️", "🛳️",
      "⛴️", "🚢", "⚓", "⛽", "🚧", "🚦", "🚥", "🚏",
      "🗺️", "🗿", "🗽", "🗼", "🏰", "🏯", "🏟️", "🎡",
      "🎢", "🎠", "⛲", "⛱️", "🏖️", "🏝️", "🏜️", "🌋",
      "⛰️", "🏔️", "🗻", "🏕️", "⛺", "🏠", "🏡", "🏘️",
      "🏚️", "🏗️", "🏭", "🏢", "🏬", "🏣", "🏤", "🏥",
      "🏦", "🏨", "🏪", "🏫", "🏩", "💒", "🏛️", "⛪",
      "🕌", "🕍", "🛕", "🕋", "⛩️", "🛤️", "🛣️", "🗾",
      "🎑", "🏞️", "🌅", "🌄", "🌠", "🎇", "🎆", "🌇",
      "🌆", "🏙️", "🌃", "🌌", "🌉", "🌁",
    ],
  },
  {
    key: "objects",
    label: "Objects",
    emojis: [
      "⌚", "📱", "📲", "💻", "⌨️", "🖥️", "🖨️", "🖱️",
      "🖲️", "🕹️", "🗜️", "💽", "💾", "💿", "📀", "📼",
      "📷", "📸", "📹", "🎥", "📽️", "🎞️", "📞", "☎️",
      "📟", "📠", "📺", "📻", "🎙️", "🎚️", "🎛️", "🧭",
      "⏱️", "⏲️", "⏰", "🕰️", "⌛", "⏳", "📡", "🔋",
      "🔌", "💡", "🔦", "🕯️", "🪔", "🧯", "🛢️", "💸",
      "💵", "💴", "💶", "💷", "🪙", "💰", "💳", "🧾",
      "💎", "⚖️", "🪜", "🧰", "🪛", "🔧", "🔨", "⚒️",
      "🛠️", "⛏️", "🪝", "🔩", "⚙️", "🧱", "⛓️", "🧲",
      "🔫", "💣", "🧨", "🪓", "🔪", "🗡️", "⚔️", "🛡️",
      "🚬", "⚰️", "🪦", "⚱️", "🏺", "🔮", "📿", "🧿",
      "💈", "⚗️", "🔭", "🔬", "🕳️", "🩹", "🩺", "💊",
      "💉", "🩸", "🧬", "🦠", "🧫", "🧪", "🌡️", "🧹",
      "🧺", "🧻", "🚽", "🚰", "🚿", "🛁", "🛀", "🧼",
      "🪥", "🪒", "🧽", "🪣", "🧴", "🛎️", "🔑", "🗝️",
      "🚪", "🪑", "🛋️", "🛏️", "🛌", "🧸", "🪆", "🖼️",
      "🪞", "🪟", "🛍️", "🛒", "🎁", "🎈", "🎏", "🎀",
      "🪄", "🪅", "🎊", "🎉", "🎎", "🏮", "🎐", "🧧",
      "✉️", "📩", "📨", "📧", "💌", "📥", "📤", "📦",
      "🏷️", "🪧", "📪", "📫", "📬", "📭", "📮", "🗳️",
      "✏️", "✒️", "🖋️", "🖊️", "🖌️", "🖍️", "📝", "💼",
      "📁", "📂", "🗂️", "📅", "📆", "🗒️", "🗓️", "📇",
      "📈", "📉", "📊", "📋", "📌", "📍", "📎", "🖇️",
      "📏", "📐", "✂️", "🗃️", "🗄️", "🗑️", "🔒", "🔓",
      "🔏", "🔐",
    ],
  },
  {
    key: "study",
    label: "Study",
    emojis: [
      "📚", "📖", "📕", "📗", "📘", "📙", "📓", "📔",
      "📒", "📝", "✏️", "🖊️", "🖋️", "🖍️", "📐", "📏",
      "🧮", "🎓", "🏫", "🏛️", "🧪", "🔬", "🔭", "💡",
      "🔎", "🔍", "🗒️", "📌", "📎", "🖇️", "📊", "📈",
      "📉", "🗓️", "📅", "⏰", "⏳", "⌛", "☕", "🍃",
      "🧠", "💭", "💬", "🗣️", "👩‍🏫", "👨‍🏫", "👩‍🎓", "👨‍🎓",
      "✅", "❌", "❓", "❗", "💯", "🎯", "🏆", "🥇",
    ],
  },
  {
    key: "symbols",
    label: "Symbols",
    emojis: [
      "❤️", "🧡", "💛", "💚", "💙", "💜", "🖤", "🤍",
      "🤎", "💔", "❣️", "💕", "💞", "💓", "💗", "💖",
      "💘", "💝", "💟", "☮️", "✝️", "☪️", "🕉️", "☸️",
      "✡️", "🔯", "🕎", "☯️", "☦️", "🛐", "⛎", "♈",
      "♉", "♊", "♋", "♌", "♍", "♎", "♏", "♐",
      "♑", "♒", "♓", "🆔", "⚛️", "🉑", "☢️", "☣️",
      "📴", "📳", "🈶", "🈚", "🈸", "🈺", "🈷️", "✴️",
      "🆚", "💮", "🉐", "㊙️", "㊗️", "🈴", "🈵", "🈹",
      "🈲", "🅰️", "🅱️", "🆎", "🆑", "🅾️", "🆘", "❌",
      "⭕", "🛑", "⛔", "📛", "🚫", "💯", "💢", "♨️",
      "🚷", "🚸", "⚠️", "🔞", "⬆️", "↗️", "➡️", "↘️",
      "⬇️", "↙️", "⬅️", "↖️", "↕️", "↔️", "↩️", "↪️",
      "⤴️", "⤵️", "🔃", "🔄", "🔙", "🔚", "🔛", "🔜",
      "🔝", "🔰", "♻️", "✳️", "❇️", "‼️", "⁉️", "❓",
      "❔", "❕", "❗", "〰️", "©️", "®️", "™️", "🔱",
      "📶", "📳", "📴", "🔈", "🔇", "🔉", "🔊", "🔔",
      "🔕", "📢", "📣", "💬", "💭", "🗯️", "♠️", "♣️",
      "♥️", "♦️", "🃏", "🎴", "🀄", "🕐", "🕑", "🕒",
      "🕓", "🕔", "🕕", "🕖", "🕗", "🕘", "🕙", "🕚",
      "🕛",
    ],
  },
  {
    key: "flags",
    label: "Flags",
    emojis: [
      "🏳️", "🏴", "🏁", "🚩", "🏳️‍🌈", "🏳️‍⚧️", "🏴‍☠️",
      "🇮🇳", "🇺🇸", "🇬🇧", "🇨🇦", "🇦🇺", "🇩🇪", "🇫🇷",
      "🇯🇵", "🇰🇷", "🇨🇳", "🇸🇬", "🇦🇪", "🇸🇦", "🇧🇷",
      "🇲🇽", "🇿🇦", "🇳🇬", "🇰🇪", "🇵🇰", "🇧🇩", "🇱🇰",
      "🇳🇵", "🇲🇾", "🇮🇩", "🇵🇭", "🇹🇭", "🇻🇳", "🇪🇺",
      "🇺🇳",
    ],
  },
] as const;

function readRecent(): string[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || "[]");
    return Array.isArray(parsed)
      ? parsed.filter((item) => typeof item === "string").slice(0, 16)
      : [];
  } catch {
    return [];
  }
}

export function ChatEmojiPicker({
  value,
  onChange,
  textareaRef,
}: {
  value: string;
  onChange: (value: string) => void;
  textareaRef: RefObject<HTMLTextAreaElement | null>;
}) {
  const [open, setOpen] = useState(false);
  const [category, setCategory] = useState<string>("smileys");
  const [recent, setRecent] = useState<string[]>(readRecent);
  const wrapper = useRef<HTMLDivElement | null>(null);
  const panelId = useId();

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: PointerEvent) => {
      if (!wrapper.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointer);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("pointerdown", onPointer);
      window.removeEventListener("keydown", onKey);
    };
  }, [open]);

  function pick(emoji: string) {
    const textarea = textareaRef.current;
    const start = textarea?.selectionStart ?? value.length;
    const end = textarea?.selectionEnd ?? start;
    onChange(value.slice(0, start) + emoji + value.slice(end));
    const nextRecent = [emoji, ...recent.filter((item) => item !== emoji)].slice(
      0,
      16,
    );
    setRecent(nextRecent);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(nextRecent));
    } catch {
      /* private mode */
    }
    window.requestAnimationFrame(() => {
      textarea?.focus();
      textarea?.setSelectionRange(
        start + emoji.length,
        start + emoji.length,
      );
    });
  }

  const tabs = [
    ...(recent.length
      ? [{ key: "recent", label: "Recent", emojis: recent }]
      : []),
    ...CATEGORIES,
  ];
  const active = tabs.find((tab) => tab.key === category) ?? tabs[0];

  return (
    <div ref={wrapper} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((current) => !current)}
        aria-label="Choose an emoji"
        aria-expanded={open}
        aria-controls={open ? panelId : undefined}
        data-tooltip="Emoji"
        className={cx(
          "tap-target flex items-center justify-center rounded-xl border transition",
          open
            ? "border-lime/40 bg-lime/10 text-lime"
            : "border-line text-muted hover:bg-elevated hover:text-ink",
        )}
      >
        <Smile className="size-4" aria-hidden="true" />
      </button>

      {open ? (
        <div
          id={panelId}
          role="dialog"
          aria-label="Choose an emoji"
          className="absolute bottom-full left-0 z-[70] mb-2 w-[min(20rem,calc(100vw-2rem))] overflow-hidden rounded-2xl border border-line bg-surface shadow-2xl"
        >
          <div className="flex items-center gap-1 overflow-x-auto border-b border-line/60 p-2">
            {tabs.map((tab) => (
              <button
                key={tab.key}
                type="button"
                onClick={() => setCategory(tab.key)}
                aria-pressed={active?.key === tab.key}
                className={cx(
                  "shrink-0 rounded-lg px-2 py-1 text-[10px] font-medium transition",
                  active?.key === tab.key
                    ? "bg-elevated text-ink"
                    : "text-dim hover:text-ink",
                )}
              >
                {tab.label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close emoji picker"
              className="ml-auto rounded-lg p-1 text-dim hover:bg-elevated hover:text-ink"
            >
              <X className="size-3.5" />
            </button>
          </div>
          <div className="grid max-h-64 grid-cols-8 gap-0.5 overflow-y-auto p-2">
            {active?.emojis.map((emoji, index) => (
              <button
                key={`${emoji}-${index}`}
                type="button"
                onClick={() => pick(emoji)}
                aria-label={`Insert ${emoji}`}
                className="flex size-9 items-center justify-center rounded-lg text-lg transition hover:bg-elevated active:scale-90"
              >
                {emoji}
              </button>
            ))}
          </div>
          <p className="border-t border-line/60 px-3 py-1.5 text-[9px] text-dim">
            Tap an emoji to insert it at the cursor.
          </p>
        </div>
      ) : null}
    </div>
  );
}
