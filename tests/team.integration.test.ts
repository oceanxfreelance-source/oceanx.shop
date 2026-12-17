/**
 * "Works like a team" features against a real (local) Supabase database:
 * memory, messaging the CEO, the daily stand-up and chat history.
 * Opt-in: MEETINGS_IT=1 with .env.local pointing at `npx supabase start`;
 * run with --no-file-parallelism next to the meetings test (both change employees).
 */
import { beforeAll, describe, expect, it } from "vitest";

const enabled = process.env.MEETINGS_IT === "1" && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

describe.skipIf(!enabled)("AI team (integration)", () => {
  let tools: typeof import("@/lib/ai/tools");
  let memory: typeof import("@/lib/ai/memory");
  let db: ReturnType<typeof import("@/lib/supabase/admin").createServiceClient>;
  let emps: Record<string, import("@/lib/ai/employees").AiEmployee>;
  let ownerId: string;

  beforeAll(async () => {
    tools = await import("@/lib/ai/tools");
    memory = await import("@/lib/ai/memory");
    db = (await import("@/lib/supabase/admin")).createServiceClient();
    const { data } = await db.from("ai_employees").select("*");
    emps = Object.fromEntries((data ?? []).map((e) => [e.slug, e]));
    const { data: owner } = await db.from("profiles").select("id").eq("role", "owner").limit(1).single();
    ownerId = owner!.id;
    // Start from a clean slate for the things these tests count.
    await db.from("ai_activity_logs").delete().eq("action", "ceo.messaged");
    await db.from("ai_conversations").delete().eq("started_by_employee", true);
    await db.from("ai_memories").delete().not("id", "is", null);
  });

  it("every employee has the remember and message_ceo tools", () => {
    for (const e of Object.values(emps)) expect(e.allowed_tools).toEqual(expect.arrayContaining(["remember", "message_ceo"]));
  });

  it("remember saves notes that appear in the memory prompt; credentials are refused", async () => {
    const ctx = { employee: emps.leo, taskId: null, conversationId: null, userId: ownerId };
    const ok = await tools.executeTool("remember", { note: "The CEO prefers Instagram over Facebook for launches." }, ctx);
    expect(ok.ok).toBe(true);
    const company = await tools.executeTool("remember", { note: "Ramadan campaigns start two weeks early.", scope: "company" }, ctx);
    expect(company.ok).toBe(true);
    const bad = await tools.executeTool("remember", { note: "Bank account number is 7701-123" }, ctx);
    expect(bad.ok).toBe(false);

    const leo = await memory.memoryPrompt(emps.leo);
    expect(leo).toContain("Instagram over Facebook");
    expect(leo).toContain("Ramadan campaigns");
    const oliver = await memory.memoryPrompt(emps.oliver);
    expect(oliver).toContain("Ramadan campaigns"); // company note
    expect(oliver).not.toContain("Instagram over Facebook"); // Leo's own note
    await memory.saveMemory({ employeeId: null, content: "Always include Dhivehi.", source: "ceo", byUser: ownerId });
    expect(await memory.memoryPrompt(emps.mia)).toMatch(/from the CEO\] Always include Dhivehi/);
  });

  it("message_ceo starts a conversation, notifies, threads replies and respects the daily limit", async () => {
    const ctx = { employee: emps.oliver, taskId: null, conversationId: null, userId: null };
    const r1 = await tools.executeTool("message_ceo", { message: "Two payments have waited 3 days for verification. Can you check them today?" }, ctx);
    expect(r1.ok).toBe(true);
    const { data: conv } = await db.from("ai_conversations").select("*").eq("employee_id", emps.oliver.id).eq("started_by_employee", true).order("created_at", { ascending: false }).limit(1).single();
    expect(conv!.user_id).toBe(ownerId);
    expect(conv!.ceo_read_at).toBeNull();
    const { count: notes } = await db.from("notifications").select("id", { count: "exact", head: true }).eq("type", "ai_message").eq("user_id", ownerId);
    expect(notes).toBeGreaterThan(0);

    // History for a reply keeps Oliver's opening message.
    await db.from("ai_messages").insert({ conversation_id: conv!.id, role: "user", content: "Yes, done." });
    const { conversationHistory } = await import("@/lib/ai/engine");
    const h = await conversationHistory(conv!.id);
    expect(h[0].role).toBe("user");
    expect(h[1].role).toBe("assistant");
    expect(JSON.stringify(h[1].content)).toContain("Two payments");
    expect(h.at(-1)!.role).toBe("user");

    // CEO answered last, so the next message continues the same thread.
    await tools.executeTool("message_ceo", { message: "Thanks. One more: the March expenses look high, want a breakdown?" }, ctx);
    const { count: threads } = await db.from("ai_conversations").select("id", { count: "exact", head: true }).eq("employee_id", emps.oliver.id).eq("started_by_employee", true);
    expect(threads).toBe(1);

    await tools.executeTool("message_ceo", { message: "Third message today about the cash position report." }, ctx);
    const r4 = await tools.executeTool("message_ceo", { message: "Fourth message should be refused by the limit." }, ctx);
    expect(r4.ok).toBe(false);
    expect(r4.content).toMatch(/Daily limit/);

    // Inside a chat with the CEO it just says it in the reply.
    const inChat = await tools.executeTool("message_ceo", { message: "Hello from inside a chat conversation." }, { employee: emps.mia, taskId: null, conversationId: conv!.id, userId: ownerId });
    expect(inChat.ok).toBe(false);
  });

  it("starts one daily stand-up with the configured, active attendees", async () => {
    const { startDailyStandup } = await import("@/lib/ai/meetings");
    await db.from("ai_meetings").delete().eq("kind", "standup");
    const { getSetting } = await import("@/lib/settings");
    const team = await getSetting("team.settings");
    const { data: active } = await db.from("ai_employees").select("slug").eq("status", "active").in("slug", team.standup_attendees);
    const r = (await startDailyStandup()) as { meetingId: string; attendees: number };
    expect(r.attendees).toBe(active!.length);
    const { data: m } = await db.from("ai_meetings").select("*").eq("id", r.meetingId).single();
    expect(m!.kind).toBe("standup");
    expect(m!.chair_id).toBe(emps.alex.id);
    expect(m!.participant_ids[0]).toBe(emps.alex.id);
    expect(m!.rounds).toBe(1);
    expect(await startDailyStandup()).toMatchObject({ skipped: "already held today" });
  });
});
