import { CLUB_TOPICS, createDemoState, demoConstants, iso } from "./state";

type DemoState = ReturnType<typeof createDemoState>;

const DAY_MS = demoConstants.DAY_MS;
const HOUR_MS = demoConstants.HOUR_MS;

function json(data: unknown, status = 200): Response {
  if (status === 204) return new Response(null, { status });
  return new Response(JSON.stringify(data), {
    status,
    headers: { "Content-Type": "application/json" },
  });
}

function errorResponse(status: number, detail: string): Response {
  return json({ detail }, status);
}

function parseBody(body: BodyInit | null | undefined): unknown {
  if (typeof body !== "string") return {};
  try {
    return JSON.parse(body);
  } catch {
    return {};
  }
}

function textBody(body: unknown): Record<string, unknown> {
  return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
}

function buildSummary(state: DemoState) {
  const due = state.cards.filter(
    (card) => card.status === "active" && card.due_at && Date.parse(card.due_at) <= Date.now(),
  ).length;
  return {
    decks: state.decks.length,
    due,
    drafts: state.cards.filter((card) => card.status === "draft").length,
    reviewed_today: 12,
    reviewed_week: 48,
    active_days: 6,
    weak_decks: state.decks
      .filter((deck) => deck.subject_code === "CS202")
      .map((deck) => ({
        id: deck.id,
        title: deck.title,
        subject_code: deck.subject_code,
        subject_title: deck.subject_title,
        due: 1,
        cards: deck.card_count,
        lapses: 3,
        ease: 2.2,
      })),
  };
}

function buildDashboard(state: DemoState) {
  const todayClasses = (() => {
    const day = new Date().getDay();
    const found = state.timetableDays.find((entry) => entry.day === day);
    return (found ?? state.timetableDays[0]).classes;
  })();
  return {
    generated_at: iso(),
    profile: {
      name: state.user.name,
      srn: state.user.srn,
      class_name: state.user.class_name,
      branch: state.user.branch,
      program: state.user.program,
      section: state.user.section,
      photo: state.user.photo,
      email: state.user.email,
    },
    link: {
      linked: true,
      last_login_at: iso(Date.now() - 2 * DAY_MS),
      last_sync_at: iso(Date.now() - 12 * 60 * 1000),
      last_sync_ok: true,
      last_sync_error: null,
      syncing: false,
    },
    settings: {
      target_pct: state.settings.target_pct,
      alert_threshold: state.settings.alert_threshold,
      digest_enabled: state.settings.digest_enabled,
      digest_time: state.settings.digest_time,
      instant_alerts: state.settings.instant_alerts,
      notify_absent: state.settings.notify_absent,
      notify_present: state.settings.notify_present,
      sync_interval_minutes: state.settings.sync_interval_minutes,
      timezone: state.settings.timezone,
      features: state.settings.features,
      dashboard_order: state.settings.dashboard_order,
      sem_end_date: state.settings.sem_end_date,
      selected_batch_class_id: state.settings.selected_batch_class_id,
    },
    semesters: state.settings.semesters,
    overall: state.overall,
    subjects: state.subjects,
    today: {
      date: demoConstants.todayKey,
      day: new Date().getDay(),
      is_holiday: false,
      holiday: null,
      classes: todayClasses.map((entry) => ({
        ...entry,
        status: "upcoming",
      })),
    },
    trend: state.trend,
    exams: state.exams,
    alerts: state.alerts,
    calendar: state.calendar,
  };
}

function buildStreakPayload(state: DemoState) {
  const today = new Date();
  const days = Array.from({ length: 14 }, (_, index) => {
    const d = 13 - index;
    const date = new Date(today.getTime() - d * DAY_MS);
    const reviewed = d === 0 ? 6 : d === 1 ? 10 : d < 6 ? 8 + (index % 4) : 0;
    return {
      date: `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`,
      reviews: reviewed,
      goal_met: reviewed >= 10,
      logged_in: d < 8,
      repaired: false,
      frozen: false,
      has_activity: reviewed > 0,
    };
  });
  const tomorrow = new Date(today);
  tomorrow.setHours(24, 0, 0, 0);
  return {
    enabled: state.settings.gamification_enabled,
    timezone: state.settings.timezone,
    joined: iso(Date.now() - 90 * DAY_MS).slice(0, 10),
    today: demoConstants.todayKey,
    next_rollover: iso(tomorrow.getTime()),
    study: {
      current: 5,
      best: 11,
      last_date: demoConstants.todayKey,
      today_secured: true,
    },
    login: {
      current: 5,
      best: 12,
      last_date: demoConstants.todayKey,
      today_secured: true,
    },
    goal: { cards: 10, reviewed_today: 6, met: false },
    repairs: {
      available: 1,
      max: 2,
      progress: 3,
      per_streak: 5,
      repaired_dates: [],
    },
    freezes: {
      available: state.claimedRewards.wallet.streak_freezes,
      max: state.claimedRewards.wallet.max_streak_freezes,
      used: state.claimedRewards.wallet.freezes_used,
      frozen_dates: [],
    },
    days,
  };
}

function buildProgress(state: DemoState) {
  const today = new Date();
  const day = today.getDay();
  const weekStart = new Date(today.getTime() - ((day + 6) % 7) * DAY_MS);
  const weekEnd = new Date(weekStart.getTime() + 6 * DAY_MS);
  return {
    enabled: state.settings.gamification_enabled,
    timezone: state.settings.timezone,
    today: demoConstants.todayKey,
    xp: {
      total: 1240,
      level: 4,
      level_start: 1050,
      next_level: 5,
      next_level_xp: 1500,
      into_level: 190,
      level_span: 450,
      remaining: 260,
      progress: 42,
      today: 45,
      week: 260,
      rules: {
        daily_login: 5,
        first_review: 10,
        card_review: 2,
        card_review_daily_cap: 40,
        daily_goal: 20,
      },
      milestones: [
        { days: 3, xp: 25, awarded: true },
        { days: 7, xp: 50, awarded: false },
        { days: 14, xp: 100, awarded: false },
      ],
      curve: Array.from({ length: 10 }, (_, index) => ({
        level: index + 1,
        xp: [0, 150, 400, 700, 1050, 1500, 2050, 2700, 3450, 4300][index],
      })),
    },
    goals: {
      daily: { cards: 10, reviewed: 6, met: false, xp: 20 },
      weekly: {
        cards: 50,
        reviewed: 48,
        met: false,
        week_start: weekStart.toISOString().slice(0, 10),
        week_end: weekEnd.toISOString().slice(0, 10),
        days_active: 5,
        days_goal_met: 2,
      },
    },
    streak: { current: 5, best: 11 },
  };
}

function buildLeaderboard(state: DemoState, query: URLSearchParams) {
  const scope = (query.get("scope") || "section") as string;
  const window = (query.get("window") || "weekly") as string;
  const names = [
    ["Diya Menon", 135, 6, 92],
    ["Isha Rao", 120, 5, 84],
    ["Meera Kapoor", 112, 6, 78],
    ["Aarav Sharma", 104, 5, 74],
    ["Kabir Nair", 96, 4, 67],
    ["Ananya Das", 88, 5, 64],
    ["Vivaan Shah", 76, 4, 58],
    ["Rohan Iyer", 68, 3, 51],
  ] as const;
  const entries = names.map(([name, points, active_days, reviews], index) => ({
    rank: index + 1,
    display: name,
    anonymous: false,
    points: window === "all_time" ? points * 3 : points,
    active_days,
    reviews,
    earliest_achievement: iso(Date.now() - (30 - index) * DAY_MS).slice(0, 10),
    is_me: name === "Aarav Sharma",
    in_top: true,
  }));
  return {
    enabled: state.settings.gamification_enabled,
    scope,
    scope_label:
      scope === "section"
        ? "CS-A section"
        : scope === "course"
          ? "B.Tech CSE · Semester 5"
          : "Global",
    available_scopes: [
      { key: "section", label: "Section", detail: "CS-A" },
      { key: "course", label: "Course", detail: "B.Tech CSE · Semester 5" },
      { key: "global", label: "Global", detail: "Every opted-in student" },
    ],
    window,
    period: {
      start: demoConstants.periodStart,
      end: demoConstants.weekEnd,
      label: window === "all_time" ? "All time" : "This week",
    },
    entries,
    me: entries.find((entry) => entry.is_me) ?? null,
    total: entries.length,
    updated_at: iso(Date.now() - 4 * 60 * 1000),
    next_refresh_at: iso(Date.now() + 15 * 60 * 1000),
    cached: false,
    opted_in: state.settings.leaderboard_opt_in,
    display_mode: state.settings.leaderboard_display,
    alias: state.settings.leaderboard_alias,
    rules: {
      public_limit: 50,
      snapshot_ttl_seconds: 300,
      tie_breakers: ["reviews", "active_days", "earliest_achievement"],
    },
  };
}

