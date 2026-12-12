import { scenario } from "@okocraft/paper-e2e";
import { HUG_PACKETS, HUG_WINDOW_MS, PURR, effectsOf, gotNothing } from "./support.ts";

export default scenario({
  id: "BT-002",
  title: "A hug between players reaches both, and a repeat within a second is ignored",
  bots: [
    { username: "Alice", recordPackets: HUG_PACKETS },
    { username: "Bob", recordPackets: HUG_PACKETS },
  ],
  async run(env, t) {
    const [alice, bob] = [env.bot("Alice"), env.bot("Bob")];
    const purr = await env.learnSound("Alice", PURR);
    await env.gather("Alice", "Bob");
    const bobId = alice.entityIdOf("Bob");
    const hugBob = () => alice.useEntity(bobId, { sneaking: true });

    await t.step("Alice sneaks and right-clicks Bob", async () => {
      await env.act(hugBob, { until: () => alice.messages.length > 0 && bob.messages.length > 0 });
      const [a, b] = [alice.received(), bob.received()];
      t.check({
        key: "first",
        title: "The first hug gives Alice and Bob a message, heart particles and the purr",
        observed: { alice: a, bob: b },
        expect: {
          "Alice is told she hugged Bob": a.messages.some((m) => m.includes("Hugged Bob!")),
          "Bob is told Alice hugged him": b.messages.some((m) => m.includes("Alice hugged you!")),
          "both see hearts": a.particles("heart") >= 1 && b.particles("heart") >= 1,
          "both hear one purr": a.sounds(purr) === 1 && b.sounds(purr) === 1,
        },
      });
    });

    await t.step("Alice hugs Bob again right away", async () => {
      await env.act(hugBob);
      await t.checkAbsent({
        key: "repeat",
        title: "A repeated hug within one second gives nothing",
        control: "first",
        window: { ms: HUG_WINDOW_MS, reason: "a second hug would arrive within this window" },
        observe: () => ({ alice: alice.received(), bob: bob.received() }),
        expect: ({ alice: a, bob: b }) => ({
          "no message to either": a.messages.length + b.messages.length === 0,
          "no hug effect for either":
            gotNothing(effectsOf(alice, purr)) && gotNothing(effectsOf(bob, purr)),
        }),
      });
    });

    // The repeat step's observation window (HUG_WINDOW_MS) is what lets the cooldown expire here.
    await t.step("Alice hugs Bob after the cooldown", async () => {
      await env.act(hugBob, { until: () => alice.messages.length > 0 });
      const a = alice.received();
      t.check({
        key: "again",
        title: "After the cooldown the hug works again",
        observed: { alice: a },
        expect: {
          "Alice is told she hugged Bob": a.messages.some((m) => m.includes("Hugged Bob!")),
          "Alice sees hearts": a.particles("heart") >= 1,
          "Alice hears one purr": a.sounds(purr) === 1,
        },
      });
    });
  },
});
