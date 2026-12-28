import { Telegram } from "telegraf";
import { defaults } from "../settings";
import { botId, profile } from "../profiles";
import type { Bindings } from "../type";

export async function migratePrivateMenus(env: Bindings) {
    const job = await env.DB.prepare(`UPDATE settings SET value=json_set(value,'$.state','running')
        WHERE id=11 AND json_extract(value,'$.state')='add-private-verify'
        AND json_extract(value,'$.revision')=? AND json_extract(value,'$.expires')>unixepoch()
        RETURNING value`).bind(env.revision).first<string>("value");
    if (!job) return;
    const result = { bots: env.config.telegram.length, updated: 0, verified: 0, defaultPrompts: 0, groupOverrides: 0, menuEntries: 0, localizedWithoutVerify: 0 };
    const scope = { type: "all_private_chats" } as const;
    const verify = { command: "verify", description: "完成入群验证" };
    for (const token of env.config.telegram) {
        try {
            const bot = await profile(env, botId(token));
            if (bot.rules.verify === defaults.verify) result.defaultPrompts++;
            result.groupOverrides += Object.values(bot.groups).filter(g => g.verify !== undefined).length;
            const api = new Telegram(token);
            const current = await api.getMyCommands({ scope });
            const menu = current.length ? current : await api.getMyCommands();
            if (!menu.length) menu.push({ command: "start", description: "开始使用" });
            const next = menu.map(c => c.command === "verify" ? verify : c);
            if (!next.includes(verify)) next.push(verify);
            if (next.length > 100 && next[0].command === "start") next.shift();
            if (next.length > 100) continue;
            const matches = (list: typeof menu) => list.length === next.length && list.every((c, i) =>
                c.command === next[i].command && c.description === next[i].description);
            if (!matches(current)) {
                if (!await api.setMyCommands(next, { scope })) continue;
                result.updated++;
            }
            if (!matches(await api.getMyCommands({ scope }))) continue;
            result.menuEntries += next.length;
            for (const language_code of ["zh", "en"]) {
                const localized = await api.getMyCommands({ scope, language_code });
                if (localized.length && !localized.some(c => c.command === "verify")) result.localizedWithoutVerify++;
            }
            result.verified++;
        } catch {
            console.warn("Private menu migration failed");
        }
    }
    const state = result.verified === result.bots ? "verified" : "incomplete";
    await env.DB.prepare("UPDATE settings SET value=json_set(value,'$.state',?,'$.result',json(?)) WHERE id=11 AND value=?")
        .bind(state, JSON.stringify(result), job).run();
}