function rewardPayload(state: DemoState) {
  const reward = {
    chest_number: 4,
    week_start: demoConstants.periodStart,
    week_end: demoConstants.weekEnd,
    xp: 120,
    goal_bonus_xp: 30,
    freeze_tokens: 1,
    token_overflow_xp: 25,
    cosmetics: [
      {
        kind: "theme" as const,
        key: "ocean",
        label: "Ocean accent",
        description: "A cool blue accent for long study sessions.",
        source: "Weekly chest",
      },
    ],
  };
  const nextReward = {
    chest_number: 5,
    xp: 140,
    freeze_tokens: 1,
    cosmetics: [
      {
        kind: "frame" as const,
        key: "starlight",
        label: "Starlight frame",
        description: "A glowing frame earned from a weekly chest.",
        source: "Weekly chest",
      },
    ],
  };
  const weekly = {
    week_start: demoConstants.periodStart,
    week_end: demoConstants.weekEnd,
    reviews: 48,
    active_days: 5,
    reviews_target: 50,
    active_days_target: 5,
    goal_met: false,
    goal_bonus_xp: 30,
    eligible: true,
    claimed: state.claimedRewards.weeklyClaimed,
    claimed_at: state.claimedRewards.claimedAt,
    chest_number: 4,
    reward,
    next_reward: nextReward,
  };
  return {
    enabled: state.settings.gamification_enabled,
    timezone: state.settings.timezone,
    wallet: state.claimedRewards.wallet,
    weekly,
    next_chest_number: 5,
    upcoming: [
      { chest_number: 5, cosmetics: nextReward.cosmetics },
      {
        chest_number: 6,
        cosmetics: [
          {
            kind: "jago" as const,
            key: "cap",
            label: "Graduation Cap",
            description: "For the week before exams.",
            source: "Weekly chest",
          },
        ],
      },
    ],
    frames: demoConstants.frames,
    themes: demoConstants.themes,
    jago: demoConstants.jagoCosmetics,
    titles: demoConstants.titleOptions,
    equipped: state.claimedRewards.equipped,
    active_title: state.claimedRewards.equipped.title,
    disclosure: "Demo rewards are illustrative; no purchases are involved.",
  };
}

function makeDuelRules() {
  return {
    question_count: 10,
    seconds_per_question: 15,
    complete_xp: 20,
    win_xp: 40,
    daily_xp_cap: 120,
  };
}

function makeDuelPause() {
  return {
    state: "none",
    requested_by: null,
    requested_by_me: false,
    seconds: 180,
    requested_at: null,
    request_expires_at: null,
    paused_at: null,
    paused_until: null,
    remaining_seconds: 0,
    total_paused_seconds: 0,
    pauses_left: 1,
    can_request: true,
    can_respond: false,
    options: [60, 120, 180],
    max_total_seconds: 180,
  };
}

function makeDuelState(
  state: DemoState,
  id: number,
  status: "pending" | "active" | "finished" = "finished",
  opponentName = "Diya Menon",
) {
  const question =
    status === "active"
      ? {
          index: 0,
          prompt: "Which data structure follows first-in, first-out ordering?",
          options: ["Stack", "Queue", "Binary heap", "Hash table"],
          deadline_at: iso(Date.now() + 15_000),
          next_at: iso(Date.now() + 15_000),
          seconds_left: 15,
          my_answer: null,
          opponent_answered: false,
          both_answered: false,
          correct_index: 1,
        }
      : null;
  return {
    enabled: state.settings.gamification_enabled,
    id,
    code: `DEMO${String(id).slice(-2)}`,
    join_url: `${window.location.origin}/duels/join/DEMO${String(id).slice(-2)}`,
    status,
    deck_title: "Data Structures · Trees and Heaps",
    total_questions: 10,
    seconds_per_question: 15,
    current_index: status === "finished" ? 10 : 0,
    score: { mine: status === "finished" ? 8 : 0, opponent: status === "finished" ? 6 : 0 },
    me: {
      id: state.user.id,
      name: state.user.name,
      photo: null,
      score: status === "finished" ? 8 : 0,
      connected: true,
    },
    opponent: {
      id: 102,
      name: opponentName,
      photo: null,
      score: status === "finished" ? 6 : 0,
      connected: status === "active",
    },
    is_host: true,
    is_guest: false,
    winner_id: status === "finished" ? state.user.id : null,
    result: status === "finished" ? "win" : null,
    end_reason: status === "finished" ? "completed" : "",
    question,
    pause: makeDuelPause(),
    last: null,
    answered_count: 0,
    xp_earned: status === "finished" ? 60 : 0,
    rematch_of_id: null,
    can_rematch: status === "finished",
    created_at: iso(Date.now() - 2 * HOUR_MS),
    started_at: iso(Date.now() - 2 * HOUR_MS),
    finished_at: status === "finished" ? iso(Date.now() - 1 * HOUR_MS) : null,
    expires_at: iso(Date.now() + DAY_MS),
    server_now: iso(),
    rules: makeDuelRules(),
  };
}

function buildProfile(state: DemoState, id: number) {
  const self = id === state.user.id;
  const member = demoConstants.members.find((item) => item.id === id);
  return {
    id,
    name: self ? state.user.name : (member?.name ?? "Demo Student"),
    display_name: self ? state.user.display_name : (member?.display_name ?? "Demo Student"),
    photo: null,
    frame: self ? state.settings.profile_frame : "none",
    bio: self ? state.settings.profile_bio : "Demo classmate profile.",
    class_name: state.user.class_name,
    branch: state.user.branch,
    program: state.user.program,
    section: state.user.section,
    joined_at: iso(Date.now() - 90 * DAY_MS),
    is_self: self,
    is_owner: false,
    frame_glow: false,
    visibility: self ? state.settings.profile_visibility : "section",
    stats: self
      ? {
          level: 4,
          total_xp: 1240,
          badges_earned: demoConstants.profileBadges.length,
          current_streak: 5,
          best_streak: 11,
          total_reviews: 62,
          imported_decks: 2,
          media_decks: 0,
          mock_attempts: 1,
        }
      : null,
    badges: self ? demoConstants.profileBadges : null,
    titles: self ? demoConstants.titles : null,
    active_title: self ? state.settings.profile_title : null,
    exclusive_titles: [],
  };
}

function buildSettings(state: DemoState) {
  return state.settings;
}

function buildMessagesResponse(state: DemoState, threadId: number, afterId: number) {
  const messages = (state.messagesByThread.get(threadId) ?? [])
    .filter((message) => Number(message.id) > afterId)
    .sort((a, b) => Number(a.id) - Number(b.id));
  const receipts = messages
    .filter((message) => message.is_mine)
    .map((message) => ({
      message_id: message.id,
      state: message.receipt === "read" ? "read" : "delivered",
      read_count: message.read_count ?? 0,
      delivered_count: message.delivered_count ?? 0,
    }));
  const deletions = (state.messagesByThread.get(threadId) ?? [])
    .filter((message) => message.deleted)
    .map((message) => ({ id: message.id, deleted_at: iso() }));
  return {
    thread: { id: threadId, kind: state.threads.find((thread) => thread.id === threadId)?.kind ?? "dm" },
    typing: [],
    messages,
    receipts,
    deletions,
  };
}

