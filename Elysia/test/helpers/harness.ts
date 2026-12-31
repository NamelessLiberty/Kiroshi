import { mock } from "bun:test"
import {
    ALICE,
    BOB,
    CHARLIE,
    MemoryCollection,
    TOKEN_ALICE,
    TOKEN_BOB,
    TOKEN_CHARLIE,
    USERS_BY_ID,
    authHeaders,
    createMockRedis,
    createMockSessionPlugin,
    createTreatyClient,
    handleRequest,
    type MockUser,
} from "@namelessliberty/shared/testing"

export {
    ALICE,
    BOB,
    CHARLIE,
    MemoryCollection,
    TOKEN_ALICE,
    TOKEN_BOB,
    TOKEN_CHARLIE,
    USERS_BY_ID,
    authHeaders,
    createTreatyClient,
    handleRequest,
    type MockUser,
}

export const TEST_ENCRYPTION_KEY = "0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef"
export const TEST_SEARXNG_URL = "http://searxng.test:8080"

class KiroshiMemoryCollection extends MemoryCollection {
    override where(filter: Record<string, any>) {
        const makeHandle = (accFilter: Record<string, any>) => {
            const matches = (row: Record<string, any>) =>
                Object.entries(accFilter).every(([k, v]) => {
                    if (v === undefined) return true
                    return (row[k] ?? null) === (v ?? null)
                })
            return {
                where: (next: Record<string, any>) => makeHandle({ ...accFilter, ...next }),
                first: async () => {
                    const found = this.rows.find(matches)
                    return found ? { ...found } : null
                },
                all: async () => this.rows.filter(matches).map((r) => ({ ...r })),
                updateFirst: async (data: Record<string, any>) => {
                    const idx = this.rows.findIndex(matches)
                    if (idx === -1) return null
                    const updated = { ...this.rows[idx]!, ...data }
                    this.rows[idx] = updated
                    return { ...updated }
                },
                deleteFirst: async () => {
                    const idx = this.rows.findIndex(matches)
                    if (idx === -1) return null
                    const [removed] = this.rows.splice(idx, 1)
                    return removed ? { ...removed } : null
                },
                deleteAndCount: async () => {
                    const before = this.rows.length
                    this.rows = this.rows.filter((r) => !matches(r))
                    return before - this.rows.length
                },
            }
        }
        return makeHandle(filter)
    }
}

export const mockDb = {
    search_history: new KiroshiMemoryCollection(),
    kiroshi_user_settings: new KiroshiMemoryCollection(),
}

export const mockRedisStore = new Map<string, string>()

mock.module("../../src/env.ts", () => ({
    env: {
        PORT: 11006,
        MODE: "test",
        NODE_ENV: "test",
        BUN_ENV: "test",
        BASE_DOMAIN: "localhost",
        NEXT_URL: "http://localhost:10006",
        ELYSIA_URL: "http://localhost:11006",
        ENCRYPTION_KEY: TEST_ENCRYPTION_KEY,
        INTERNAL_SERVICE_SECRET: "test-internal-secret",
        RATE_LIMIT_SECRET: "test-rate-limit-secret",
        DATABASE_URL: "mongodb://localhost:27017/kiroshi-test",
        REDIS_URL: "redis://localhost:6379/0",
        SEARXNG_URL: TEST_SEARXNG_URL,
    },
}))

mock.module("../../src/libs/prisma/db.ts", () => ({
    db: { orm: mockDb },
    mongoDb: undefined,
    mongoClient: undefined,
    mongoDbName: undefined,
    contract: {},
}))

mock.module("../../src/libs/redis/index.ts", () => ({
    redis: createMockRedis(mockRedisStore),
}))

mock.module("../../src/libs/session.ts", () => ({
    sessionPlugin: createMockSessionPlugin(USERS_BY_ID),
}))

export function resetAllMocks() {
    for (const col of Object.values(mockDb)) {
        col.clear()
    }
    mockRedisStore.clear()
}
