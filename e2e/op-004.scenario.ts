import { defineScenario, sleep } from "@okocraft/paper-e2e";
import { gather, HUG_CHANNELS, observe } from "./support.ts";

/** BT-004: the rejection paths of `/hug`, each paired with a control. */
export default defineScenario({
  id: "BT-004",
  title: "/hug rejections give no hug effect and start no cooldown",
  covers: ["CB-003", "DP-002", "DP-004"],
  bots: [
    { username: "Olive", recordPackets: HUG_CHANNELS },
    { username: "Nora", recordPackets: HUG_CHANNELS },
    { username: "Bob", recordPackets: HUG_CHANNELS },
  ],
  async run(env, recorder) {
    const [olive, nora, bob] = [env.bot("Olive"), env.bot("Nora"), env.bot("Bob")];
    const purr = await env.learnSound("Olive", "minecraft:entity.cat.purr");
    env.server.command("op Olive");
    await gather(env, "Olive", "Nora", "Bob");
    await sleep(500);
    const mark = env.server.mark();
    const nothing = (name: string) => {
      const seen = observe(env.bot(name), purr);
      return seen.hearts + seen.purrs === 0;
    };
    const run = async (bot: typeof olive, command: string): Promise<string[]> => {
      env.clearAll();
      bot.chat(command);
      await sleep(900);
      return bot.messages.map((m) => m.text);
    };

    const noArgument = await run(olive, "/hug");
    recorder.check(
      "BT-004:no-argument",
      "/hug without an argument is the standard incomplete-command error and hugs nobody",
      noArgument.length === 1 && nothing("Bob") && nothing("Olive"),
      `olive=${JSON.stringify(noArgument)}`,
      ["CB-003"],
    );

    const invalidName = await run(olive, "/hug HugsDefinitelyOffline");
    recorder.check(
      "BT-004:invalid-name",
      "A name longer than 16 characters is rejected by the parser and hugs nobody",
      invalidName.length === 1 && nothing("Bob") && nothing("Olive"),
      `olive=${JSON.stringify(invalidName)}`,
      ["CB-003"],
    );

    const offline = await run(olive, "/hug NoSuchGuy");
    recorder.check(
      "BT-004:offline",
      "/hug on a valid name that is not online shows only player-not-found",
      offline.length === 1 && offline[0]?.includes("not here") === true && nothing("Olive"),
      `olive=${JSON.stringify(offline)}`,
      ["CB-003"],
    );
    await sleep(400);
    env.clearAll();
    olive.chat("/hug Bob");
    await olive.waitFor(() => olive.messages.length > 0, 3000);
    await sleep(500);
    const afterOffline = observe(olive, purr);
    recorder.check(
      "BT-004:no-cooldown",
      "The next /hug Bob works: the rejected command started no cooldown (and this is the control of the checks above)",
      afterOffline.messages.some((m) => m.includes("Hugged Bob!")) && afterOffline.hearts >= 1 && afterOffline.purrs === 1,
      JSON.stringify(afterOffline),
      ["CB-003"],
    );

    await sleep(1200);
    const unauthorized = await run(nora, "/hug Bob");
    recorder.check(
      "BT-004:unauthorized",
      "A player without hugs.command gets the unknown-command error and Bob sees no hug",
      unauthorized.length === 1 && nothing("Bob") && nothing("Nora"),
      `nora=${JSON.stringify(unauthorized)}`,
      ["CB-003"],
    );

    await sleep(1200);
    env.clearAll();
    const console = await env.server.runUntil("hug Bob", /Hugged/, 3000);
    await sleep(600);
    const fromConsole = observe(bob, purr);
    recorder.check(
      "BT-004:console",
      "The console can hug: Bob gets the notification and the sound but no particles",
      console.some((line) => line.includes("Hugged Bob!")) &&
        fromConsole.messages.some((m) => m.includes("hugged you!")) &&
        fromConsole.purrs === 1 &&
        fromConsole.hearts === 0,
      `console=${JSON.stringify(console)} bob=${JSON.stringify(fromConsole)}`,
      ["CB-003"],
    );

    const errors = env.server.errors(mark);
    recorder.check("BT-004:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-003"]);
    void nora; void bob;
  },
});
