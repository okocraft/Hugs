import { scenario, type TestBot } from "@okocraft/paper-e2e";
import { HUG_COOLDOWN_MS, HUG_PACKETS, PURR, sawNoHug } from "./support.ts";

export default scenario({
  id: "BT-004",
  title: "/hug rejections give no hug effect and start no cooldown",
  bots: [
    { username: "Olive", recordPackets: HUG_PACKETS },
    { username: "Nora", recordPackets: HUG_PACKETS },
    { username: "Bob", recordPackets: HUG_PACKETS },
  ],
  setupCommands: ["op Olive"],
  async run(env, t) {
    const [olive, nora, bob] = [env.bot("Olive"), env.bot("Nora"), env.bot("Bob")];
    const purr = await env.learnSound("Olive", PURR);
    await env.gather("Olive", "Nora", "Bob");

    /** The bot runs the command; returns the messages it got back. */
    const attempt = async (bot: TestBot, command: string): Promise<string[]> => {
      await env.act(() => bot.chat(command), { until: () => bot.messages.length > 0 });
      return bot.received().messages;
    };

    await t.step("Olive runs /hug without an argument", async () => {
      const replies = await attempt(olive, "/hug");
      t.check({
        key: "no-argument",
        title: "/hug without an argument is the standard incomplete-command error and hugs nobody",
        observed: { olive: replies },
        expect: {
          "one error message": replies.length === 1,
          "nobody sees a hug": sawNoHug(bob, purr) && sawNoHug(olive, purr),
        },
      });
    });

    await t.step("Olive runs /hug with a name that is too long", async () => {
      const replies = await attempt(olive, "/hug HugsDefinitelyOffline");
      t.check({
        key: "invalid-name",
        title: "A name longer than 16 characters is rejected by the parser and hugs nobody",
        observed: { olive: replies },
        expect: {
          "one error message": replies.length === 1,
          "nobody sees a hug": sawNoHug(bob, purr) && sawNoHug(olive, purr),
        },
      });
    });

    await t.step("Olive runs /hug on a player who is not online", async () => {
      const replies = await attempt(olive, "/hug NoSuchGuy");
      t.check({
        key: "offline",
        title: "/hug on a valid name that is not online shows only player-not-found",
        observed: { olive: replies },
        expect: {
          "one message: player not found":
            replies.length === 1 && replies[0]?.includes("not here") === true,
          "Olive sees no hug": sawNoHug(olive, purr),
        },
      });
    });

    await t.step("Olive runs /hug Bob right after the rejected commands", async () => {
      await env.act(() => olive.chat("/hug Bob"), { until: () => olive.messages.length > 0 });
      const seen = olive.received();
      t.check({
        key: "no-cooldown",
        title:
          "The next /hug Bob works: the rejected commands started no cooldown (and this is the control of the checks above)",
        observed: { olive: seen },
        expect: {
          "Olive is told she hugged Bob": seen.messages.some((m) => m.includes("Hugged Bob!")),
          "Olive sees hearts": seen.particles("heart") >= 1,
          "Olive hears one purr": seen.sounds(purr) === 1,
        },
      });
    });

    await t.pause(HUG_COOLDOWN_MS, "let Olive's hug cooldown expire");

    await t.step("Nora, who may not use /hug, runs /hug Bob", async () => {
      const replies = await attempt(nora, "/hug Bob");
      t.check({
        key: "unauthorized",
        title: "A player without hugs.command gets the unknown-command error and Bob sees no hug",
        observed: { nora: replies },
        expect: {
          "one error message": replies.length === 1,
          "nobody sees a hug": sawNoHug(bob, purr) && sawNoHug(nora, purr),
        },
      });
    });

    await t.pause(HUG_COOLDOWN_MS, "let the cooldown of the console's previous attempts expire");

    await t.step("The console runs hug Bob", async () => {
      await env.act(() => env.server.command("hug Bob"), { until: () => bob.messages.length > 0 });
      const seen = bob.received();
      t.check({
        key: "console",
        title: "The console can hug: Bob gets the notification and the sound but no particles",
        observed: { bob: seen },
        expect: {
          "Bob is told he was hugged": seen.messages.some((m) => m.includes("hugged you!")),
          "Bob hears one purr": seen.sounds(purr) === 1,
          "Bob sees no hearts": seen.particles("heart") === 0,
        },
      });
    });
  },
});
