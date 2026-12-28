import { chinese } from "../language";
import { Markup, Telegram, type Telegraf } from "telegraf";
import { pendingVerifications } from "../verification";
import { commandName, type Catalog } from "../../shared/commands";
import type { Bindings } from "../type";
import { botId, telegramGroups } from "../profiles";
import { catalog } from "./catalog";
import { invoke } from "./webhook";

function registry({ commands }: Catalog, { zh = true, privateChat = false } = {}) {
    const enabled = new Map(commands.filter((c) => c.enabled).map((c) => [c.command, c]));
    if (privateChat) enabled.delete("verify");
    const entries = [
        { command: "start", description: zh ? "开始使用" : "Get started" },
        ...Array.from(enabled.values(), ({ command, description }) => ({ command, description })),
    ];
    if (privateChat) entries.push({ command: "verify", description: zh ? "完成入群验证" : "Verify group membership" });
    return { entries, enabled };
}

export async function syncMenu(env: Bindings, token: string, current?: Catalog) {
    const commands = current ?? (await catalog(env, botId(token)));
    const client = new Telegram(token);
    if (!await client.setMyCommands(registry(commands).entries).catch(() => false)) return false;
    const privateMenu = registry(commands, { privateChat: true }).entries;
    return client.setMyCommands(privateMenu.slice(-100), { scope: { type: "all_private_chats" } }).catch(() => false);
}

export async function resetMenu(env: Bindings, token: string) {
    if (!await syncMenu(env, token)) return false;
    const client = new Telegram(token);
    const scopes = [
        { type: "default" },
        { type: "all_private_chats" },
        { type: "all_group_chats" },
        { type: "all_chat_administrators" },
        ...telegramGroups(env, botId(token)).flatMap(({ id }) => [
            { type: "chat", chat_id: Number(id) },
            { type: "chat_administrators", chat_id: Number(id) },
        ] as const),
    ] as const;
    for (const scope of scopes) {
        for (const language_code of ["", "zh", "en"]) {
            if (!language_code && (scope.type === "default" || scope.type === "all_private_chats")) continue;
            if (!await client.deleteMyCommands({ scope, language_code }).catch(() => false)) return false;
        }
    }
    return true;
}

export function registerCommands(bot: Telegraf, env: Bindings) {
    bot.use(async (ctx, next) => {
        try {
            await next();
        } catch (error) {
            console.warn("Telegram command failed");
            return await ctx.reply(chinese(ctx.from?.language_code) ? "命令执行失败，请稍后重试。" : "Command failed. Please try again later.");
        }
    });

    bot.command("ping", (ctx) => ctx.reply("pong"));

    bot.command(commandName, async (ctx) => {
        const zh = chinese(ctx.from?.language_code);
        const privateChat = ctx.chat.type === "private";
        if (privateChat && ctx.command === "verify") {
            const pending = await pendingVerifications(env, ctx.telegram, ctx.from.id);
            if (!pending.length) return ctx.reply(zh ? "当前没有待验证的群组。" : "No groups awaiting verification.");
            return ctx.reply(
                zh ? "选择要完成入群验证的群组。" : "Tap a group to complete verification.",
                Markup.inlineKeyboard(pending.map(({ chat_id, title, challenge }) => [
                    Markup.button.callback(title || String(chat_id), `verify:${chat_id}:${challenge}`),
                ])),
            );
        }
        const { entries, enabled } = registry(await catalog(env, String(ctx.botInfo.id)), { zh, privateChat });
        if (ctx.command === "start")
            return ctx.reply(
                (zh ? "欢迎使用本机器人\n\n" : "Welcome! Available commands\n\n") + entries.map((c) => `/${c.command}: ${c.description}`).join("\n"),
            );
        const command = enabled.get(ctx.command);
        if (!command) return;
        const result = await invoke(command, ctx.payload);
        return command.reply === "photo" ? ctx.replyWithPhoto(result) : ctx.reply(result);
    });
}
