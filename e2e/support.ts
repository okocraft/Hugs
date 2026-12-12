import type { TestBot } from "@okocraft/paper-e2e";

/** The packets a hug is made of: heart particles and the purr. */
export const HUG_PACKETS = /world_particles|sound_effect/;

export const PURR = "minecraft:entity.cat.purr";

/** Long enough for a hug to arrive; a "no hug" check reads after this window. */
export const HUG_WINDOW_MS = 1_000;

/** The plugin's per-player cooldown between hugs (CB-004), plus a margin. */
export const HUG_COOLDOWN_MS = 1_200;

/** Entity id of a player as another bot sees it (the target of `useEntity`). */
export function entityIdOf(viewer: TestBot, name: string): number {
  const id = viewer.raw.players[name]?.entity?.id;
  if (id === undefined) {
    throw new Error(`${viewer.username} cannot see ${name}. Are they close enough?`);
  }
  return id;
}

/** Whether a bot received nothing of a hug: no heart particles and no purr. */
export function sawNoHug(bot: TestBot, purr: number): boolean {
  const seen = bot.received();
  return seen.particles("heart") === 0 && seen.sounds(purr) === 0;
}
