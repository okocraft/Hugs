import { defineScenario, sleep } from "@okocraft/paper-e2e";
import { entityIdOf, gather, HUG_CHANNELS, observe } from "./support.ts";

/** BT-002: player-to-player hug feedback and the one-second cooldown. */
export default defineScenario({
  id: "BT-002",
  title: "A hug between players reaches both, and a repeat within a second is ignored",
  covers: ["CB-001", "CB-002", "CB-004", "DP-001", "DP-003", "DP-004", "DP-005"],
  bots: [
    { username: "Alice", recordPackets: HUG_CHANNELS },
    { username: "Bob", recordPackets: HUG_CHANNELS },
  ],
  async run(env, recorder) {
    const [alice, bob] = [env.bot("Alice"), env.bot("Bob")];
    const purr = await env.learnSound("Alice", "minecraft:entity.cat.purr");
    await gather(env, "Alice", "Bob");
    await sleep(500);
    const bobId = entityIdOf(alice, "Bob");
    const mark = env.server.mark();

    env.clearAll();
    alice.useEntity(bobId, { sneaking: true });
    await alice.waitFor(() => bob.messages.length > 0 && alice.messages.length > 0, 3000);
    await sleep(500);
    const [a, b] = [observe(alice, purr), observe(bob, purr)];
    recorder.check(
      "BT-002:first",
      "The first hug gives Alice and Bob a message, heart particles and the purr",
      a.messages.some((m) => m.includes("Hugged Bob!")) &&
        b.messages.some((m) => m.includes("Alice hugged you!")) &&
        a.hearts >= 1 &&
        b.hearts >= 1 &&
        a.purrs === 1 &&
        b.purrs === 1,
      `alice=${JSON.stringify(a)} bob=${JSON.stringify(b)}`,
      ["CB-002"],
    );

    env.clearAll();
    alice.useEntity(bobId, { sneaking: true });
    await sleep(1000);
    const [a2, b2] = [observe(alice, purr), observe(bob, purr)];
    recorder.check(
      "BT-002:repeat",
      "A repeated hug within one second gives nothing",
      a2.messages.length + b2.messages.length + a2.hearts + b2.hearts + a2.purrs + b2.purrs === 0,
      `alice=${JSON.stringify(a2)} bob=${JSON.stringify(b2)}`,
      ["CB-004"],
    );

    await sleep(1200);
    env.clearAll();
    alice.useEntity(bobId, { sneaking: true });
    await alice.waitFor(() => alice.messages.length > 0, 3000);
    await sleep(500);
    const a3 = observe(alice, purr);
    recorder.check(
      "BT-002:again",
      "After the cooldown the hug works again (control for the repeat check)",
      a3.messages.some((m) => m.includes("Hugged Bob!")) && a3.hearts >= 1 && a3.purrs === 1,
      JSON.stringify(a3),
      ["CB-004"],
    );

    const errors = env.server.errors(mark);
    recorder.check("BT-002:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-002"]);
  },
});
