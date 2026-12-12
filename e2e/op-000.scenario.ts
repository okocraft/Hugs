import { scenario } from "@okocraft/paper-e2e";

/** A failure after the enable line would be logged within this time. */
const LATE_ERROR_WINDOW_MS = 1_000;

export default scenario({
  id: "OP-000",
  title: "Hugs enables and a player can join",
  bots: ["Alice"],
  async run(env, t) {
    const logged = () => env.server.lines.filter((line) => line.includes("Hugs"));
    t.check({
      key: "enabled",
      title: "Hugs is enabled",
      observed: { hugsLines: logged() },
      expect: {
        "the plugin was enabled once":
          logged().filter((l) => l.includes("Enabling Hugs")).length === 1,
      },
    });
    await t.checkAbsent({
      key: "no-failure",
      title: "Hugs logs no error and is not disabled again",
      control: "enabled",
      window: {
        ms: LATE_ERROR_WINDOW_MS,
        reason: "a failure would be logged within this window",
      },
      observe: () => ({ hugsLines: logged() }),
      expect: ({ hugsLines }) => ({
        "no Hugs line is an error": hugsLines.every((line) => !/\b(ERROR|SEVERE)\b/.test(line)),
        "Hugs is not disabled": hugsLines.every((line) => !line.includes("Disabling Hugs")),
      }),
    });
  },
});
