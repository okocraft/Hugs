import { scenario } from "@okocraft/paper-e2e";
import { HUG_PACKETS, HUG_WINDOW_MS, PURR } from "./support.ts";

export default scenario({
  id: "BT-001",
  title: "Sneak + right-click hugs a cow, a plain right-click does not",
  bots: [{ username: "Alice", recordPackets: HUG_PACKETS }],
  async run(env, t) {
    const alice = env.bot("Alice");
    const purr = await env.learnSound("Alice", PURR);
    await env.teleport("Alice", 0, -60, 0);
    const cow = Number((await env.helper("e2espawn cow Bessie 0 -60 2"))[0]?.fields["id"]);

    await t.step("Alice right-clicks the cow without sneaking", async () => {
      await env.act(() => alice.useEntity(cow, { sneaking: false }));
      await t.checkAbsent({
        key: "plain",
        title: "A right-click without sneaking gives no hug message, heart particles or purr",
        control: "hug",
        window: { ms: HUG_WINDOW_MS, reason: "a hug would arrive within this window" },
        observe: () => ({ alice: alice.received() }),
        expect: ({ alice: seen }) => ({
          "no message": seen.messages.length === 0,
          "no heart particles": seen.particles("heart") === 0,
          "no purr": seen.sounds(purr) === 0,
        }),
      });
    });

    await t.step("Alice sneaks and right-clicks the cow", async () => {
      await env.act(() => alice.useEntity(cow, { sneaking: true }), {
        until: () => alice.messages.length > 0,
      });
      const seen = alice.received();
      const burst = alice.particles.filter((particle) => particle.type === "heart");
      t.check({
        key: "hug",
        title:
          "Sneak + right-click gives one message naming the cow, one burst of hearts and one purr",
        observed: { alice: seen, heartAmounts: burst.map((particle) => particle.amount) },
        expect: {
          "one message": seen.messages.length === 1,
          "the message names the cow": seen.messages[0]?.includes("Hugged Bessie!") === true,
          "one burst of 13 hearts": burst.length === 1 && burst[0]?.amount === 13,
          "one purr": seen.sounds(purr) === 1,
        },
      });
    });
  },
});
