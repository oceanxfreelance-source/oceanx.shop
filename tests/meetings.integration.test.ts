/**
 * Meeting flow against a real (local) Supabase database, with the AI calls
 * mocked: turn order, CEO interjections, controls, minutes and stale jobs.
 * Skipped unless MEETINGS_IT=1 and the Supabase env vars are set, e.g.
 *   MEETINGS_IT=1 npx vitest run tests/meetings.integration.test.ts
 * (with .env.local pointing at `npx supabase start`).
 */
import { beforeAll, describe, expect, it, vi } from "vitest";

const enabled = process.env.MEETINGS_IT === "1" && !!process.env.SUPABASE_SERVICE_ROLE_KEY;

const prompts: string[] = [];
vi.mock("@/lib/ai/engine", () => ({
  runAgent: vi.fn(async (opts: { employee: { name: string; allowed_tools: string[] }; history: { content: string }[] }) => {
    prompts.push(opts.history[0].content);
    return { text: `${opts.employee.name} speaking. Tools: ${opts.employee.allowed_tools.join(",")}`, newMessages: [], toolEvents: [{ name: "get_business_metrics", ok: true }], costUsd: 0.01, stopReason: "end_turn" };
  }),
}));
vi.mock("@/lib/ai/structured", () => ({
  assertAiAvailable: vi.fn(async () => ({})),
  structuredCall: vi.fn(async () => ({
    data: { summary: "We discussed sales.", decisions: ["Focus on guesthouses"], open_questions: ["Budget?"], action_items: [{ employee: "leo", title: "Draft guesthouse campaign", description: "Draft it.", priority: "high" }] },
    costUsd: 0.02,
    model: "test",
  })),
  AiRefusalError: class extends Error {},
  AiDisabledError: class extends Error {},
}));

describe.skipIf(!enabled)("AI meetings (integration)", () => {
  // Imported lazily so the suite can be skipped without env vars.
  let mod: typeof import("@/lib/ai/meetings");
  let db: ReturnType<typeof import("@/lib/supabase/admin").createServiceClient>;
  let ids: Record<string, string>;

  beforeAll(async () => {
    mod = await import("@/lib/ai/meetings");
    db = (await import("@/lib/supabase/admin")).createServiceClient();
    const { data } = await db.from("ai_employees").select("id, slug");
    ids = Object.fromEntries((data ?? []).map((e) => [e.slug, e.id]));
  });

  async function newMeeting(rounds = 2) {
    const { data, error } = await db.from("ai_meetings").insert({ title: "Test meeting", agenda: "Sales", chair_id: ids.alex, participant_ids: [ids.alex, ids.oliver, ids.leo], rounds }).select("*").single();
    if (error) throw error;
    return data;
  }
  const load = async (id: string) => (await db.from("ai_meetings").select("*").eq("id", id).single()).data!;
  const messages = async (id: string) => (await db.from("ai_meeting_messages").select("*").eq("meeting_id", id).order("created_at")).data!;

  it("runs every turn in order, includes the CEO, then writes minutes", async () => {
    const m = await newMeeting(2);
    for (let seq = 0; seq < 3; seq++) await mod.meetingTurn(m.id, seq);
    await db.from("ai_meeting_messages").insert({ meeting_id: m.id, speaker_type: "ceo", content: "Oliver, what is our margin?" });
    for (let seq = 3; seq < 6; seq++) await mod.meetingTurn(m.id, seq);

    const after = await load(m.id);
    expect(after.status).toBe("summarizing");
    const spoken = (await messages(m.id)).filter((x) => x.speaker_type === "employee").map((x) => x.employee_id);
    expect(spoken).toEqual([ids.alex, ids.oliver, ids.leo, ids.alex, ids.oliver, ids.leo]);
    // The CEO's message reaches later speakers; tools are read-only in meetings.
    expect(prompts.at(-2)).toContain("**CEO (owner):** Oliver, what is our margin?");
    const toolsLine = (await messages(m.id)).find((x) => x.employee_id === ids.leo)!.content;
    expect(toolsLine).not.toMatch(/delegate_task|request_approval|create_marketing_draft|update_product_copy|propose_price_change/);

    // A stale (duplicate) job does nothing.
    expect(await mod.meetingTurn(m.id, 2)).toEqual({ skipped: "summarizing" });

    await mod.meetingSummarize(m.id);
    const done = await load(m.id);
    expect(done.status).toBe("concluded");
    expect(done.summary).toContain("Open questions");
    expect((done.action_items as { employee: string }[])[0].employee).toBe("leo");
    expect(Number(done.cost_usd)).toBeCloseTo(0.08, 4);
  });

  it("end, continue, cancel, failure and resume", async () => {
    const m = await newMeeting(2);
    await mod.meetingTurn(m.id, 0);
    await mod.controlMeeting(m.id, "end");
    let s = await load(m.id);
    expect(s.status).toBe("summarizing");
    // The turn queued before "end" is now stale.
    expect(await mod.meetingTurn(m.id, 1)).toEqual({ skipped: "summarizing" });
    await mod.meetingSummarize(m.id);
    expect((await load(m.id)).status).toBe("concluded");

    await mod.controlMeeting(m.id, "continue");
    s = await load(m.id);
    expect(s.status).toBe("in_progress");
    expect(s.next_speaker).toBe(0);
    await mod.meetingTurn(m.id, s.turn_seq);

    await mod.meetingFailed(m.id, "Budget reached");
    s = await load(m.id);
    expect(s.status).toBe("failed");
    expect(s.error).toBe("Budget reached");
    await mod.controlMeeting(m.id, "resume");
    s = await load(m.id);
    expect(s.status).toBe("in_progress");

    await mod.controlMeeting(m.id, "cancel");
    expect((await load(m.id)).status).toBe("cancelled");
    await expect(mod.controlMeeting(m.id, "end")).rejects.toThrow(/Only a running meeting/);
  });

  it("skips a paused attendee instead of letting them speak", async () => {
    const m = await newMeeting(1);
    await db.from("ai_employees").update({ status: "paused" }).eq("id", ids.oliver);
    try {
      for (let seq = 0; seq < 3; seq++) await mod.meetingTurn(m.id, seq);
    } finally {
      await db.from("ai_employees").update({ status: "active" }).eq("id", ids.oliver);
    }
    const msgs = await messages(m.id);
    expect(msgs.some((x) => x.speaker_type === "system" && x.content.includes("paused"))).toBe(true);
    expect(msgs.filter((x) => x.employee_id === ids.oliver)).toHaveLength(0);
    expect((await load(m.id)).status).toBe("summarizing");
  });
});
