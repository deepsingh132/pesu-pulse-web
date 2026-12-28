import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, useLocation } from "react-router-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { MINI_CHAT_OPEN_EVENT, MiniMessenger } from "./MiniMessenger";
import { api } from "../lib/api";
import { clearPrefetchedApi } from "../lib/useApi";
import type { ChatMessage, ChatThread, SectionPayload } from "../lib/types";

const auth = vi.hoisted(() => ({
  user: {
    id: 1,
    email: "me@example.com",
    display_name: "Mandeep Singh",
    chat_muted_until: null as string | null,
    chat_mute_reason: "",
  },
}));

const toast = vi.hoisted(() => ({ push: vi.fn() }));
const realtime = vi.hoisted(() => ({
  handler: null as null | ((event: { type: string; data: Record<string, unknown> }) => void),
}));

vi.mock("../context/Auth", () => ({
  useAuth: () => ({ user: auth.user }),
}));

vi.mock("../context/Toast", () => ({
  useToast: () => toast,
}));

vi.mock("../lib/useDocumentVisible", () => ({
  useDocumentVisible: () => true,
}));

vi.mock("../lib/useRealtime", () => ({
  useRealtime: (
    _kind: "chat" | "duels",
    handler: (event: { type: string; data: Record<string, unknown> }) => void,
  ) => {
    realtime.handler = handler;
    return true;
  },
}));

function nowOffset(minutesAgo: number): string {
  return new Date(Date.now() - minutesAgo * 60_000).toISOString();
}

const directThread: ChatThread = {
  id: 11,
  kind: "dm",
  title: "Aarav Sharma",
  subtitle: "PES1UG23CS001",
  photo: null,
  unread: 0,
  last_message: "Yes — uploading it to Course Materials now.",
  last_message_at: nowOffset(2),
  last_id: 4,
  online: true,
  last_seen_at: null,
  peer_id: 2,
  club_id: null,
  request_status: "active",
  requested_by_me: false,
  can_accept: false,
  can_send: true,
  blocked_by_me: false,
  blocked: false,
};

const roomThread: ChatThread = {
  id: 22,
  kind: "section",
  title: "5A room",
  subtitle: "Everyone in your division",
  photo: null,
  unread: 2,
  last_message: "Sneha: Quiz on Friday — revise 3NF and BCNF.",
  last_message_at: nowOffset(12),
  last_id: 9,
  online: null,
  last_seen_at: null,
  peer_id: null,
  club_id: null,
  request_status: "active",
  requested_by_me: false,
  can_accept: false,
  can_send: true,
  blocked_by_me: false,
  blocked: false,
};

const clubThread: ChatThread = {
  id: 66,
  kind: "club",
  title: "Coding Club",
  subtitle: "12 members · Coding",
  photo: null,
  unread: 0,
  last_message: "Hacknight RSVP closes tonight.",
  last_message_at: nowOffset(3 * 60),
  last_id: 12,
  online: null,
  last_seen_at: null,
  peer_id: null,
  club_id: 7,
  request_status: "active",
  requested_by_me: false,
  can_accept: false,
  can_send: true,
  blocked_by_me: false,
  blocked: false,
};

function extraThread(id: number, name: string): ChatThread {
  return {
    ...directThread,
    id,
    title: name,
    peer_id: 100 + id,
    last_message: `Latest from ${name}`,
    last_message_at: nowOffset(id),
    last_id: id,
    unread: 0,
  };
}

