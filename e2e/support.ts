import type { E2eEnv, TestBot } from "@okocraft/paper-e2e";

/** What a hug looks like to one bot: the three channels Hugs uses. */
export function observe(bot: TestBot, purr: number) {
  return {
    messages: bot.messages.map((message) => message.text),
    hearts: bot.particles.filter((particle) => particle.type === "heart").length,
    purrs: bot.sounds.filter((sound) => sound.id === purr).length,
  };
}

/** Entity id of a player as another bot sees it (the target of `useEntity`). */
export function entityIdOf(viewer: TestBot, name: string): number {
  const id = viewer.raw.players[name]?.entity?.id;
  if (id === undefined) {
    throw new Error(`${viewer.username} cannot see ${name}. Are they close enough?`);
  }
  return id;
}

export const HUG_CHANNELS = /world_particles|sound_effect/;

/** Places the players next to each other. */
export async function gather(env: E2eEnv, ...names: string[]): Promise<void> {
  for (const [index, name] of names.entries()) {
    await env.teleport(name, index, -60, 0);
  }
}
