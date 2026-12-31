import { Elysia, t } from "elysia"
import { sessionPlugin } from "../libs/session.ts"
import { getUserSettings, updateUserSettings } from "../libs/store.ts"

export const settingsRoutes = new Elysia({
    name: "kiroshi-settings-routes",
    prefix: "/kiroshi/settings",
})
    .use(sessionPlugin)
    .get(
        "/",
        {
            detail: {
                summary: "Get Kiroshi user settings and search defaults",
                tags: ["Kiroshi Settings"],
            },
        },
        async ({ user, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            const settings = await getUserSettings(user.id)
            return { success: true, settings }
        },
    )
    .patch(
        "/",
        {
            body: t.Object({
                historyEnabled: t.Optional(t.Boolean()),
                defaultCategory: t.Optional(t.String({ minLength: 1, maxLength: 64 })),
                defaultLanguage: t.Optional(t.String({ minLength: 1, maxLength: 32 })),
                defaultSafeSearch: t.Optional(t.Union([t.Literal("0"), t.Literal("1"), t.Literal("2")])),
                defaultTimeRange: t.Optional(t.String({ maxLength: 32 })),
                imageProxyEnabled: t.Optional(t.Boolean()),
                enabledEngines: t.Optional(t.Array(t.String({ maxLength: 100 }), { maxItems: 200 })),
                disabledEngines: t.Optional(t.Array(t.String({ maxLength: 100 }), { maxItems: 200 })),
                enabledPlugins: t.Optional(t.Array(t.String({ maxLength: 200 }), { maxItems: 100 })),
                disabledPlugins: t.Optional(t.Array(t.String({ maxLength: 200 }), { maxItems: 100 })),
            }),
            detail: {
                summary: "Update Kiroshi user settings and search defaults",
                tags: ["Kiroshi Settings"],
            },
        },
        async ({ user, body, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            const settings = await updateUserSettings(user.id, body)
            return { success: true, settings }
        },
    )
