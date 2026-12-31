import { Elysia, t } from "elysia"
import { HISTORY_DEFAULT_LIMIT, HISTORY_MAX_LIMIT } from "../constants.ts"
import { db } from "../libs/prisma/db.ts"
import { isAllowedHttpUrl } from "../libs/searxng.ts"
import { sessionPlugin } from "../libs/session.ts"
import { listHistoryEntries, recordHistoryEntry } from "../libs/store.ts"

export const historyRoutes = new Elysia({
    name: "kiroshi-history-routes",
    prefix: "/kiroshi/history",
})
    .use(sessionPlugin)
    .get(
        "/",
        {
            query: t.Object({
                limit: t.Optional(t.Union([t.String(), t.Number()])),
                type: t.Optional(t.String()),
                category: t.Optional(t.String()),
                q: t.Optional(t.String({ maxLength: 256 })),
            }),
            detail: {
                summary: "List decrypted 30-day search and activity history",
                tags: ["Kiroshi History"],
            },
        },
        async ({ user, query, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            const rawLimit =
                typeof query.limit === "number"
                    ? query.limit
                    : Number.parseInt(query.limit ?? String(HISTORY_DEFAULT_LIMIT), 10)
            const limit = Math.min(HISTORY_MAX_LIMIT, Math.max(1, Number.isFinite(rawLimit) ? rawLimit : HISTORY_DEFAULT_LIMIT))
            const history = await listHistoryEntries(user.id, {
                limit,
                type: query.type,
                category: query.category,
                q: query.q,
            })
            return { success: true, history }
        },
    )
    .post(
        "/click",
        {
            body: t.Object({
                url: t.String({ minLength: 1, maxLength: 2048 }),
                title: t.String({ minLength: 1, maxLength: 512 }),
                category: t.Optional(t.String({ maxLength: 64 })),
                thumbnail: t.Optional(t.String({ maxLength: 2048 })),
                query: t.Optional(t.String({ maxLength: 512 })),
            }),
            detail: {
                summary: "Record a clicked web link, image, video, or reference in encrypted history",
                tags: ["Kiroshi History"],
            },
        },
        async ({ user, body, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            if (!isAllowedHttpUrl(body.url)) {
                return status(400, { error: "Invalid URL; only http and https URLs are allowed." })
            }
            const thumbnail = body.thumbnail && isAllowedHttpUrl(body.thumbnail) ? body.thumbnail : undefined
            const id = await recordHistoryEntry(user.id, "site", body.category || "general", {
                url: body.url,
                title: body.title,
                thumbnail,
                query: body.query?.trim() || undefined,
            })
            return { success: true, id: id ?? "" }
        },
    )
    .delete(
        "/",
        {
            query: t.Object({
                id: t.Optional(t.String()),
                type: t.Optional(t.String()),
            }),
            detail: {
                summary: "Clear all search history or delete a single entry by query id",
                tags: ["Kiroshi History"],
            },
        },
        async ({ user, query, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            if (query.id) {
                const deleted = await db.orm.search_history.where({ id: query.id, userId: user.id }).deleteAndCount()
                if (deleted === 0) {
                    return status(404, { error: "History record not found." })
                }
                return { success: true, deleted }
            }
            let q = db.orm.search_history.where({ userId: user.id })
            if (query.type && query.type !== "all") {
                q = q.where({ type: query.type })
            }
            const deleted = await q.deleteAndCount()
            return { success: true, deleted }
        },
    )
    .delete(
        "/:id",
        {
            params: t.Object({
                id: t.String({ minLength: 1 }),
            }),
            detail: {
                summary: "Delete a single history record owned by the current user",
                tags: ["Kiroshi History"],
            },
        },
        async ({ user, params, status }) => {
            if (!user?.id) return status(401, { error: "Unauthorized" })
            const deleted = await db.orm.search_history.where({ id: params.id, userId: user.id }).deleteAndCount()
            if (deleted === 0) {
                return status(404, { error: "History record not found." })
            }
            return { success: true, deleted }
        },
    )