function routeDemo(
  state: DemoState,
  method: string,
  path: string,
  query: URLSearchParams,
  rawBody: unknown,
): Response {
  const body = textBody(rawBody);

  // --- Auth & global chrome ---
  if (path === "/auth/me" && method === "GET") return json(buildMe(state));
  if (path === "/auth/login" && method === "POST") return json(buildMe(state));
  if (path === "/auth/register" && method === "POST") return json(buildMe(state));
  if ((path === "/auth/logout" || path === "/auth/logout-all") && method === "POST") return json(null, 204);

  if (path === "/discovery" && method === "GET") {
    return json({ items: Object.values(state.discoveryStates) });
  }
  if (path === "/discovery/context" && method === "GET") {
    const summary = buildSummary(state);
    return json({
      flashcard_due: summary.due,
      at_risk_subjects: state.overall.at_risk_subjects,
      shared_items: state.shareItems.length,
      indexed_pdfs: 0,
      ai_configured: false,
    });
  }
  if (path.startsWith("/discovery/") && method === "POST") {
    const key = decodeURIComponent(path.slice("/discovery/".length));
    const action = String(body.action ?? "seen");
    const stamp = iso();
    state.discoveryStates[key] = {
      feature_key: key,
      seen_at: stamp,
      dismissed_at: action === "dismissed" ? stamp : null,
      completed_at: action === "completed" ? stamp : null,
    };
    return json(null, 204);
  }

  if (path === "/chat/threads" && method === "GET") return json({ threads: state.threads });
  if (path === "/chat/threads" && method === "POST") {
    const userId = Number(body.user_id);
    const existing = state.threads.find((thread) => thread.peer_id === userId);
    if (existing) return json({ id: existing.id, request_status: existing.request_status });
    const member = demoConstants.members.find((item) => item.id === userId);
    const id = Math.max(...state.threads.map((thread) => thread.id), 200) + 1;
    state.threads.push({
      id,
      kind: "dm",
      title: member?.name ?? "Demo Student",
      subtitle: member?.srn ?? "DEMO24CS999",
      photo: null,
      unread: 0,
      last_message: "",
      last_message_at: iso(),
      last_id: 0,
      online: false,
      last_seen_at: iso(Date.now() - 3 * HOUR_MS),
      peer_id: userId,
      club_id: null,
      request_status: "pending",
      requested_by_me: true,
      can_accept: false,
      can_send: true,
      blocked_by_me: false,
      blocked: false,
    });
    state.messagesByThread.set(id, []);
    return json({ id, request_status: "pending" });
  }
  if (path === "/chat/wallpaper" && method === "GET") return json(state.wallpaper);
  if (path === "/chat/wallpaper" && method === "PATCH") {
    state.wallpaper = { ...state.wallpaper, ...body };
    return json(state.wallpaper);
  }
  if (path === "/chat/course" && method === "GET") {
    return json({
      eligible: true,
      course: "B.Tech CSE · Semester 5",
      reason: null,
      people: demoConstants.members
        .filter((member) => !member.is_self)
        .map((member) => ({
          id: member.id,
          name: member.name,
          display_name: member.display_name,
          srn: member.srn,
          section: "A",
          photo: null,
          online: member.online,
          last_seen_at: member.last_seen_at,
          thread_id: state.threads.find((thread) => thread.peer_id === member.id)?.id ?? null,
          can_message: true,
          blocked: state.blocks.some((item) => item.id === member.id),
          privacy: "course",
        })),
    });
  }
  if (path === "/chat/blocks" && method === "GET") return json({ users: state.blocks });
  if (/^\/chat\/blocks\/\d+$/.test(path)) {
    const id = Number(path.split("/").pop());
    if (method === "POST") {
      const member = demoConstants.members.find((item) => item.id === id);
      if (member && !state.blocks.some((item) => item.id === id)) {
        state.blocks.push({
          id,
          name: member.name,
          srn: member.srn ?? "DEMO",
          photo: null,
          blocked_at: iso(),
        });
      }
      return json(null, 204);
    }
    if (method === "DELETE") {
      state.blocks = state.blocks.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }
  if (path === "/chat/ping" && method === "POST") return json(null, 204);
  if (path === "/chat/gifs/status" && method === "GET") return json({ configured: false });
  if (path === "/chat/gifs/search" && method === "GET") {
    return json({ results: [], provider: "demo" });
  }
  const messagePath = path.match(/^\/chat\/threads\/(\d+)\/messages$/);
  if (messagePath) {
    const threadId = Number(messagePath[1]);
    if (method === "GET") {
      return json(buildMessagesResponse(state, threadId, Number(query.get("after_id") || "0")));
    }
    if (method === "POST") {
      const messageList = state.messagesByThread.get(threadId) ?? [];
      const id = ++state.nextMessageId;
      let reply: Record<string, unknown> | null = null;
      if (body.reply_to_id) {
        const target = messageList.find((item) => item.id === Number(body.reply_to_id));
        if (target) {
          reply = {
            id: target.id,
            body: target.body,
            kind: target.kind,
            deleted: Boolean(target.deleted),
            author_id: target.author_id,
            author_name: target.author_name,
            is_mine: Boolean(target.is_mine),
          };
        }
      }
      const saved = {
        id,
        body: String(body.body ?? ""),
        kind: body.kind === "gif" ? "gif" : "text",
        deleted: false,
        author_id: state.user.id,
        author_name: state.user.name,
        author_photo: null,
        created_at: iso(),
        is_mine: true,
        reply_to: reply,
        receipt: "sent",
        read_count: 0,
        delivered_count: 0,
      };
      messageList.push(saved);
      state.messagesByThread.set(threadId, messageList);
      const thread = state.threads.find((item) => item.id === threadId);
      if (thread) {
        thread.last_message = saved.kind === "gif" ? "GIF" : saved.body.slice(0, 90);
        thread.last_message_at = saved.created_at;
        thread.last_id = id;
      }
      return json(saved, 201);
    }
  }
  const readPath = path.match(/^\/chat\/threads\/(\d+)\/(read|typing|accept|decline)$/);
  if (readPath && method === "POST") {
    const threadId = Number(readPath[1]);
    const action = readPath[2];
    const thread = state.threads.find((item) => item.id === threadId);
    if (thread) {
      if (action === "read") thread.unread = 0;
      if (action === "accept") {
        thread.request_status = "active";
        thread.can_accept = false;
        thread.can_send = true;
      }
      if (action === "decline") {
        thread.request_status = "declined";
      }
    }
    return json(null, 204);
  }
  const deleteMessagePath = path.match(/^\/chat\/threads\/(\d+)\/messages\/(\d+)$/);
  if (deleteMessagePath && method === "DELETE") {
    const threadId = Number(deleteMessagePath[1]);
    const messageId = Number(deleteMessagePath[2]);
    const message = (state.messagesByThread.get(threadId) ?? []).find(
      (item) => item.id === messageId,
    );
    if (message) {
      message.deleted = true;
      message.body = "";
      message.reply_to = null;
    }
    return json(null, 204);
  }
  const reportPath = path.match(/^\/chat\/messages\/(\d+)\/report$/);
  if (reportPath && method === "POST") return json({ already_reported: false });

  if (path === "/updates/count" && method === "GET") {
    return json({ count: state.updates.unread ?? state.updates.count });
  }
  if (path === "/updates/center" && method === "GET") return json(state.updates);
  if (path === "/updates/seen" && method === "POST") {
    state.updates.unread = 0;
    state.updates.count = 0;
    state.updates.seen_at = iso();
    return json(null, 204);
  }
  const updateDelete = path.match(/^\/updates\/items\/(.+)$/);
  if (updateDelete && method === "DELETE") {
    const id = decodeURIComponent(updateDelete[1]);
    state.updates.items = state.updates.items.filter((item) => item.id !== id);
    state.updates.unread = Math.max(0, (state.updates.unread ?? 1) - 1);
    state.updates.count = state.updates.items.length;
    return json(null, 204);
  }
  if (path === "/notifications/status" && method === "GET") {
    return json({
      web_push: false,
      fcm: false,
      devices: 0,
      web_devices: 0,
      android_devices: 0,
      last_subscribed_at: null,
      items: [],
    });
  }
  if (path === "/notifications/config" && method === "GET") {
    return json({ web_push: false, public_key: "" });
  }
  if (
    (path === "/notifications/subscribe" || path === "/notifications/test") &&
    method === "POST"
  ) {
    if (path === "/notifications/test") {
      return json({ sent: 0, reason: "Notifications are disabled in the demo." });
    }
    return json(null, 204);
  }
  if (path === "/notifications/subscribe" && method === "DELETE") return json(null, 204);

  // --- Dashboard, attendance, timetable, results ---
  if (path === "/dashboard" && method === "GET") return json(buildDashboard(state));
  if (path === "/today" && method === "GET") {
    return json({ ...state.todayBrief, updates: state.updates });
  }
  if (path === "/attendance" && method === "GET") {
    const subjectCode = query.get("subject");
    const subjects = subjectCode
      ? state.subjects.filter((subject) => subject.subject_code === subjectCode)
      : state.subjects;
    return json({
      overall: state.overall,
      subjects,
      trend: state.trend,
      semesters: state.settings.semesters,
      selected_batch_class_id: state.settings.selected_batch_class_id,
    });
  }
  const historyPath = path.match(/^\/attendance\/([^/]+)\/history$/);
  if (historyPath && method === "GET") {
    const subjectCode = decodeURIComponent(historyPath[1]);
    const subject = state.subjects.find((item) => item.subject_code === subjectCode);
    const records = Array.from({ length: 16 }, (_, index) => {
      const date = new Date(Date.now() - (15 - index) * 2 * DAY_MS);
      const present = index % 3 !== 1;
      return {
        date: date.toISOString().slice(0, 10),
        start_time: "11:00",
        end_time: "11:50",
        status: present ? "present" : "absent",
      };
    });
    return json({
      subject_code: subjectCode,
      records,
      daily: records.map((record, index) => {
        const seen = records.slice(0, index + 1);
        const attended = seen.filter((item) => item.status === "present").length;
        return {
          date: record.date,
          attended,
          total: seen.length,
          percentage: Math.round((attended / seen.length) * 1000) / 10,
        };
      }),
      subject_name: subject?.subject_name ?? subjectCode,
    });
  }
  if (path.startsWith("/attendance/marked/") && path.endsWith("/dismiss") && method === "POST") {
    return json(null, 204);
  }
  if (path === "/timetable" && method === "GET") return json({ days: state.timetableDays });
  if (path === "/results" && method === "GET") return json(state.results);
  if (path === "/assignments" && method === "GET") {
    return json({ assignments: state.assignments });
  }
  const submissionPath = path.match(/^\/assignments\/(\d+)\/submission$/);
  if (submissionPath && method === "GET") {
    const id = Number(submissionPath[1]);
    const assignment = state.assignments.find((item) => item.id === id);
    return json({
      assignment_id: id,
      status: assignment?.status === "Submitted" ? "submitted" : "not_submitted",
      raw_status: assignment?.status ?? "Pending",
      status_value: assignment?.status === "Submitted" ? 1 : 0,
      files: [],
      fetched_at: iso(),
      cached: false,
      stale: false,
      error: null,
    });
  }
  if (path === "/exams/refresh" && method === "POST") {
    return json({
      ok: true,
      matched_exams: state.exams.length,
      message: "Demo timetable refreshed with synthetic exam entries.",
    });
  }
  if (path === "/pesu/sync" && method === "POST") {
    state.settings.last_sync_at = iso();
    return json({
      ok: true,
      subjects: state.subjects.length,
      lectures: state.subjects.reduce((sum, subject) => sum + subject.total, 0),
      new_absences: 0,
    });
  }

  // --- Section, clubs ---
  if (path === "/section" && method === "GET") {
    return json({
      ...state.section,
      members: state.section.members.map((member) => ({
        ...member,
        blocked_by_me: state.blocks.some((item) => item.id === member.id),
        blocked: false,
      })),
    });
  }
  if (path === "/section/notices") {
    if (method === "GET") return json({ notices: state.notices });
    if (method === "POST") {
      const notice = {
        id: ++state.nextNoticeId,
        body: String(body.body ?? ""),
        created_at: iso(),
        author_id: state.user.id,
        author_name: state.user.name,
        is_mine: true,
        is_official: false,
        pinned: Boolean(body.pinned),
        can_delete: true,
      };
      state.notices.unshift(notice);
      return json(notice, 201);
    }
  }
  const noticeDelete = path.match(/^\/section\/notices\/(\d+)$/);
  if (noticeDelete && method === "DELETE") {
    const id = Number(noticeDelete[1]);
    state.notices = state.notices.filter((notice) => notice.id !== id);
    return json(null, 204);
  }
  if (path === "/section/polls") {
    if (method === "GET") return json({ polls: state.polls });
    if (method === "POST") {
      const options = (Array.isArray(body.options) ? body.options : [])
        .map(String)
        .filter(Boolean);
      const poll = {
        id: ++state.nextPollId,
        question: String(body.question ?? ""),
        created_at: iso(),
        closes_at: iso(Date.now() + DAY_MS),
        closed: false,
        author_id: state.user.id,
        author_name: state.user.name,
        is_mine: true,
        can_manage: true,
        total_votes: 0,
        my_vote: null,
        options: options.map((text, index) => ({
          id: index + 1,
          text,
          votes: 0,
        })),
      };
      state.polls.unshift(poll);
      return json(poll, 201);
    }
  }
  const pollPath = path.match(/^\/section\/polls\/(\d+)(?:\/(vote|close))?$/);
  if (pollPath) {
    const id = Number(pollPath[1]);
    const action = pollPath[2];
    const poll = state.polls.find((item) => item.id === id);
    if (!poll) return errorResponse(404, "Poll not found.");
    if (method === "POST" && action === "vote") {
      const option = poll.options.find((item) => item.id === Number(body.option_id));
      if (option) {
        option.votes += 1;
        poll.total_votes += 1;
        poll.my_vote = option.id;
      }
      return json(poll);
    }
    if (method === "POST" && action === "close") {
      poll.closed = true;
      return json(poll);
    }
    if (method === "DELETE" && !action) {
      state.polls = state.polls.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }
  if (path === "/section/posts") {
    if (method === "GET") {
      const kind = query.get("kind");
      return json({
        posts: kind ? state.posts.filter((post) => post.kind === kind) : state.posts,
      });
    }
    if (method === "POST") {
      const post = {
        id: ++state.nextPostId,
        kind: (body.kind === "lost_found" ? "lost_found" : "study_group") as "lost_found" | "study_group",
        title: String(body.title ?? ""),
        body: String(body.body ?? ""),
        contact: String(body.contact ?? ""),
        status: "open" as const,
        created_at: iso(),
        author_id: state.user.id,
        author_name: state.user.name,
        is_mine: true,
        can_edit: true,
      };
      state.posts.unshift(post);
      return json(post, 201);
    }
  }
  const postPath = path.match(/^\/section\/posts\/(\d+)$/);
  if (postPath) {
    const id = Number(postPath[1]);
    const post = state.posts.find((item) => item.id === id);
    if (!post) return errorResponse(404, "Post not found.");
    if (method === "PATCH") {
      Object.assign(post, body);
      return json(post);
    }
    if (method === "DELETE") {
      state.posts = state.posts.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }
  if (path === "/section/doubts") {
    if (method === "GET") return json({ doubts: state.doubts });
    if (method === "POST") {
      const doubt = {
        id: ++state.nextDoubtId,
        body: String(body.body ?? ""),
        anonymous: Boolean(body.anonymous),
        author_name: body.anonymous ? "Anonymous" : state.user.name,
        is_mine: true,
        can_delete: true,
        created_at: iso(),
        upvotes: 0,
        upvoted: false,
        answers: [],
      };
      state.doubts.unshift(doubt);
      return json(doubt, 201);
    }
  }
  const doubtPath = path.match(/^\/section\/doubts\/(\d+)(?:\/(vote|answers))?$/);
  if (doubtPath) {
    const id = Number(doubtPath[1]);
    const action = doubtPath[2];
    const doubt = state.doubts.find((item) => item.id === id);
    if (!doubt) return errorResponse(404, "Doubt not found.");
    if (method === "POST" && action === "vote") {
      doubt.upvoted = !doubt.upvoted;
      doubt.upvotes += doubt.upvoted ? 1 : -1;
      return json(doubt);
    }
    if (method === "POST" && action === "answers") {
      const answer = {
        id: ++state.nextDoubtAnswerId,
        body: String(body.body ?? ""),
        anonymous: Boolean(body.anonymous),
        author_name: body.anonymous ? "Anonymous" : state.user.name,
        verified: false,
        can_verify: false,
        can_delete: true,
        created_at: iso(),
      };
      doubt.answers.push(answer);
      return json(answer, 201);
    }
    if (method === "DELETE" && !action) {
      state.doubts = state.doubts.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }
  const verifyAnswerPath = path.match(/^\/section\/doubts\/answers\/(\d+)\/verify$/);
  if (verifyAnswerPath && method === "POST") return json({ verified: true });
  if (path === "/section/decks" && method === "GET") return json({ decks: state.sharedDecks });
  const copyDeckPath = path.match(/^\/section\/decks\/(\d+)\/copy$/);
  if (copyDeckPath && method === "POST") {
    const shared = state.sharedDecks.find((deck) => deck.id === Number(copyDeckPath[1]));
    const deck = {
      ...state.decks[0],
      id: state.nextDeckId++,
      title: shared ? `${shared.title} (copy)` : "Shared deck",
      card_count: 0,
      due_count: 0,
      draft_count: 0,
      created_at: iso(),
      updated_at: iso(),
      share_scope: "private",
    };
    state.decks.push(deck);
    return json({ deck_id: deck.id, id: deck.id, copied: 0 });
  }
  if (path === "/section/pulse" && method === "GET") {
    return json({
      week_start: demoConstants.periodStart,
      counts: {
        notices: state.notices.length,
        polls: state.polls.length,
        lost_found: state.posts.filter((post) => post.kind === "lost_found").length,
        study_groups: state.posts.filter((post) => post.kind === "study_group").length,
        doubts: state.doubts.length,
        shared_decks: state.sharedDecks.length,
      },
      deadlines: [
        {
          title: "DBMS worksheet: normalization practice",
          subject: "Database Systems",
          due: iso(Date.now() + DAY_MS),
          count: 1,
        },
      ],
      leaders: state.section.leaderboard.entries.slice(0, 5),
      active_discussions: state.doubts.length + state.posts.length,
      shared_decks: state.sharedDecks.length,
    });
  }

  if (path === "/clubs" && method === "GET") {
    return json({
      clubs: state.clubs,
      topics: CLUB_TOPICS,
      joined_count: state.clubs.filter((club) => club.joined).length,
    });
  }
  if (path === "/clubs" && method === "POST") {
    const topic = CLUB_TOPICS.find((item) => item.key === body.topic);
    const id = Math.max(...state.clubs.map((club) => club.id), 0) + 1;
    const club = {
      id,
      name: String(body.name ?? "New club"),
      topic: topic?.key ?? "tech",
      topic_label: topic?.label ?? "Technology",
      description: String(body.description ?? ""),
      owner_id: state.user.id,
      thread_id: null as number | null,
      member_count: 1,
      joined: true,
      unread: 0,
      created_at: iso(),
      last_activity_at: iso(),
    };
    state.clubs.push(club);
    return json({
      club,
      members: [
        {
          id: state.user.id,
          name: state.user.name,
          srn: state.user.srn,
          photo: null,
          role: "owner",
          online: true,
          last_seen_at: iso(),
        },
      ],
      joined: true,
      can_manage: true,
    }, 201);
  }
  const clubPath = path.match(/^\/clubs\/(\d+)(?:\/(join|leave))?$/);
  if (clubPath) {
    const id = Number(clubPath[1]);
    const action = clubPath[2];
    const club = state.clubs.find((item) => item.id === id);
    if (!club) return errorResponse(404, "Club not found.");
    const detail = () => ({
      club,
      joined: club.joined,
      can_manage: club.owner_id === state.user.id,
      members: demoConstants.members.slice(0, 6).map((member) => ({
        id: member.id,
        name: member.name,
        srn: member.srn,
        photo: null,
        role: member.id === club.owner_id ? "owner" : "member",
        online: member.online,
        last_seen_at: member.last_seen_at,
      })),
    });
    if (method === "GET" && !action) return json(detail());
    if (method === "POST" && action === "join") {
      club.joined = true;
      club.member_count += 1;
      return json(detail());
    }
    if (method === "DELETE" && action === "leave") {
      club.joined = false;
      club.member_count = Math.max(1, club.member_count - 1);
      return json(null, 204);
    }
    if (method === "DELETE" && !action) {
      state.clubs = state.clubs.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }

  // --- Study, flashcards, materials ---
  if (path === "/flashcards/summary" && method === "GET") return json(buildSummary(state));
  if (path === "/flashcards/decks" && method === "GET") return json({ decks: state.decks });
  if (path === "/flashcards/decks" && method === "POST") {
    const deck = {
      ...state.decks[0],
      id: state.nextDeckId++,
      title: String(body.title ?? "New deck"),
      subject_id: Number(body.subject_id ?? 101),
      subject_code: String(body.subject_code ?? "CS201"),
      subject_title: String(body.subject_title ?? "Data Structures and Algorithms"),
      kind: "manual",
      source: "manual",
      description: String(body.description ?? ""),
      card_count: 0,
      due_count: 0,
      draft_count: 0,
      created_at: iso(),
      updated_at: iso(),
      share_scope: "private",
    };
    state.decks.push(deck);
    return json({ deck }, 201);
  }
  const deckPath = path.match(/^\/flashcards\/decks\/(\d+)$/);
  if (deckPath) {
    const id = Number(deckPath[1]);
    const deck = state.decks.find((item) => item.id === id);
    if (!deck) return errorResponse(404, "Deck not found.");
    if (method === "GET") {
      return json({
        deck,
        cards: state.cards.filter((card) => card.deck_id === id),
      });
    }
    if (method === "DELETE") {
      state.decks = state.decks.filter((item) => item.id !== id);
      state.cards = state.cards.filter((card) => card.deck_id !== id);
      return json(null, 204);
    }
    if (method === "PATCH") {
      Object.assign(deck, body);
      return json({ deck });
    }
  }
  const acceptDeckPath = path.match(/^\/flashcards\/decks\/(\d+)\/accept$/);
  if (acceptDeckPath && method === "POST") return json({ accepted: 0 });
  const shareDeckPath = path.match(/^\/flashcards\/decks\/(\d+)\/share$/);
  if (shareDeckPath && method === "POST") {
    const id = Number(shareDeckPath[1]);
    const deck = state.decks.find((item) => item.id === id);
    if (!deck) return errorResponse(404, "Deck not found.");
    const scope = String(body.scope ?? "link");
    const token = `demo-${deck.id}`;
    deck.share_scope = scope as typeof deck.share_scope;
    (deck as Record<string, unknown>).share_token = token;
    const shareUrl = `${window.location.origin}/shared/deck/${token}`;
    (deck as Record<string, unknown>).share_url = shareUrl;
    return json({
      scope,
      token,
      share_url: shareUrl,
      copied: 0,
    });
  }
  const deckCardsPath = path.match(/^\/flashcards\/decks\/(\d+)\/cards$/);
  if (deckCardsPath && method === "POST") {
    const deckId = Number(deckCardsPath[1]);
    const deck = state.decks.find((item) => item.id === deckId);
    const card = {
      ...state.cards[0],
      id: state.nextCardId++,
      deck_id: deckId,
      front: String(body.front ?? ""),
      back: String(body.back ?? ""),
      tags: String(body.tags ?? ""),
      status: "draft" as string,
      due_at: iso(),
      repetitions: 0,
      lapses: 0,
      last_reviewed_at: null as string | null,
      last_rating: null as string | null,
      deck_title: deck?.title ?? "Deck",
    };
    state.cards.push(card);
    if (deck) {
      deck.card_count += 1;
      deck.draft_count += 1;
    }
    return json({ card, id: card.id }, 201);
  }
  const cardPath = path.match(/^\/flashcards\/cards\/(\d+)$/);
  if (cardPath) {
    const id = Number(cardPath[1]);
    const card = state.cards.find((item) => item.id === id);
    if (!card) return errorResponse(404, "Card not found.");
    if (method === "PATCH") {
      Object.assign(card, body);
      return json({ card });
    }
    if (method === "DELETE") {
      state.cards = state.cards.filter((item) => item.id !== id);
      return json(null, 204);
    }
  }
  if (path === "/flashcards/due" && method === "GET") {
    const deckId = query.get("deck_id");
    const cards = state.cards
      .filter((card) => card.status === "active")
      .filter((card) => !deckId || card.deck_id === Number(deckId))
      .slice()
      .sort((a, b) => Date.parse(a.due_at ?? "") - Date.parse(b.due_at ?? ""));
    return json({ cards, learning: [] });
  }
  const reviewPath = path.match(/^\/flashcards\/cards\/(\d+)\/review$/);
  if (reviewPath && method === "POST") {
    const id = Number(reviewPath[1]);
    const card = state.cards.find((item) => item.id === id);
    if (!card) return errorResponse(404, "Card not found.");
    const rating = String(body.rating ?? "good");
    const intervals: Record<string, number> = { again: 0.01, hard: 1, good: 3, easy: 7 };
    const intervalDays = intervals[rating] ?? 3;
    card.last_rating = rating as typeof card.last_rating;
    card.last_reviewed_at = iso();
    card.interval_days = intervalDays;
    card.repetitions += 1;
    if (rating === "again") card.lapses += 1;
    card.due_at = iso(Date.now() + Math.max(1, intervalDays) * DAY_MS);
    return json({
      card,
      next: { due_at: card.due_at, interval_days: intervalDays },
    });
  }
  if (path === "/flashcards/analytics" && method === "GET") {
    const today = Date.now();
    return json({
      totals: {
        cards: state.cards.length,
        active: state.cards.filter((card) => card.status === "active").length,
        due: buildSummary(state).due,
        new: 2,
        learning: 2,
        review: state.cards.length - 4,
        suspended: 0,
      },
      forecast: Array.from({ length: 14 }, (_, index) => ({
        date: new Date(today + index * DAY_MS).toISOString().slice(0, 10),
        due: index === 0 ? 3 : index < 5 ? 2 : 1,
      })),
      reviews_14d: Array.from({ length: 14 }, (_, index) => ({
        date: new Date(today - (13 - index) * DAY_MS).toISOString().slice(0, 10),
        count: index % 4 === 0 ? 0 : 6 + ((index * 3) % 7),
      })),
      retention_30d: { reviews: 62, again: 9, rate: 85.5 },
      leeches: [
        {
          id: 1005,
          deck_id: 102,
          deck_title: "Database Normalization",
          front: state.cards.find((card) => card.id === 1005)?.front ?? "Normalization",
          lapses: 3,
          ease: 2.2,
        },
      ],
    });
  }
  const sharedDeckPath = path.match(/^\/flashcards\/shared\/([^/]+)$/);
  if (sharedDeckPath && method === "GET") {
    const sourceCards = state.cards.slice(0, 4);
    return json({
      deck: {
        title: "Data Structures · Trees and Heaps",
        subject_code: "CS201",
        subject_title: "Data Structures and Algorithms",
        card_count: sourceCards.length,
        shared_at: iso(Date.now() - 2 * HOUR_MS),
      },
      cards: sourceCards.map((card) => ({
        front: card.front,
        back: card.back,
        front_html: card.front_html ?? "",
        back_html: card.back_html ?? "",
        tags: card.tags,
      })),
      scope: "link",
    });
  }
  const sharedCopyPath = path.match(/^\/flashcards\/shared\/([^/]+)\/copy$/);
  if (sharedCopyPath && method === "POST") {
    const deck = {
      ...state.decks[0],
      id: state.nextDeckId++,
      title: "Data Structures · Trees and Heaps (shared)",
      card_count: 4,
      due_count: 0,
      draft_count: 0,
      created_at: iso(),
      updated_at: iso(),
      share_scope: "private",
      can_share: true,
    };
    state.decks.push(deck);
    const copiedCards = state.cards.slice(0, 4).map((card) => ({
      ...card,
      id: state.nextCardId++,
      deck_id: deck.id,
      deck_title: deck.title,
    }));
    state.cards.push(...copiedCards);
    return json({ id: deck.id, cards: copiedCards.length, already_imported: false }, 201);
  }
  if ((path === "/flashcards/import" || path === "/flashcards/inspect") && method === "POST") {
    return errorResponse(400, "Deck import is not available in this standalone demo.");
  }

  if (path === "/materials" && method === "GET") {
    return json({
      subjects: state.subjects.map((subject) => ({
        subject_id: subject.subject_id,
        code: subject.subject_code,
        title: subject.subject_name,
        type: "Theory",
        status: "active",
      })),
    });
  }
  if (path === "/materials/units" && method === "GET") {
    const subjectId = Number(query.get("subject_id") ?? "101");
    return json({
      units: [1, 2, 3].map((index) => ({
        coursecontent_id: subjectId * 10 + index,
        title: `Unit ${index} · ${index === 1 ? "Foundations" : index === 2 ? "Core concepts" : "Applications"}`,
      })),
    });
  }
  if (path === "/materials/classes" && method === "GET") {
    const subjectId = Number(query.get("subject_id") ?? "101");
    const contentId = query.get("coursecontent_id") ?? `${subjectId}101`;
    return json({
      classes: [1, 2].map((index) => ({
        unit_id: String(contentId),
        subject_id: subjectId,
        coursecontent_id: Number(contentId) || subjectId * 10 + 1,
        class_no: String(index),
        type: 1,
        title: `Class ${index} · ${index === 1 ? "Overview and notation" : "Worked examples"}`,
        meta: ["Slides", "Notes"],
      })),
    });
  }
  if (path === "/materials/files" && method === "GET") return json({ files: [] });
  if (path === "/materials/mcqs" && method === "GET") {
    return json({
      questions: [
        {
          question: "Which data structure gives O(1) amortized append?",
          options: [
            { text: "Linked list", correct: false },
            { text: "Dynamic array", correct: true },
            { text: "Binary search tree", correct: false },
            { text: "Hash table", correct: false },
          ],
        },
      ],
    });
  }
  if (path === "/materials/search" && method === "GET") {
    return json({ results: [], indexed: 0 });
  }
  if (path === "/materials/bookmarks" && method === "GET") return json({ bookmarks: [] });
  if (path === "/materials/bookmarks" && method === "POST") {
    return json({ id: Date.now() }, 201);
  }
  if (path.startsWith("/materials/bookmarks/") && method === "DELETE") return json(null, 204);
  if (path === "/materials/syllabus" && method === "GET") {
    return json({
      sections: [
        { title: "Unit 1 · Foundations", body: "Core terminology, representations and basic analysis." },
        { title: "Unit 2 · Core concepts", body: "Structures, operations and worked examples." },
        { title: "Unit 3 · Applications", body: "Applied problems and exam-style questions." },
      ],
    });
  }
  if (path === "/materials/annotations/recent" && method === "GET") {
    return json({ annotations: [], total: 0 });
  }
  if (path === "/materials/annotations" && method === "GET") {
    return json({ annotations: [], total: 0 });
  }
  if (path === "/materials/annotations" && method === "POST") {
    return json(
      {
        id: Date.now(),
        doc_id: String(body.doc_id ?? "demo"),
        source: String(body.source ?? "slide"),
        title: String(body.title ?? "Demo file"),
        page: Number(body.page ?? 1),
        kind: "note",
        color: "#f5c451",
        rects: [],
        points: [],
        body: String(body.body ?? ""),
        created_at: iso(),
        updated_at: iso(),
      },
      201,
    );
  }
  if (path === "/materials/annotations/erase" && method === "POST") {
    return json({ deleted: 0, updated: 0 });
  }
  if (/^\/materials\/annotations\/\d+$/.test(path)) {
    if (method === "DELETE") return json(null, 204);
    if (method === "PATCH") return json({ ok: true });
  }
  if (
    path.startsWith("/materials/index") &&
    method === "GET"
  ) {
    return json({
      state: "idle",
      total: 0,
      done: 0,
      indexed: 0,
      skipped: 0,
      current: "",
      error: "",
      indexed_total: 0,
    });
  }
  if (path.startsWith("/materials/index") && method === "POST") {
    return json({ started: false });
  }
  if (path === "/materials/bundle/ticket" && method === "GET") {
    return json({ url: "#", expires_in: 0 });
  }
  if (path === "/study-buddy/overview" && method === "GET") {
    return json({
      pattern: {
        total_marks: 40,
        duration_minutes: 60,
        mcq: {
          count: 20,
          total: 24,
          one_mark: { count: 16, marks: 1, total: 16 },
          two_mark: { count: 4, marks: 2, total: 8 },
        },
        theory: { count: 4, marks: 4, total: 16 },
      },
      subjects: [],
    });
  }

  // --- Duels, leaderboards, rewards, achievements, profile, invite ---
  if (path === "/duels" && method === "GET") {
    return json({
      enabled: state.settings.gamification_enabled,
      record: { played: 6, wins: 4, losses: 1, draws: 1 },
      xp_today: 40,
      invites: [],
      outgoing: [],
      active: [],
      history: [
        {
          id: 501,
          status: "finished",
          deck_title: "Data Structures · Trees and Heaps",
          opponent: { id: 102, name: "Diya Menon", photo: null, score: 6 },
          my_score: 8,
          opponent_score: 6,
          result: "win",
          winner_id: state.user.id,
          end_reason: "completed",
          rematch_of_id: null,
          can_rematch: true,
          created_at: iso(Date.now() - 2 * HOUR_MS),
          started_at: iso(Date.now() - 2 * HOUR_MS),
          finished_at: iso(Date.now() - 1 * HOUR_MS),
          expires_at: iso(Date.now() + DAY_MS),
          join_url: `${window.location.origin}/duels/join/DEMO01`,
          code: "DEMO01",
        },
      ],
      rules: makeDuelRules(),
    });
  }
  if (path === "/duels" && method === "POST") {
    const id = state.nextDuelId++;
    const duel = makeDuelState(state, id, "active");
    state.duelStates.set(id, duel);
    return json(duel, 201);
  }
  if (path === "/duels/decks" && method === "GET") {
    return json({
      enabled: state.settings.gamification_enabled,
      decks: state.decks.map((deck) => ({
        id: deck.id,
        title: deck.title,
        subject_code: deck.subject_code,
        subject_title: deck.subject_title,
        active_count: deck.card_count,
        is_mine: true,
        author_name: state.user.name,
        share_scope: deck.share_scope ?? "private",
        playable: deck.card_count >= 4,
        reason: deck.card_count >= 4 ? "" : "Needs at least 4 cards.",
      })),
      rules: makeDuelRules(),
    });
  }
  if (path === "/duels/join" && method === "POST") {
    const id = state.nextDuelId++;
    const duel = makeDuelState(state, id, "active", "Kabir Nair");
    state.duelStates.set(id, duel);
    return json(duel, 201);
  }
  const duelCodePath = path.match(/^\/duels\/code\/(.+)$/);
  if (duelCodePath && method === "GET") {
    return json({
      code: decodeURIComponent(duelCodePath[1]),
      host: { id: 102, name: "Diya Menon", photo: null },
      deck_title: "Data Structures · Trees and Heaps",
      total_questions: 10,
      seconds_per_question: 15,
      is_host: false,
      is_guest: true,
      expires_at: iso(Date.now() + DAY_MS),
      rules: makeDuelRules(),
    });
  }
  const duelActionPath = path.match(
    /^\/duels\/(\d+)(?:\/(accept|decline|cancel|rematch|answer|pause|pause\/respond))?$/,
  );
  if (duelActionPath) {
    const id = Number(duelActionPath[1]);
    const action = duelActionPath[2];
    let duel = state.duelStates.get(id);
    if (!duel) {
      if (id === 501) {
        duel = makeDuelState(state, id, "finished");
      } else {
        duel = makeDuelState(state, id, "active");
      }
      state.duelStates.set(id, duel);
    }
    if (method === "GET" && !action) return json(duel);
    if (method === "POST" && action === "rematch") {
      const nextId = state.nextDuelId++;
      const next = makeDuelState(state, nextId, "pending");
      state.duelStates.set(nextId, next);
      return json(next);
    }
    if (method === "POST" && action === "accept") {
      duel.status = "active";
      duel.question = makeDuelState(state, id, "active").question;
      return json(duel);
    }
    if (method === "POST" && action === "answer") {
      duel.score = {
        mine: Number((duel.score as { mine: number }).mine) + 1,
        opponent: Number((duel.score as { opponent: number }).opponent),
      };
      if (duel.question) {
        duel.question = {
          ...(duel.question as Record<string, unknown>),
          my_answer: body.choice,
          both_answered: true,
        };
      }
      return json(duel);
    }
    if (method === "POST" && action === "pause") {
      duel.pause = { ...makeDuelPause(), state: "paused", requested_by_me: true };
      return json(duel);
    }
    if (method === "POST" && action === "pause/respond") {
      duel.pause = makeDuelPause();
      return json(duel);
    }
    if (method === "POST" && (action === "decline" || action === "cancel")) {
      return json(null, 204);
    }
  }

  if (path === "/leaderboards" && method === "GET") {
    return json(buildLeaderboard(state, query));
  }
  if (path === "/rewards" && method === "GET") return json(rewardPayload(state));
  if (path === "/rewards/weekly/claim" && method === "POST") {
    const already = state.claimedRewards.weeklyClaimed;
    if (!already) {
      state.claimedRewards.weeklyClaimed = true;
      state.claimedRewards.claimedAt = iso();
      state.claimedRewards.wallet.chests_claimed += 1;
    }
    const payload = rewardPayload(state);
    return json({
      ...payload,
      already_claimed: already,
      chest_number: 4,
      reward: payload.weekly.reward,
    });
  }
  if (path === "/rewards/equip" && method === "POST") {
    const kind = String(body.kind ?? "");
    const key = String(body.key ?? "");
    const equipped = state.claimedRewards.equipped as Record<string, string>;
    if (kind in equipped) equipped[kind] = key;
    if (kind === "theme") {
      state.settings.theme_accent = key;
      state.user.theme_accent = key;
    }
    if (kind === "frame") {
      state.settings.profile_frame = key;
      state.user.profile_frame = key;
    }
    if (kind === "jago") {
      state.settings.jago_cosmetic = key;
      state.user.jago_cosmetic = key;
    }
    if (kind === "title") {
      state.settings.profile_title = key;
      state.user.profile_title = key;
    }
    return json(rewardPayload(state));
  }
  if (path === "/achievements" && method === "GET") {
    return json({
      enabled: state.settings.gamification_enabled,
      timezone: state.settings.timezone,
      profile_frame: state.settings.profile_frame,
      active_title: state.settings.profile_title,
      privileged: false,
      is_owner: false,
      summary: {
        level: 4,
        total_xp: 1240,
        badges_earned: demoConstants.badges.filter((badge) => badge.earned).length,
        badges_total: demoConstants.badges.length,
        current_streak: 5,
        best_streak: 11,
        claimable_challenges: demoConstants.challenges.filter((challenge) => challenge.claimable).length,
        total_reviews: 62,
        imported_decks: 2,
        media_decks: 0,
        mock_attempts: 1,
        finished_decks: 0,
        tagged_decks: 1,
      },
      badges: demoConstants.badges,
      challenges: demoConstants.challenges,
      titles: demoConstants.titles,
      exclusive_titles: [],
    });
  }
  const claimChallengePath = path.match(/^\/achievements\/challenges\/(\d+)\/claim$/);
  if (claimChallengePath && method === "POST") {
    const id = Number(claimChallengePath[1]);
    const challenge = demoConstants.challenges.find((item) => item.id === id);
    if (challenge) {
      challenge.claimed = true;
      challenge.claimable = false;
      challenge.claimed_at = iso();
    }
    return json({ awarded_xp: challenge?.xp ?? 0 });
  }
  if (path === "/gamification/progress" && method === "GET") return json(buildProgress(state));
  if (path === "/gamification/streak" && method === "GET") return json(buildStreakPayload(state));
  if (path === "/gamification/streak/freeze" && method === "POST") {
    if (state.claimedRewards.wallet.streak_freezes > 0) {
      state.claimedRewards.wallet.streak_freezes -= 1;
      state.claimedRewards.wallet.freezes_used += 1;
    }
    return json(buildStreakPayload(state));
  }
  if (path === "/gamification/streak/repair" && method === "POST") {
    return json(buildStreakPayload(state));
  }
  const profilePath = path.match(/^\/profile\/(\d+)$/);
  if (profilePath && method === "GET") return json(buildProfile(state, Number(profilePath[1])));
  if (path === "/invites/me" && method === "GET") return json(buildInvite(state));
  if (path === "/invites/me/regenerate" && method === "POST") {
    state.inviteCode = `DEMO-${Math.random().toString(36).slice(2, 6).toUpperCase()}`;
    return json(buildInvite(state));
  }
  if (path === "/share/items" && method === "GET") return json({ items: state.shareItems });
  if (path === "/share/link" && method === "POST") {
    const item = {
      id: Date.now(),
      kind: "link",
      title: String(body.title ?? "Shared link"),
      url: String(body.url ?? ""),
      text: String(body.text ?? ""),
      filename: "",
      mime: "",
      size: 0,
      created_at: iso(),
    };
    state.shareItems.unshift(item);
    return json(item, 201);
  }
  if (path === "/share/file" && method === "POST") {
    const item = {
      id: Date.now(),
      kind: "file",
      title: "Shared file",
      url: "",
      text: "",
      filename: "demo-file.pdf",
      mime: "application/pdf",
      size: 1024,
      created_at: iso(),
    };
    state.shareItems.unshift(item);
    return json(item, 201);
  }
  const shareDelete = path.match(/^\/share\/items\/(\d+)$/);
  if (shareDelete && method === "DELETE") {
    const id = Number(shareDelete[1]);
    state.shareItems = state.shareItems.filter((item) => item.id !== id);
    return json(null, 204);
  }
  if (path === "/settings" && method === "GET") return json(buildSettings(state));
  if (path === "/settings" && method === "PATCH") {
    if (body.features && typeof body.features === "object") {
      state.settings.features = {
        ...state.settings.features,
        ...(body.features as Record<string, boolean>),
      };
    }
    if (body.notification_prefs && typeof body.notification_prefs === "object") {
      state.settings.notification_prefs = {
        ...state.settings.notification_prefs,
        ...(body.notification_prefs as Record<string, unknown>),
      };
    }
    for (const [key, value] of Object.entries(body)) {
      if (key === "features" || key === "notification_prefs") continue;
      if (key in state.settings) {
        (state.settings as Record<string, unknown>)[key] = value;
      }
    }
    state.user.gamification_enabled = state.settings.gamification_enabled;
    state.user.theme_accent = state.settings.theme_accent;
    state.user.profile_frame = state.settings.profile_frame;
    return json(buildSettings(state));
  }
  if (path === "/settings/test-email" && method === "POST") {
    return json({ ok: true, message: "Email briefs are disabled in the standalone demo." });
  }
  if (path === "/search" && method === "GET") {
    const q = (query.get("q") ?? "").trim().toLowerCase();
    const subjectItems = state.subjects
      .filter(
        (subject) =>
          subject.subject_code.toLowerCase().includes(q) ||
          subject.subject_name.toLowerCase().includes(q),
      )
      .map((subject) => ({
        title: subject.subject_name,
        subtitle: `${subject.subject_code} · ${subject.percentage.toFixed(1)}%`,
        href: `/attendance?subject=${subject.subject_code}`,
        kind: "subject",
      }));
    const deckItems = state.decks
      .filter((deck) => deck.title.toLowerCase().includes(q))
      .map((deck) => ({
        title: deck.title,
        subtitle: `${deck.subject_code} · ${deck.card_count} cards`,
        href: `/study/${deck.id}`,
        kind: "deck",
      }));
    const groups = [];
    if (subjectItems.length) groups.push({ key: "subjects", label: "Subjects", items: subjectItems });
    if (deckItems.length) groups.push({ key: "decks", label: "Decks", items: deckItems });
    return json({ query: q, groups });
  }
  if (path === "/ws/ticket" && method === "POST") {
    return json({ ticket: "demo", expires_in: 60, chat_url: "", duels_url: "" });
  }

  return errorResponse(404, `Demo API has no handler for ${method} ${path}.`);
}

function buildMe(state: DemoState) {
  return {
    ...state.user,
    gamification_enabled: state.settings.gamification_enabled,
    theme_accent: state.settings.theme_accent,
    profile_frame: state.settings.profile_frame,
    jago_cosmetic: state.settings.jago_cosmetic,
    profile_title: state.settings.profile_title,
  };
}

function buildInvite(state: DemoState) {
  const code = state.inviteCode;
  return {
    invite: {
      id: 1,
      code,
      label: "Personal invite",
      kind: "personal",
      created_by: state.user.id,
      created_at: iso(Date.now() - 10 * DAY_MS),
      expires_at: iso(Date.now() + 30 * DAY_MS),
      max_uses: 5,
      used_count: 2,
      last_used_at: iso(Date.now() - 2 * DAY_MS),
      revoked_at: null,
      status: "active",
    },
    share_url: `${window.location.origin}/login?invite=${code}`,
  };
}

export function installDemoApi(): void {
  if (typeof window === "undefined") return;
  if (import.meta.env.VITE_DEMO_MODE === "false") return;
  const globalWindow = window as Window & { __pesuDemoApiInstalled?: boolean };
  if (globalWindow.__pesuDemoApiInstalled) return;
  globalWindow.__pesuDemoApiInstalled = true;
  const state = createDemoState();
  const originalFetch = window.fetch.bind(window);

  window.fetch = async (
    input: RequestInfo | URL,
    init?: RequestInit,
  ): Promise<Response> => {
    const rawUrl =
      typeof input === "string"
        ? input
        : input instanceof URL
          ? input.href
          : input.url;
    let url: URL;
    try {
      url = new URL(rawUrl, window.location.origin);
    } catch {
      return originalFetch(input, init);
    }
    if (url.origin !== window.location.origin || !url.pathname.startsWith("/api/")) {
      return originalFetch(input, init);
    }
    const method = (
      init?.method ?? (input instanceof Request ? input.method : "GET")
    ).toUpperCase();
    const path = url.pathname.slice(4) || "/";
    const parsed = parseBody(init?.body);
    try {
      return routeDemo(state, method, path, url.searchParams, parsed);
    } catch (err) {
      return errorResponse(
        500,
        err instanceof Error ? err.message : "Demo API encountered an error.",
      );
    }
  };
}
