import { generateHexId } from "@namelessliberty/shared"
import { DEFAULT_USER_SETTINGS, HISTORY_RETENTION_MS } from "../constants.ts"
import { decryptHistoryPayload, encryptHistoryPayload, type EncryptedHistoryPayload } from "./crypto.ts"
import { db } from "./prisma/db.ts"

export interface KiroshiUserSettingsDto {
    historyEnabled: boolean
    defaultCategory: string
    defaultLanguage: string
    defaultSafeSearch: string
    defaultTimeRange: string
    imageProxyEnabled: boolean
    enabledEngines: string[]
    disabledEngines: string[]
    enabledPlugins: string[]
    disabledPlugins: string[]
}

function toStringArray(value: unknown): string[] {
    if (!Array.isArray(value)) return []
    return value.filter((v): v is string => typeof v === "string" && v.trim().length > 0).map((v) => v.trim())
}

export async function getUserSettings(userId: string): Promise<KiroshiUserSettingsDto> {
    const row = await db.orm.kiroshi_user_settings.where({ userId }).first()
    if (!row) {
        return {
            ...DEFAULT_USER_SETTINGS,
            enabledEngines: [...DEFAULT_USER_SETTINGS.enabledEngines],
            disabledEngines: [...DEFAULT_USER_SETTINGS.disabledEngines],
            enabledPlugins: [...DEFAULT_USER_SETTINGS.enabledPlugins],
            disabledPlugins: [...DEFAULT_USER_SETTINGS.disabledPlugins],
        }
    }
    return {
        historyEnabled: row.historyEnabled,
        defaultCategory: row.defaultCategory || DEFAULT_USER_SETTINGS.defaultCategory,
        defaultLanguage: row.defaultLanguage || DEFAULT_USER_SETTINGS.defaultLanguage,
        defaultSafeSearch: row.defaultSafeSearch || DEFAULT_USER_SETTINGS.defaultSafeSearch,
        defaultTimeRange: row.defaultTimeRange ?? DEFAULT_USER_SETTINGS.defaultTimeRange,
        imageProxyEnabled: row.imageProxyEnabled,
        enabledEngines: toStringArray(row.enabledEngines),
        disabledEngines: toStringArray(row.disabledEngines),
        enabledPlugins: toStringArray(row.enabledPlugins),
        disabledPlugins: toStringArray(row.disabledPlugins),
    }
}

export async function updateUserSettings(
    userId: string,
    patch: Partial<KiroshiUserSettingsDto>,
): Promise<KiroshiUserSettingsDto> {
    const existing = await db.orm.kiroshi_user_settings.where({ userId }).first()
    const current = await getUserSettings(userId)
    const next: KiroshiUserSettingsDto = {
        historyEnabled: patch.historyEnabled ?? current.historyEnabled,
        defaultCategory: patch.defaultCategory ?? current.defaultCategory,
        defaultLanguage: patch.defaultLanguage ?? current.defaultLanguage,
        defaultSafeSearch: patch.defaultSafeSearch ?? current.defaultSafeSearch,
        defaultTimeRange: patch.defaultTimeRange ?? current.defaultTimeRange,
        imageProxyEnabled: patch.imageProxyEnabled ?? current.imageProxyEnabled,
        enabledEngines: patch.enabledEngines !== undefined ? toStringArray(patch.enabledEngines) : current.enabledEngines,
        disabledEngines: patch.disabledEngines !== undefined ? toStringArray(patch.disabledEngines) : current.disabledEngines,
        enabledPlugins: patch.enabledPlugins !== undefined ? toStringArray(patch.enabledPlugins) : current.enabledPlugins,
        disabledPlugins: patch.disabledPlugins !== undefined ? toStringArray(patch.disabledPlugins) : current.disabledPlugins,
    }
    const now = new Date()

    if (existing) {
        await db.orm.kiroshi_user_settings.where({ id: existing.id }).updateFirst({
            ...next,
            updatedAt: now,
        })
    } else {
        await db.orm.kiroshi_user_settings.create({
            id: generateHexId(16),
            userId,
            ...next,
            updatedAt: now,
        })
    }

    return next
}

export async function recordHistoryEntry(
    userId: string,
    type: "query" | "site",
    category: string,
    payload: EncryptedHistoryPayload,
): Promise<string | null> {
    const settings = await getUserSettings(userId)
    if (!settings.historyEnabled) return null

    const encryptedPayload = encryptHistoryPayload(userId, payload)
    const id = generateHexId(16)
    await db.orm.search_history.create({
        id,
        userId,
        type,
        category: category || "general",
        encryptedPayload,
    })
    return id
}

export interface HistoryItemDto {
    id: string
    type: "query" | "site"
    query: string
    category: string
    url?: string
    title?: string
    thumbnail?: string
    createdAt: string
}

export async function listHistoryEntries(
    userId: string,
    options: {
        limit: number
        type?: string
        category?: string
        q?: string
    },
): Promise<HistoryItemDto[]> {
    const cutoff = Date.now() - HISTORY_RETENTION_MS
    let query = db.orm.search_history.where({ userId })
    if (options.type && options.type !== "all") {
        query = query.where({ type: options.type })
    }
    if (options.category && options.category !== "all") {
        query = query.where({ category: options.category })
    }

    const records = await query.all()
    records.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime())

    const filterText = (options.q ?? "").trim().toLowerCase()
    const seenQueries = new Set<string>()
    const items: HistoryItemDto[] = []

    for (const rec of records) {
        if (rec.createdAt.getTime() < cutoff) continue
        const payload = decryptHistoryPayload(userId, rec.encryptedPayload)
        if (!payload) continue

        const itemType: "query" | "site" = rec.type === "site" ? "site" : "query"
        if (itemType === "site") {
            const entry: HistoryItemDto = {
                id: rec.id,
                type: "site",
                query: payload.query ?? "",
                category: rec.category || "general",
                url: payload.url ?? "",
                title: payload.title || payload.url || "Visited Site",
                thumbnail: payload.thumbnail || undefined,
                createdAt: rec.createdAt.toISOString(),
            }
            if (filterText) {
                const hay = `${entry.query} ${entry.title ?? ""} ${entry.url ?? ""} ${entry.category}`.toLowerCase()
                if (!hay.includes(filterText)) continue
            }
            items.push(entry)
        } else {
            const plainQuery = (payload.query ?? "").trim()
            if (!plainQuery) continue
            const normKey = `${rec.category}:${plainQuery.toLowerCase()}`
            if (seenQueries.has(normKey)) continue
            if (filterText) {
                const hay = `${plainQuery} ${rec.category}`.toLowerCase()
                if (!hay.includes(filterText)) continue
            }
            seenQueries.add(normKey)
            items.push({
                id: rec.id,
                type: "query",
                query: plainQuery,
                category: rec.category || "general",
                createdAt: rec.createdAt.toISOString(),
            })
        }

        if (items.length >= options.limit) break
    }

    return items
}
