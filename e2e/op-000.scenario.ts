import { scenario } from "@okocraft/paper-e2e";

export default scenario({
  id: "OP-000",
  title: "Hugs enables and a player can join",
  bots: ["Alice"],
  async run(env, t) {
    const enabled = env.server.lines.filter((line) => line.includes("Enabling Hugs"));
    t.check({
      key: "enabled",
      title: "Hugs is enabled",
      observed: { enableLines: enabled },
      expect: { "the plugin was enabled once": enabled.length === 1 },
    });
  },
});
