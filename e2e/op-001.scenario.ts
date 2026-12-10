import { defineScenario, sleep } from "@okocraft/paper-e2e";

/** BT-001: sneak + right-click hugs a living entity; a plain right-click does not. */
export default defineScenario({
  id: "BT-001",
  title: "Sneak + right-click hugs a cow, a plain right-click does not",
  covers: ["CB-001", "CB-002", "DP-001", "DP-003", "DP-004"],
  bots: [{ username: "Alice", recordPackets: /world_particles|sound_effect/ }],
  async run(env, recorder) {
    const alice = env.bot("Alice");
    const purr = await env.learnSound("Alice", "minecraft:entity.cat.purr");
    await env.teleport("Alice", 0, -60, 0);
    const cow = Number((await env.helper("e2espawn cow Bessie 0 -60 2"))[0]?.fields["id"]);
    const mark = env.server.mark();

    // A plain right-click: nothing from Hugs.
    env.clearAll();
    alice.useEntity(cow, { sneaking: false });
    await sleep(1200);
    const plainHug = alice.sounds.filter((sound) => sound.id === purr).length + alice.particles.filter((p) => p.type === "heart").length;
    recorder.check(
      "BT-001:plain",
      "A right-click without sneaking gives no hug message, heart particles or purr",
      alice.messages.length === 0 && plainHug === 0,
      `messages=${JSON.stringify(alice.messages.map((m) => m.text))} hearts+purrs=${plainHug}`,
      ["CB-001"],
    );

    // Sneak + right-click: the hug.
    env.clearAll();
    alice.useEntity(cow, { sneaking: true });
    await alice.waitFor(() => alice.messages.length > 0, 3000);
    await sleep(500);
    const hearts = alice.particles.filter((p) => p.type === "heart");
    const purrs = alice.sounds.filter((sound) => sound.id === purr);
    recorder.check(
      "BT-001:hug",
      "Sneak + right-click gives one message naming the cow, 13 heart particles and one purr",
      alice.messages.length === 1 &&
        alice.messages[0]?.text.includes("Hugged Bessie!") === true &&
        hearts.length === 1 &&
        hearts[0]?.amount === 13 &&
        purrs.length === 1,
      `messages=${JSON.stringify(alice.messages.map((m) => m.text))} hearts=${JSON.stringify(hearts.map((h) => [h.amount, h.x, h.y, h.z]))} purrs=${purrs.length} learned=${purr} received=${JSON.stringify(alice.sounds)}`,
      ["CB-001", "CB-002"],
    );

    const errors = env.server.errors(mark);
    recorder.check("BT-001:errors", "No server errors during the scenario", errors.length === 0, errors.join("\n") || "none", ["CB-001"]);
  },
});
