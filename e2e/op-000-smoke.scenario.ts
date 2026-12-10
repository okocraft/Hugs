import { defineScenario } from "@okocraft/paper-e2e";

/**
 * The baseline every plugin gets: it enables without errors, and a player can join.
 * Replace it with the planned operations of TESTING.md (one file per `OP-xxx`).
 */
export default defineScenario({
  id: "OP-000",
  title: "Hugs enables without errors and a player can join",
  bots: ["Alice"],
  async run(env, recorder) {
    const enabled = env.server.lines.filter((line) => line.includes("Enabling Hugs"));
    recorder.check(
      "OP-000:enable",
      "Hugs is enabled",
      enabled.length === 1,
      `log lines: ${JSON.stringify(enabled)}`,
    );
    const errors = env.server.errors();
    recorder.check(
      "OP-000:errors",
      "The server log has no errors",
      errors.length === 0,
      errors.length === 0 ? "no ERROR/FATAL lines" : errors.join("\n"),
    );
  },
});
