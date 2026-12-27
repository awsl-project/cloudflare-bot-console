import { runtime, saveConfig } from "../config";
import { catalog, askConflict } from "../commands/catalog";
import { discordId } from "../../shared/groups";
import { allowed, type Interaction } from "../discord/commands";
import { enableServer } from "../discord/servers";
import { discordChannels } from "../groups";
import type { Bindings, Configuration } from "../type";

export async function enableChannel(env: Bindings) {
    const row = await env.DB.prepare(`UPDATE settings SET value=json_set(value,'$.state','running')
        WHERE id=11 AND json_extract(value,'$.state')='enable-channel' AND json_extract(value,'$.expires')>unixepoch()
        RETURNING value`).first<string>("value");
    if (!row) return;
    const { bot, guild, channel, revision } = JSON.parse(row);
    const result = { state: "preflight", added: false, ping: false, ask: false, history: false, manage: false };
    try {
        const app = env.config.discord.find((a) => a.key === bot);
        if (!app || revision !== env.revision || !discordId.test(guild) || !discordId.test(channel)) return;
        if (!discordChannels(env, bot).some(c => c.id.startsWith(guild + ":"))) return;
        if (askConflict((await catalog(env, bot)).commands)) return;
        result.state = "permissions";
        const found: Configuration = { ...env.config, groups: [] };
        await enableServer(found, app, guild);
        const id = guild + ":" + channel;
        const target = found.groups.find(g => g.id === id);
        if (!target) return;
        const next = structuredClone(env.config);
        const current = next.groups.find(g => g.discordBot === bot && g.id === id);
        if (current) {
            current.flags[0] = true;
            current.flags[2] = true;
        } else {
            next.groups.push({ ...target, flags: [true, false, true, false] });
            result.added = true;
        }
        result.state = "save";
        if (JSON.stringify(next.groups) !== JSON.stringify(env.config.groups) && !await saveConfig(env, next)) return;
        const live = await runtime(env);
        result.state = "readback";
        if (JSON.stringify(live.config) !== JSON.stringify(next)) return;
        const saved = discordChannels(live, bot).find(c => c.id === id);
        if (!saved) return;
        const accepts = (name: string) => allowed(live, {
            type: 2, guild_id: guild, channel_id: channel, context: 0, data: { type: 1, name },
        } as Interaction, bot);
        result.ping = accepts("ping");
        result.ask = saved.ask && accepts("ask");
        result.history = saved.keep;
        result.manage = saved.manage;
        if (result.ping && result.ask) result.state = "verified";
    } finally {
        await env.DB.prepare("UPDATE settings SET value=? WHERE id=11 AND value=?")
            .bind(JSON.stringify(result), row).run();
    }
}
