import { scenario } from "@okocraft/paper-e2e";
import {
  effectsOf,
  gotNothing,
  HUG_PACKETS,
  HUG_WINDOW_MS,
  isUnknownCommand,
  PURR,
} from "./support.ts";

export default scenario({
  id: "BT-004",
  title: "/hug rejections give no hug effect, and player-not-found starts no cooldown",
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

    /** The bot runs the command and waits for the server's answer. */
    const attempt = async (bot: typeof olive, command: string): Promise<void> => {
      await env.act(() => bot.chat(command), { until: () => bot.messages.length > 0 });
    };
    const everyone = () => ({
      olive: effectsOf(olive, purr),
      nora: effectsOf(nora, purr),
      bob: effectsOf(bob, purr),
    });

    await t.step("Olive runs /hug without an argument", async () => {
      await attempt(olive, "/hug");
      await t.checkAbsent({
        key: "no-argument",
        title: "/hug without an argument is the standard incomplete-command error and hugs nobody",
        control: "offline",
        window: { ms: HUG_WINDOW_MS, reason: "a hug would arrive within this window" },
        observe: everyone,
        expect: ({ olive: o, nora: n, bob: b }) => ({
          "Olive gets the unknown-or-incomplete-command error": isUnknownCommand(o),
          "Olive sees no hug": o.hearts === 0 && o.purrs === 0,
          "Nora and Bob get nothing": gotNothing(n) && gotNothing(b),
        }),
      });
    });

    await t.step("Olive runs /hug with a name that is too long", async () => {
      await attempt(olive, "/hug HugsDefinitelyOffline");
      await t.checkAbsent({
        key: "invalid-name",
        title: "A name longer than 16 characters is rejected by the parser and hugs nobody",
        control: "offline",
        window: { ms: HUG_WINDOW_MS, reason: "a hug would arrive within this window" },
        observe: everyone,
        expect: ({ olive: o, nora: n, bob: b }) => ({
          "Olive gets the invalid-name error":
            o.messages.length === 1 && o.messages[0]?.startsWith("Invalid name or UUID") === true,
          "Olive sees no hug": o.hearts === 0 && o.purrs === 0,
          "Nora and Bob get nothing": gotNothing(n) && gotNothing(b),
        }),
      });
    });

    await t.step(
      "Olive runs /hug on a player who is not online, then /hug Bob at once",
      async () => {
        await attempt(olive, "/hug NoSuchGuy");
        const rejected = effectsOf(olive, purr);
        await env.act(() => olive.chat("/hug Bob"), { until: () => olive.messages.length > 0 });
        const [hug, others] = [
          effectsOf(olive, purr),
          [effectsOf(nora, purr), effectsOf(bob, purr)],
        ];
        t.check({
          key: "offline",
          title:
            "/hug on a valid name that is not online shows only player-not-found and starts no cooldown: the next /hug Bob works (this is also the control of the checks of this scenario)",
          observed: { rejected, hug, nora: others[0], bob: others[1] },
          expect: {
            "the rejection is only player-not-found":
              rejected.messages.length === 1 &&
              rejected.messages[0]?.includes("not here") === true &&
              rejected.hearts === 0 &&
              rejected.purrs === 0,
            "Olive is told she hugged Bob": hug.messages.some((m) => m.includes("Hugged Bob!")),
            "Olive sees hearts and hears one purr": hug.hearts >= 1 && hug.purrs === 1,
            "Bob is told, sees hearts and hears one purr":
              others[1]?.messages.some((m) => m.includes("Olive hugged you!")) === true &&
              (others[1]?.hearts ?? 0) >= 1 &&
              others[1]?.purrs === 1,
            "Nora gets nothing": others[0] !== undefined && gotNothing(others[0]),
          },
        });
      },
    );

    await t.step("Nora, who may not use /hug, runs /hug Bob", async () => {
      await attempt(nora, "/hug Bob");
      await t.checkAbsent({
        key: "unauthorized",
        title: "A player without hugs.command gets the unknown-command error and nobody sees a hug",
        control: "authorized",
        window: { ms: HUG_WINDOW_MS, reason: "a hug would arrive within this window" },
        observe: everyone,
        expect: ({ olive: o, nora: n, bob: b }) => ({
          "Nora gets the unknown-or-incomplete-command error": isUnknownCommand(n),
          "Nora sees no hug": n.hearts === 0 && n.purrs === 0,
          "Olive and Bob get nothing": gotNothing(o) && gotNothing(b),
        }),
      });
    });

    await t.step("Nora is made an operator and runs /hug Bob again", async () => {
      await env.act(() => env.server.command("op Nora"), { until: () => nora.messages.length > 0 });
      await env.act(() => nora.chat("/hug Bob"), { until: () => nora.messages.length > 0 });
      const seen = effectsOf(nora, purr);
      t.check({
        key: "authorized",
        title: "With the permission Nora's /hug Bob works (the control of the unauthorized check)",
        observed: { nora: seen },
        expect: {
          "Nora is told she hugged Bob": seen.messages.some((m) => m.includes("Hugged Bob!")),
          "Nora sees hearts and hears one purr": seen.hearts >= 1 && seen.purrs === 1,
        },
      });
    });

    await t.step("The console runs hug Bob", async () => {
      const logged = env.server.lines.length;
      await env.act(() => env.server.command("hug Bob"), { until: () => bob.messages.length > 0 });
      const consoleLines = env.server.lines.slice(logged);
      const seen = effectsOf(bob, purr);
      t.check({
        key: "console",
        title: "The console can hug: it is told, and Bob gets the notification and the purr",
        observed: {
          bob: seen,
          console: consoleLines,
        },
        expect: {
          "the console is told it hugged Bob": consoleLines.some((line) =>
            line.includes("Hugged Bob!"),
          ),
          "Bob is told he was hugged": seen.messages.some((m) => m.includes("hugged you!")),
          "Bob hears one purr": seen.purrs === 1,
        },
      });
      await t.checkAbsent({
        key: "console-no-particles",
        title: "A hug from the console sends Bob no heart particles",
        control: "offline",
        window: { ms: HUG_WINDOW_MS, reason: "particles would arrive within this window" },
        observe: () => ({ bob: effectsOf(bob, purr) }),
        expect: ({ bob: b }) => ({ "no heart particles": b.hearts === 0 }),
      });
    });
  },
});
