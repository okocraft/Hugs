import { defineScenario, sleep } from "@okocraft/paper-e2e";
import { gather, HUG_CHANNELS, observe } from "./support.ts";

/** BT-003: `/hug` on another player, and the dedicated self-hug. */
export default defineScenario({
  id: "BT-003",
  title: "/hug hugs another player, and /hug on oneself gives the self-hug message",
  covers: ["CB-002", "CB-003", "DP-002", "DP-003", "DP-004"],
  bots: [
    { username: "Alice", recordPackets: HUG_CHANNELS },
    { username: "Bob", recordPackets: HUG_CHANNELS },
  ],
  async run(env, recorder) {
    const [alice, bob] = [env.bot("Alice"), env.bot("Bob")];
    const purr = await env.learnSound("Alice", "minecraft:entity.cat.purr");
    env.server.command("op Alice");
    await gather(env, "Alice", "Bob");
    await sleep(500);
    const mark = env.server.mark();

    env.clearAll();
    alice.chat("/hug Bob");
    await alice.waitFor(() => alice.messages.length > 0 && bob.messages.length > 0, 3000);
    await sleep(500);
    const [a, b] = [observe(alice, purr), observe(bob, purr)];
    recorder.check(
      "BT-003:player",
      "/hug Bob gives Alice and Bob the player-to-player feedback",
      a.messages.some((m) => m.includes("Hugged Bob!")) &&
        b.messages.some((m) => m.includes("Alice hugged you!")) &&
        a.hearts >= 1 && b.hearts >= 1 && a.purrs === 1 && b.purrs === 1,
      `alice=${JSON.stringify(a)} bob=${JSON.stringify(b)}`,
      ["CB-003"],
    );

    await sleep(1200);
    env.clearAll();
    alice.chat("/hug Alice");
    await alice.waitFor(() => alice.messages.length > 0, 3000);
    await sleep(500);
    const self = observe(alice, purr);
    const bobAfter = observe(bob, purr);
    recorder.check(
      "BT-003:self",
      "/hug Alice gives one burst, one purr and the self-hug message, and nothing to Bob",
      self.messages.length === 1 &&
        self.messages[0]?.includes("unhealed pain") === true &&
        self.hearts === 1 &&
        self.purrs === 1 &&
        bobAfter.messages.length + bobAfter.hearts + bobAfter.purrs === 0,
      `alice=${JSON.stringify(self)} bob=${JSON.stringify(bobAfter)}`,
      ["CB-002"],
    );

    const errors = env.server.errors(mark);
    recorder.check("BT-003:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-003"]);
  },
});