const directMessages: ChatMessage[] = [
  {
    id: 1,
    body: "Did you finish the DBMS assignment? I'm stuck on Q4.",
    kind: "text",
    deleted: false,
    author_id: 2,
    author_name: "Aarav Sharma",
    created_at: nowOffset(8),
    is_mine: false,
    receipt: null,
  },
  {
    id: 2,
    body: "Just submitted it — Q4 took forever.",
    kind: "text",
    deleted: false,
    author_id: 1,
    author_name: "Mandeep Singh",
    created_at: nowOffset(7),
    is_mine: true,
    receipt: "delivered",
  },
  {
    id: 3,
    body: "Then can you bring the ER diagram printout?",
    kind: "text",
    deleted: false,
    author_id: 2,
    author_name: "Aarav Sharma",
    created_at: nowOffset(5),
    is_mine: false,
    reply_to: {
      id: 2,
      body: "Just submitted it — Q4 took forever.",
      kind: "text",
      deleted: false,
      author_id: 1,
      author_name: "Mandeep Singh",
      is_mine: true,
    },
    receipt: null,
  },
];

const roomMessages: ChatMessage[] = [
  {
    id: 7,
    body: "Quiz Friday — revise 3NF and BCNF.",
    kind: "text",
    deleted: false,
    author_id: 3,
    author_name: "Sneha Kulkarni",
    created_at: nowOffset(10),
    is_mine: false,
  },
  {
    id: 8,
    body: "Thanks! Is the venue still A 506?",
    kind: "text",
    deleted: false,
    author_id: 1,
    author_name: "Mandeep Singh",
    created_at: nowOffset(9),
    is_mine: true,
    receipt: "read",
  },
];

const sectionPayload: SectionPayload = {
  section: {
    branch: "CSE",
    program: "BTech",
    section: "5A",
    class_name: "CSE 5A",
    label: "BTech · CSE · 5A",
  },
  members: [
    {
      id: 1,
      name: "Mandeep Singh",
      display_name: "Mandeep Singh",
      srn: "PES1UG23CS001",
      photo: null,
      is_admin: false,
      is_self: true,
      linked: true,
      last_sync_at: null,
      last_seen_at: null,
      online: true,
      attendance: null,
    },
    {
      id: 3,
      name: "Sneha Kulkarni",
      display_name: "Sneha",
      srn: "PES1UG23CS003",
      photo: null,
      is_admin: false,
      is_self: false,
      linked: true,
      last_sync_at: null,
      last_seen_at: null,
      online: true,
      attendance: null,
    },
  ],
  leaderboard: { entries: [], sharing: 0, you_share: false },
  total: 62,
  reason: null,
};

function LocationProbe() {
  const location = useLocation();
  return <div data-testid="location">{`${location.pathname}${location.search}`}</div>;
}

function mockChatApi() {
  vi.spyOn(api, "get").mockImplementation(async (path: string) => {
    if (path.startsWith("/section")) return sectionPayload;
    if (path.includes("/chat/threads/11/messages")) {
      return { messages: directMessages, typing: [], receipts: [], deletions: [] };
    }
    if (path.includes("/chat/threads/22/messages")) {
      return { messages: roomMessages, typing: [], receipts: [], deletions: [] };
    }
    if (path.includes("/chat/threads/66/messages")) {
      return {
        messages: [
          {
            id: 30,
            body: "Hacknight RSVP closes tonight.",
            kind: "text",
            deleted: false,
            author_id: 5,
            author_name: "Kabir Shah",
            created_at: nowOffset(3 * 60),
            is_mine: false,
          },
        ],
        typing: [],
        receipts: [],
        deletions: [],
      };
    }
    if (path.includes("/chat/threads/")) {
      return { messages: [], typing: [], receipts: [], deletions: [] };
    }
    throw new Error(`Unexpected GET ${path}`);
  });
  vi.spyOn(api, "post").mockImplementation(async (path: string, body?: unknown) => {
    if (path.includes("/messages")) {
      const payload = body as {
        body: string;
        kind: "text" | "gif";
        reply_to_id: number | null;
      };
      return {
        id: 99,
        body: payload.body,
        kind: payload.kind,
        deleted: false,
        author_id: 1,
        author_name: "Mandeep Singh",
        created_at: new Date().toISOString(),
        is_mine: true,
        receipt: "sent",
        read_count: 0,
        delivered_count: 0,
        reply_to: null,
      } satisfies ChatMessage;
    }
    return { ok: true };
  });
}

