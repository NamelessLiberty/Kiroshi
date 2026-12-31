import { inAotBuild } from "elysia"
import { HISTORY_RETENTION_SECONDS } from "../constants.ts"
import { logger } from "./logger.ts"
import { mongoDb } from "./prisma/db.ts"

const indexLogger = logger.getChild("indexes")

/**
 * Ensures the 30-day MongoDB TTL index exists on `search_history.createdAt`.
 * Safe to call repeatedly across restarts.
 */
export async function ensureKiroshiIndexes(): Promise<void> {
    if (inAotBuild() || !mongoDb) return
    try {
        await mongoDb.collection("search_history").createIndex(
            { createdAt: 1 },
            {
                name: "search_history_ttl_30d",
                expireAfterSeconds: HISTORY_RETENTION_SECONDS,
            },
        )
        indexLogger.info("Ensured 30-day TTL index on search_history")
    } catch (err) {
        indexLogger.warn("Failed to ensure search_history TTL index: {error}", {
            error: err instanceof Error ? err.message : String(err),
        })
    }
}
