import { scenario } from "@okocraft/paper-e2e";
import { HUG_COOLDOWN_MS, HUG_PACKETS, HUG_WINDOW_MS, PURR } from "./support.ts";

export default scenario({
  id: "BT-003",
  title: "/hug hugs another player, and /hug on oneself gives the self-hug message",
  bots: [
    { username: "Alice", recordPackets: HUG_PACKETS },
    { username: "Bob", recordPackets: HUG_PACKETS },
  ],
  setupCommands: ["op Alice"],
  async run(env, t) {
    const [alice, bob] = [env.bot("Alice"), env.bot("Bob")];
    const purr = await env.learnSound("Alice", PURR);
    await env.gather("Alice", "Bob");

    await t.step("Alice runs /hug Bob", async () => {
      await env.act(() => alice.chat("/hug Bob"), {
        until: () => alice.messages.length > 0 && bob.messages.length > 0,
      });
      const [a, b] = [alice.received(), bob.received()];
      t.check({
        key: "player",
        title: "Alice and Bob get the player-to-player feedback",
        observed: { alice: a, bob: b },
        expect: {
          "Alice is told she hugged Bob": a.messages.some((m) => m.includes("Hugged Bob!")),
          "Bob is told Alice hugged him": b.messages.some((m) => m.includes("Alice hugged you!")),
          "both see hearts": a.particles("heart") >= 1 && b.particles("heart") >= 1,
          "both hear one purr": a.sounds(purr) === 1 && b.sounds(purr) === 1,
        },
      });
    });

    await t.pause(HUG_COOLDOWN_MS, "let Alice's hug cooldown expire");

    await t.step("Alice runs /hug Alice", async () => {
      await env.act(() => alice.chat("/hug Alice"), { until: () => alice.messages.length > 0 });
      const self = alice.received();
      t.check({
        key: "self",
        title: "The self-hug gives one burst, one purr and its own message",
        observed: { alice: self },
        expect: {
          "one message, the self-hug one":
            self.messages.length === 1 && self.messages[0]?.includes("unhealed pain") === true,
          "one burst of hearts": self.particles("heart") === 1,
          "one purr": self.sounds(purr) === 1,
        },
      });
      await t.checkAbsent({
        key: "self-bystander",
        title: "The self-hug gives Bob nothing",
        control: "player",
        window: { ms: HUG_WINDOW_MS, reason: "a hug reaching Bob would arrive within this window" },
        observe: () => ({ bob: bob.received() }),
        expect: ({ bob: seen }) => ({
          "no message": seen.messages.length === 0,
          "no heart particles": seen.particles("heart") === 0,
          "no purr": seen.sounds(purr) === 0,
        }),
      });
    });
  },
});
