# Game Test Guidelines

## Scope

These tests provide the minimum in-game smoke coverage needed before releasing Hugs. A PASS means that the plugin's user-visible core behavior works on the current Paper runtime:

- Sneak + right-click hugging triggers only under the intended conditions.
- Player, non-player living entity, and self-hug targets produce the expected feedback.
- `/hug <player>` and its main rejection paths behave correctly.
- Heart particles, hug sounds, and translated messages are observable by the relevant players.
- Repeated hugs within one second are suppressed.
- No Hugs-related runtime exceptions occur during the test flow.

The Baseline Smoke Tests below are automated in [`e2e/`](e2e), one scenario file per plan item (`OP-000`, `BT-001` to `BT-004`). They run on a real Paper server with bot players: build the plugin with `./gradlew build`, then run `paper-e2e run` in `e2e/` (the version of `paper-e2e` is pinned in `e2e/e2e.config.json`; see its [README](https://github.com/okocraft/public-ops/tree/main/paper-e2e)), or start the `E2E` workflow before a release. What the bots cannot show (rendering, the sound heard on a real client) stays a manual check.

## Core Behaviors

### CB-001: Sneak-right-click hugging

Description:
A player with the `hugs.hug` permission can hug a `LivingEntity` by sneaking and right-clicking it with the main hand. A normal right-click without sneaking must not trigger a hug.

Importance:
This is the plugin's primary interaction documented in the README. If it fails, the main feature is unavailable.

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`

### CB-002: Target-specific hug feedback

Description:
A successful hug gives the initiating player heart particles, the hug sound, and a result message. When the target is another player, that player also receives particles, sound, and a notification. When the target is a non-player `LivingEntity`, only the initiator receives the target-name message. Self-hugging (`/hug <self>`) uses a dedicated message and gives one particle burst and one sound. Heart particles are sent only when the particle location is within the recipient's view distance; the sound and message are always sent. A non-player sender (console) gives the target the sound and message but no particles.

Importance:
If the action executes without visible, audible, or textual feedback, users cannot reliably tell that the hug succeeded.

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`
- `src/main/java/net/okocraft/hugs/Messages.java`
- `src/main/resources/en.properties`
- `src/main/resources/ja_JP.properties`

### CB-003: `/hug` command

Description:
A sender with the `hugs.command` permission can hug online players with `/hug <player>`. The argument is a player selector, so `@a` and similar selectors hug several players and answer with the "Hugged N of them!" message. The console is allowed to use the command. Rejections must not produce any hug effect (particles, sound, notification) or start a cooldown:
- Missing argument: the standard "Unknown or incomplete command" error (there is no Hugs usage message).
- A well-formed name or selector that matches no online player: the `player-not-found` message.
- A name that is not a valid player name (for example longer than 16 characters): rejected by the vanilla parser ("Invalid name or UUID") before Hugs runs.
- Insufficient permission: the command is hidden by `requires`, so the result is also "Unknown or incomplete command" (there is no no-permission message).
Only `hugs.command` is checked for the command; `hugs.hug` applies to the sneak-right-click path only.

Importance:
This is the second public hug path documented in the README. Because the permission defaults to `op`, broken permission handling would also be a server-administration regression.

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`
- `src/main/resources/plugin.yml`

### CB-004: Repeated-hug suppression

Description:
A repeated hug from the same player within one second is ignored. For sneak-right-click the repeat is silent; for `/hug` the sender receives the cool-down message. After at least one second, the player can hug again.

Importance:
This prevents repeated event delivery or rapid input from generating duplicate particles, sounds, and messages. If it fails, an ordinary interaction may appear to execute multiple times.

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`

## Platform Dependency Points

### DP-001: Entity interaction event

Platform:
Paper | Bukkit API

Usage:
The plugin handles `PlayerInteractEntityEvent` and begins hug processing only when the event uses the main hand, the player is sneaking, and the target is a `LivingEntity`. Cancelled events are ignored.

Affected behaviors:
- CB-001
- CB-002

Regression risks:
- Right-click interaction events stop reaching the plugin, so hugs no longer trigger.
- Hand semantics change and a single interaction is processed more than once.
- Sneaking or entity classification changes cause incorrect triggering.
- Cancelled interactions are processed unexpectedly.

Relevant APIs / concepts:
- `PlayerInteractEntityEvent`
- `EquipmentSlot.HAND`
- `Player#isSneaking`
- `LivingEntity`
- event cancellation

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`

### DP-002: Commands and permissions

Platform:
Paper | Bukkit API

Usage:
`plugin.yml` declares the `hugs.hug` (default `true`) and `hugs.command` (default `op`) permissions. The `hug` command is registered through Paper's Brigadier lifecycle event (`LifecycleEvents.COMMANDS`), not in `plugin.yml`. Runtime behavior relies on Brigadier dispatch, the `players()` selector argument, and `Permissible#hasPermission`.

Affected behaviors:
- CB-001
- CB-003

Regression risks:
- `/hug` is not registered or cannot execute (including a changed `LifecycleEvents.COMMANDS` registration).
- Permission defaults behave differently and ordinary players gain or lose unintended access.
- Selector resolution changes, for example an empty result starts throwing or valid targets stop resolving.

Relevant APIs / concepts:
- `plugin.yml` permissions
- `LifecycleEvents.COMMANDS` / `Commands`
- `ArgumentTypes.players()` / `PlayerSelectorArgumentResolver`
- `CommandSender`
- `CommandSender#hasPermission`

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`
- `src/main/resources/plugin.yml`

### DP-003: Particles and sounds

Platform:
Paper | Bukkit API

Usage:
The plugin uses `Player#spawnParticle` to spawn 13 `HEART` particles at the hug location (only within the recipient's view distance) and Adventure `Sound` to play `ENTITY_CAT_PURR`.

Affected behaviors:
- CB-002

Regression risks:
- Hug processing succeeds but heart particles are not visible.
- The hug sound does not play.
- Recipient or location semantics change and feedback is shown to the wrong player or at the wrong position.
- Particle or sound changes produce runtime errors.

Relevant APIs / concepts:
- `Player#spawnParticle`
- `Particle.HEART`
- `Player#playSound`
- Adventure `Sound`
- `Sound.ENTITY_CAT_PURR`

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`

### DP-004: Adventure translation

Platform:
Paper

Usage:
The plugin registers English and Japanese `TranslationStore<MessageFormat>` data with Adventure's `GlobalTranslator` and sends translatable components to players.

Affected behaviors:
- CB-002
- CB-003

Regression risks:
- Translation keys such as `hugs.*` are displayed instead of translated text.
- The expected locale is not applied.
- The `{0}` target-name argument is missing or rendered incorrectly.

Relevant APIs / concepts:
- `GlobalTranslator`
- `TranslationStore`
- `Component.translatable`
- player locale
- `MessageFormat`

Related code:
- `src/main/java/net/okocraft/hugs/Messages.java`
- `src/main/resources/en.properties`
- `src/main/resources/ja_JP.properties`

### DP-005: Player lifecycle event

Platform:
Paper | Bukkit API

Usage:
The plugin stores each player's last hug time and removes that entry when `PlayerQuitEvent` fires.

Affected behaviors:
- CB-004

Regression risks:
- Interaction timing changes cause the cooldown to behave incorrectly.
- Player lifecycle changes leave stale player references in the cooldown map.

Relevant APIs / concepts:
- `PlayerQuitEvent`
- player lifecycle
- event delivery

Related code:
- `src/main/java/net/okocraft/hugs/Hugs.java`

### DP-006: Plugin metadata and loading

Platform:
Paper | Bukkit API

Usage:
`plugin.yml` declares the main class, API version, Folia support, command, and permissions. The plugin is loaded as a normal `JavaPlugin`.

Affected behaviors:
- CB-001
- CB-002
- CB-003
- CB-004

Regression risks:
- The plugin fails to enable.
- Command or event registration does not occur.
- Metadata compatibility changes cause a load-time exception.

Relevant APIs / concepts:
- `plugin.yml`
- `JavaPlugin`
- plugin lifecycle
- `folia-supported`

Related code:
- `src/main/resources/plugin.yml`
- `src/main/java/net/okocraft/hugs/Hugs.java`

## Baseline Smoke Tests

### OP-000: Hugs enables and a player can join

Purpose:
Verify that the plugin enables on the current Paper runtime and that a player can join.

Pass criteria:
- The server log shows Hugs enabled once.
- No error appears in the server log.

Covers:
- DP-006

### BT-001: Right-click hug on a living entity

Purpose:
Verify that the primary sneak + right-click interaction works on the current Paper runtime and that an ordinary right-click does not trigger the plugin.

Setup:
1. Log in test player A.
2. Spawn one cow near A with `/summon minecraft:cow`.
3. Ensure A can use the `hugs.hug` permission.

Operation:
1. Have A right-click the cow without sneaking.
2. Wait at least one second.
3. Have A sneak and right-click the same cow with the main hand.

Pass criteria:
- Step 1 produces no Hugs message, heart particle, or hug sound.
- Step 3 shows heart particles at the cow's location.
- A hears the hug sound once.
- A receives a message identifying the cow as the hugged target.
- A single interaction does not produce duplicate hug messages.
- No Hugs-related exception appears in the server log.

Covers:
- CB-001
- CB-002
- DP-001
- DP-003
- DP-004

Typical duration:
About 1 minute

Notes:
Use `/summon` instead of waiting for a naturally generated entity.

### BT-002: Player-to-player hug and cooldown

Purpose:
Verify two-way player feedback and repeated-hug suppression in one interaction sequence.

Setup:
1. Log in test players A and B.
2. Place A and B within interaction range of each other.
3. Ensure A can use the `hugs.hug` permission.

Operation:
1. Have A sneak and right-click B.
2. Immediately right-click B again within one second.
3. Wait at least one second, then right-click B again while sneaking.

Pass criteria:
- The first interaction shows heart particles to both A and B.
- Both A and B hear the hug sound.
- A receives a message saying that A hugged B.
- B receives a message saying that A hugged B.
- The second interaction within one second produces no additional particles, sound, or hug message.
- The third interaction after at least one second works normally again.
- No Hugs-related exception appears in the server log.

Covers:
- CB-001
- CB-002
- CB-004
- DP-001
- DP-003
- DP-004
- DP-005

Typical duration:
About 1 minute

### BT-003: `/hug` success path and self-hug

Purpose:
Verify the command-based hug path and the special self-hug behavior.

Setup:
1. Log in test players A and B.
2. Make A an operator or otherwise grant A the `hugs.command` permission.

Operation:
1. Have A run `/hug B`.
2. Wait at least one second.
3. Have A run `/hug A`.

Pass criteria:
- Step 1 gives A and B the normal player-to-player hug feedback.
- Step 3 gives A exactly one heart particle burst and one hug sound.
- Step 3 displays the dedicated self-hug message instead of the normal player-target message.
- No exception appears in the server log as a result of either command.

Covers:
- CB-002
- CB-003
- DP-002
- DP-003
- DP-004

Typical duration:
About 1 minute

### BT-004: `/hug` rejection paths

Purpose:
Verify that invalid or unauthorized command usage does not trigger a hug and that permission and input failures are handled safely.

Setup:
1. Log in test players O (operator), N (not an operator, `hugs.command` not granted) and B (target).
2. Do not make N an operator at first; operators get the `op` default of `hugs.command`. To test a revoked permission, use a permission plugin (for example `lp user N permission set hugs.command true` / `unset`) and read the result back (`lp user N permission check hugs.command`).

Operation:
1. Have O run `/hug` with no arguments.
2. Have O run `/hug HugsDefinitelyOffline` (21 characters, not a valid player name).
3. Have O run `/hug NoSuchGuy` (a valid name of a player who is not online), then run `/hug B` about 0.4 seconds later. This hug is also the control of the checks that nothing happened.
4. Have N run `/hug B`.
5. Make N an operator and have N run `/hug B` as a control for step 4.
6. Run `/hug B` from the server console.

Pass criteria:
- Step 1 triggers no hug; the standard "Unknown or incomplete command" error is shown.
- Step 2 triggers no hug; the vanilla parser answers "Invalid name or UUID".
- Step 3: `/hug NoSuchGuy` shows only the `player-not-found` message, with no hug sound or particles, and the following `/hug B` gives O and B the normal player-to-player hug feedback (no cooldown was started).
- Step 4 triggers no hug (no particles, sound or notification for B); the command is rejected as "Unknown or incomplete command".
- Step 5 gives N the normal hug feedback, so the observation channels are known to work.
- Step 6 succeeds as a non-player sender: the console sees "Hugged B!", and B receives the notification and the sound but no particles.
- None of the rejection paths produce a Hugs-related exception in the server log.

Covers:
- CB-003
- DP-002
- DP-004

Typical duration:
About 1 minute

Notes:
`hugs.command` defaults to `op`. Steps 1, 2 and 4 are answered by Paper/Brigadier, not by Hugs messages, so assert on the absence of hug effects.

## Conditional Test Areas

### CT-001: Entity interaction semantics

Trigger:
A Minecraft or Paper update changes entity interaction, hand handling, sneaking, event cancellation, or `LivingEntity` semantics.

Related dependency points:
- DP-001

Possible regressions:
- Hugs no longer trigger.
- One click produces duplicate hugs.
- A hug triggers without sneaking.
- A cancelled interaction is processed.

Recommended verification:
Run BT-001 and BT-002. Add focused verification for cancelled `PlayerInteractEntityEvent` or off-hand behavior only if the upstream change specifically reaches those paths.

### CT-002: Particle / sound API

Trigger:
A Paper update changes `ParticleBuilder`, or Minecraft/Paper changes particle or sound registries, or the Adventure Sound API changes.

Related dependency points:
- DP-003

Possible regressions:
- `HEART` particles are not visible.
- Particle position or recipient is incorrect.
- The hug sound disappears, changes unexpectedly, or causes a runtime exception.

Recommended verification:
Emphasize particle and sound observations while running BT-001 and BT-002. Add a dedicated test only if the existing operations cannot expose the affected path.

### CT-003: Adventure translation

Trigger:
Paper changes its bundled Adventure version, `GlobalTranslator`, translation stores, or locale handling.

Related dependency points:
- DP-004

Possible regressions:
- `hugs.*` translation keys are shown directly.
- English or Japanese translation is not applied as expected.
- The `{0}` target-name substitution fails.

Recommended verification:
Run BT-002 with one English-locale client and one Japanese-locale client and verify that each recipient sees the expected localized message and target name.

### CT-004: Command / plugin metadata

Trigger:
Paper changes plugin loading, legacy `plugin.yml` handling, command registration, or permission-default behavior.

Related dependency points:
- DP-002
- DP-006

Possible regressions:
- Hugs fails to load.
- `/hug` is not registered.
- Permission defaults differ from the plugin's declared behavior.

Recommended verification:
In addition to normal startup checks, run BT-003 and BT-004.

## Test Design Notes

- No config file, scheduler usage, persistent data, inventory manipulation, world/chunk manipulation, NMS access, or reflection was found in the inspected primary implementation files.
- Do not measure the one-second cooldown boundary precisely. Verify only that rapid repetition is suppressed and that the action works again after roughly one second.
- Do not split particle and sound verification into separate tests; observe them during the hug operations above.
- Locale behavior does not need a separate baseline test. Promote CT-003 when an upstream Adventure or locale change makes it relevant.

## Maintenance Rules

Update this file when:

- A Core Behavior is added, removed, or changed.
- The plugin's dependency on Minecraft or Paper changes.
- A new regression is found.
- A baseline test proves unstable or redundant.
- An important issue is found that the baseline tests cannot detect.
