import type { TestBot } from "@okocraft/paper-e2e";

/** The packets a hug is made of: heart particles and the purr. */
export const HUG_PACKETS = /world_particles|sound_effect/;

/** A bot that records the packets a hug is made of. */
export function hugBot(username: string) {
  return { username, recordPackets: HUG_PACKETS };
}

export const PURR = "minecraft:entity.cat.purr";

/** Long enough for a hug to arrive; a "no hug" check reads after this window. */
export const HUG_WINDOW_MS = 1_000;

/** The plugin's per-player cooldown between hugs (CB-004), plus a margin. */
export const HUG_COOLDOWN_MS = 1_200;

/** What a bot received of a hug, in the form the evidence shows. */
export function effectsOf(bot: TestBot, purr: number) {
  const seen = bot.received();
  return {
    messages: seen.messages,
    hearts: seen.particles("heart"),
    purrs: seen.sounds(purr),
  };
}

export type Effects = ReturnType<typeof effectsOf>;

/** Whether a bot received nothing at all: no message, no heart particles, no purr. */
export function gotNothing(effects: Effects): boolean {
  return effects.messages.length === 0 && effects.hearts === 0 && effects.purrs === 0;
}

/** Whether the only thing received is the vanilla "Unknown or incomplete command" error. */
export function isUnknownCommand(effects: Effects): boolean {
  return (
    effects.messages.length === 1 &&
    effects.messages[0]?.startsWith("Unknown or incomplete command") === true
  );
}