function renderMessenger(
  threads: ChatThread[] = [roomThread, directThread],
) {
  const refetchThreads = vi.fn().mockResolvedValue(undefined);
  render(
    <MemoryRouter initialEntries={["/"]}>
      <MiniMessenger
        threads={threads}
        threadsReady
        refetchThreads={refetchThreads}
      />
      <LocationProbe />
    </MemoryRouter>,
  );
  return { refetchThreads };
}

async function openChatList(user: ReturnType<typeof userEvent.setup>) {
  await user.click(screen.getByRole("button", { name: /Chats/i }));
  return await screen.findByRole("region", { name: "Chats" });
}

async function pickThread(
  user: ReturnType<typeof userEvent.setup>,
  name: string,
) {
  const list = await screen.findByRole("region", { name: "Chats" });
  await user.click(
    within(list).getByRole("button", { name: new RegExp(name) }),
  );
  return await screen.findByRole("region", { name: `Chat with ${name}` });
}

beforeEach(() => {
  clearPrefetchedApi();
  toast.push.mockReset();
  realtime.handler = null;
  Object.defineProperty(document, "visibilityState", {
    configurable: true,
    get: () => "visible",
  });
  mockChatApi();
});

describe("MiniMessenger", () => {
  it("opens the chat list from the launcher, opens a chat and returns with back", async () => {
    const user = userEvent.setup();
    renderMessenger();

    const launcher = screen.getByRole("button", {
      name: /Chats.*2 unread messages/i,
    });
    await user.click(launcher);

    const list = await screen.findByRole("region", { name: "Chats" });
    expect(within(list).getByText("2 unread")).toBeInTheDocument();
    expect(
      within(list).getByLabelText("Search chats and rooms"),
    ).toHaveFocus();
    expect(within(list).getByText("ROOM")).toBeInTheDocument();
    expect(
      within(list).getByRole("button", { name: /5A room/ }),
    ).toBeInTheDocument();

    await user.click(
      within(list).getByRole("button", { name: /Aarav Sharma/ }),
    );
    const region = await screen.findByRole("region", {
      name: "Chat with Aarav Sharma",
    });
    expect(within(region).getByText("Active now")).toBeInTheDocument();
    expect(
      within(region).getByRole("button", { name: "Back to chats" }),
    ).toHaveAttribute("data-tooltip", "Back to chats");
    expect(
      within(region).getByRole("button", { name: "Open in Chat" }),
    ).toHaveAttribute("data-tooltip", "Open in Chat");
    expect(
      within(region).getByRole("button", { name: "Minimize conversation" }),
    ).toHaveAttribute("aria-expanded", "true");
    expect(
      await within(region).findByText(/Did you finish the DBMS assignment/),
    ).toBeInTheDocument();
    expect(
      within(region).getByText("Then can you bring the ER diagram printout?"),
    ).toBeInTheDocument();
    expect(
      within(region).getByRole("button", { name: "Reply to your message" }),
    ).toBeInTheDocument();

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/chat/threads/11/read"),
    );

    await user.click(
      within(region).getByRole("button", { name: "Back to chats" }),
    );
    const backAtList = await screen.findByRole("region", { name: "Chats" });
    expect(
      within(backAtList).getByLabelText("Search chats and rooms"),
    ).toHaveFocus();
  });

  it("minimizes a conversation to a dock and reopens it", async () => {
    const user = userEvent.setup();
    renderMessenger();
    await openChatList(user);
    const region = await pickThread(user, "Aarav Sharma");
    await within(region).findByText(/Did you finish the DBMS assignment/);

    await user.click(
      within(region).getByRole("button", { name: "Minimize conversation" }),
    );
    expect(
      screen.queryByRole("region", { name: "Chat with Aarav Sharma" }),
    ).not.toBeInTheDocument();
    const expand = screen.getByRole("button", { name: "Expand conversation" });
    expect(expand).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.getByText("Then can you bring the ER diagram printout?"),
    ).toBeInTheDocument();

    await user.click(expand);
    expect(
      await screen.findByRole("region", { name: "Chat with Aarav Sharma" }),
    ).toBeInTheDocument();
  });

  it("sends on Enter and keeps the draft and reply target across minimize", async () => {
    const user = userEvent.setup();
    renderMessenger();
    await openChatList(user);
    const region = await pickThread(user, "Aarav Sharma");
    await within(region).findByText(/Did you finish the DBMS assignment/);

    const input = within(region).getByLabelText("Message Aarav Sharma");
    await user.type(input, "On my way");
    await user.keyboard("{Enter}");

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith("/chat/threads/11/messages", {
        body: "On my way",
        kind: "text",
        reply_to_id: null,
      }),
    );
    expect(await within(region).findByText("On my way")).toBeInTheDocument();
    expect(input).toHaveValue("");

    fireEvent.click(
      within(region).getAllByRole("button", { name: "Reply to Aarav Sharma" })[0],
    );
    expect(within(region).getByText("Replying to Aarav Sharma")).toBeInTheDocument();
    await user.type(input, "With the notes");

    await user.click(
      within(region).getByRole("button", { name: "Minimize conversation" }),
    );
    await user.click(screen.getByRole("button", { name: "Expand conversation" }));

    const reopened = await screen.findByRole("region", {
      name: "Chat with Aarav Sharma",
    });
    expect(within(reopened).getByLabelText("Message Aarav Sharma")).toHaveValue(
      "With the notes",
    );
    expect(within(reopened).getByText("Replying to Aarav Sharma")).toBeInTheDocument();
  });

  it("stacks multiple chats, caps docks at three, and shows room metadata", async () => {
    const threads = [
      roomThread,
      directThread,
      extraThread(33, "Ananya Rao"),
      extraThread(44, "Vikram Das"),
      extraThread(55, "Priya Nair"),
    ];
    renderMessenger(threads);

    for (const id of [11, 22, 33, 44, 55]) {
      act(() => {
        window.dispatchEvent(
          new CustomEvent(MINI_CHAT_OPEN_EVENT, { detail: { threadId: id } }),
        );
      });
    }

    const region = await screen.findByRole("region", {
      name: "Chat with Priya Nair",
    });
    expect(region).toBeInTheDocument();
    const expands = screen.getAllByRole("button", {
      name: /Expand conversation with /,
    });
    expect(expands).toHaveLength(3);
    expect(
      screen.queryByRole("button", {
        name: "Expand conversation with Aarav Sharma",
      }),
    ).not.toBeInTheDocument();

    const roomExpand = screen.getByRole("button", {
      name: "Expand conversation with 5A room",
    });
    fireEvent.click(roomExpand);
    const roomRegion = await screen.findByRole("region", {
      name: "Chat with 5A room",
    });
    expect(await within(roomRegion).findByText(/62 members · 2 online/)).toBeInTheDocument();
    expect(within(roomRegion).getByText("ROOM")).toBeInTheDocument();
    expect(await within(roomRegion).findByText("Sneha Kulkarni")).toBeInTheDocument();
  });

  it("minimizes on Escape, returns focus to the dock toggle, and shows typing", async () => {
    const user = userEvent.setup();
    renderMessenger();
    await openChatList(user);
    const region = await pickThread(user, "Aarav Sharma");
    const input = await within(region).findByLabelText("Message Aarav Sharma");
    input.focus();
    fireEvent.keyDown(input, { key: "Escape" });

    const expand = await screen.findByRole("button", {
      name: "Expand conversation",
    });
    await waitFor(() => expect(expand).toHaveFocus());

    act(() => {
      realtime.handler?.({
        type: "chat.typing",
        data: { thread_id: 11, name: "Aarav Sharma" },
      });
    });
    expect(await screen.findByText("typing…")).toBeInTheDocument();
  });

  it("closes back to the launcher and pops out to the full chat route", async () => {
    const user = userEvent.setup();
    renderMessenger();

    await openChatList(user);
    const region = await pickThread(user, "Aarav Sharma");
    await user.click(
      within(region).getByRole("button", { name: "Open in Chat" }),
    );
    expect(screen.getByTestId("location")).toHaveTextContent("/chat?thread=11");

    await user.click(
      within(region).getByRole("button", { name: "Close conversation" }),
    );
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Chats.*2 unread messages/i }),
    ).toBeInTheDocument();
  });

  it("searches chats and rooms, handles no matches, and opens compose", async () => {
    const user = userEvent.setup();
    renderMessenger([roomThread, directThread, clubThread]);

    const list = await openChatList(user);
    act(() => {
      realtime.handler?.({
        type: "chat.typing",
        data: { thread_id: 11, name: "Aarav Sharma" },
      });
    });
    expect(await within(list).getByText("typing…")).toBeInTheDocument();

    const search = within(list).getByLabelText("Search chats and rooms");
    await user.type(search, "coding");
    expect(
      within(list).getByRole("button", { name: /Coding Club/ }),
    ).toBeInTheDocument();
    expect(within(list).queryByText("Aarav Sharma")).not.toBeInTheDocument();
    expect(within(list).getByText("CLUB")).toBeInTheDocument();

    await user.keyboard("{Enter}");
    const clubRegion = await screen.findByRole("region", {
      name: "Chat with Coding Club",
    });
    expect(within(clubRegion).getByText("CLUB")).toBeInTheDocument();
    expect(await within(clubRegion).findByText("Hacknight RSVP closes tonight.")).toBeInTheDocument();

    await user.click(
      within(clubRegion).getByRole("button", { name: "Back to chats" }),
    );
    const reopenedList = await screen.findByRole("region", { name: "Chats" });
    const nextSearch = within(reopenedList).getByLabelText(
      "Search chats and rooms",
    );
    await waitFor(() => expect(nextSearch).toHaveFocus());

    await user.type(nextSearch, "zzz");
    expect(within(reopenedList).getByText("No chats found")).toBeInTheDocument();
    const newMessage = within(reopenedList).getAllByRole("button", {
      name: "New message",
    })[0];
    await user.click(newMessage);
    expect(screen.getByTestId("location")).toHaveTextContent("/chat?compose=1");
  });

  it("minimizes the chat list to a Chats dock bar with total unread", async () => {
    const user = userEvent.setup();
    renderMessenger();

    const list = await openChatList(user);
    act(() => {
      realtime.handler?.({
        type: "chat.typing",
        data: { thread_id: 11, name: "Aarav Sharma" },
      });
    });
    await user.click(
      within(list).getByRole("button", { name: "Minimize conversation" }),
    );

    expect(
      screen.queryByRole("region", { name: "Chats" }),
    ).not.toBeInTheDocument();
    expect(
      screen.getByText("2 unread · Aarav is typing…"),
    ).toBeInTheDocument();
    const expand = screen.getByRole("button", { name: "Expand conversation" });
    expect(expand).toHaveAttribute("aria-expanded", "false");

    await user.click(expand);
    const reopened = await screen.findByRole("region", { name: "Chats" });
    expect(
      within(reopened).getByLabelText("Search chats and rooms"),
    ).toHaveFocus();

    await user.click(
      within(reopened).getByRole("button", { name: "Minimize conversation" }),
    );
    await user.click(
      screen.getByRole("button", { name: "Close conversation" }),
    );
    expect(screen.queryByRole("region")).not.toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Chats.*2 unread messages/i }),
    ).toBeInTheDocument();
  });
});
