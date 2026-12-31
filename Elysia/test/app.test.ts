import { beforeEach, describe, expect, test } from "bun:test"
import { Elysia } from "elysia"
import {
    ALICE,
    BOB,
    TEST_ENCRYPTION_KEY,
    TEST_SEARXNG_URL,
    TOKEN_ALICE,
    TOKEN_BOB,
    authHeaders,
    handleRequest,
    mockDb,
    mockRedisStore,
    resetAllMocks,
} from "./helpers/harness.ts"

const { decryptHistoryPayload, encryptHistoryPayload } = await import("../src/libs/crypto.ts")
const { buildSearxSearchUrl, isAllowedHttpUrl } = await import("../src/libs/searxng.ts")
const { searchRoutes } = await import("../src/routes/search.ts")
const { historyRoutes } = await import("../src/routes/history.ts")
const { settingsRoutes } = await import("../src/routes/settings.ts")

const testApp = new Elysia({ name: "kiroshi-test-app" })
    .use(searchRoutes)
    .use(historyRoutes)
    .use(settingsRoutes)

const originalFetch = globalThis.fetch

beforeEach(() => {
    resetAllMocks()
    globalThis.fetch = originalFetch
})

describe("Kiroshi history encryption", () => {
    test("round-trips query, url, title, and thumbnail with per-user HKDF key", () => {
        const payload = {
            query: "bun elysia",
            url: "https://elysiajs.com/docs",
            title: "Elysia Docs",
            thumbnail: "https://elysiajs.com/og.png",
        }
        const env = encryptHistoryPayload(ALICE.id, payload, TEST_ENCRYPTION_KEY)
        expect(env.startsWith("v1.")).toBe(true)
        expect(env).not.toContain("bun elysia")
        expect(env).not.toContain("elysiajs.com")

        expect(decryptHistoryPayload(ALICE.id, env, TEST_ENCRYPTION_KEY)).toEqual(payload)
        expect(decryptHistoryPayload(BOB.id, env, TEST_ENCRYPTION_KEY)).toBeNull()
    })

    test("detects ciphertext tampering", () => {
        const env = encryptHistoryPayload(ALICE.id, { query: "secret search" }, TEST_ENCRYPTION_KEY)
        const parts = env.split(".")
        const ct = parts[3]!
        const mid = Math.floor(ct.length / 2)
        const flipped = ct.slice(0, mid) + (ct[mid] === "A" ? "B" : "A") + ct.slice(mid + 1)
        expect(decryptHistoryPayload(ALICE.id, `${parts[0]}.${parts[1]}.${parts[2]}.${flipped}`, TEST_ENCRYPTION_KEY)).toBeNull()
    })
})

describe("SearXNG helpers", () => {
    test("builds full JSON-only search URL with all parameters", () => {
        const url = buildSearxSearchUrl(
            {
                q: "rust async",
                category: "social_media",
                engines: "reddit,lemmy posts",
                pageno: 3,
                time_range: "week",
                language: "en-US",
                safesearch: "1",
                enabled_engines: ["reddit"],
                disabled_engines: ["google"],
                enabled_plugins: ["hash"],
                disabled_plugins: ["calculator"],
                image_proxy: true,
            },
            TEST_SEARXNG_URL,
        )
        expect(url.pathname).toBe("/search")
        expect(url.searchParams.get("q")).toBe("rust async")
        expect(url.searchParams.get("format")).toBe("json")
        expect(url.searchParams.get("categories")).toBe("social media")
        expect(url.searchParams.get("engines")).toBe("reddit,lemmy posts")
        expect(url.searchParams.get("pageno")).toBe("3")
        expect(url.searchParams.get("time_range")).toBe("week")
        expect(url.searchParams.get("language")).toBe("en-US")
        expect(url.searchParams.get("safesearch")).toBe("1")
        expect(url.searchParams.get("enabled_engines")).toBe("reddit")
        expect(url.searchParams.get("disabled_engines")).toBe("google")
        expect(url.searchParams.get("enabled_plugins")).toBe("hash")
        expect(url.searchParams.get("disabled_plugins")).toBe("calculator")
        expect(url.searchParams.get("image_proxy")).toBe("1")
    })

    test("validates http/https URLs only", () => {
        expect(isAllowedHttpUrl("https://example.com/a.png")).toBe(true)
        expect(isAllowedHttpUrl("http://example.com")).toBe(true)
        expect(isAllowedHttpUrl("javascript:alert(1)")).toBe(false)
        expect(isAllowedHttpUrl("file:///etc/passwd")).toBe(false)
    })
})

describe("Authentication enforcement", () => {
    test("rejects unauthenticated calls on every /kiroshi/* route", async () => {
        const checks = [
            ["/kiroshi/search?q=test", "GET"],
            ["/kiroshi/search", "POST"],
            ["/kiroshi/suggestions?q=test", "GET"],
            ["/kiroshi/config", "GET"],
            ["/kiroshi/image-proxy?url=https://example.com/a.png", "GET"],
            ["/kiroshi/history", "GET"],
            ["/kiroshi/history/click", "POST"],
            ["/kiroshi/history", "DELETE"],
            ["/kiroshi/history/abc", "DELETE"],
            ["/kiroshi/settings", "GET"],
            ["/kiroshi/settings", "PATCH"],
        ] as const

        for (const [path, method] of checks) {
            const res = await handleRequest(testApp, path, {
                method,
                body:
                    method === "POST"
                        ? path.includes("click")
                            ? { url: "https://example.com", title: "Ex" }
                            : { q: "test" }
                        : method === "PATCH"
                          ? { historyEnabled: false }
                          : undefined,
            })
            expect(res.status).toBe(401)
        }
    })
})

describe("Kiroshi search, suggestions, config, and image proxy", () => {
    test("GET /kiroshi/search hits SearXNG live (no search cache), applies defaults, and records page 1 history", async () => {
        await handleRequest(testApp, "/kiroshi/settings", {
            method: "PATCH",
            headers: authHeaders(TOKEN_ALICE),
            body: {
                defaultLanguage: "fr-FR",
                defaultSafeSearch: "2",
                imageProxyEnabled: true,
                disabledEngines: ["bing"],
            },
        })

        const requestedUrls: string[] = []
        globalThis.fetch = (async (input: string | URL | Request) => {
            requestedUrls.push(String(input))
            return new Response(
                JSON.stringify({
                    query: "bun",
                    number_of_results: 1,
                    results: [{ title: "Bun", url: "https://bun.sh", content: "Fast runtime", engines: ["google"] }],
                    suggestions: ["bun docs"],
                    answers: ["Bun is a JS runtime"],
                    infoboxes: [],
                    corrections: [],
                }),
                { status: 200, headers: { "content-type": "application/json" } },
            )
        }) as unknown as typeof fetch

        const res1 = await handleRequest(testApp, "/kiroshi/search?q=bun", { headers: authHeaders(TOKEN_ALICE) })
        const res2 = await handleRequest(testApp, "/kiroshi/search?q=bun&pageno=2", { headers: authHeaders(TOKEN_ALICE) })
        expect(res1.status).toBe(200)
        expect(res2.status).toBe(200)
        expect(requestedUrls.length).toBe(2)

        const firstUrl = new URL(requestedUrls[0]!)
        expect(firstUrl.searchParams.get("language")).toBe("fr-FR")
        expect(firstUrl.searchParams.get("safesearch")).toBe("2")
        expect(firstUrl.searchParams.get("image_proxy")).toBe("1")
        expect(firstUrl.searchParams.get("disabled_engines")).toBe("bing")

        await Bun.sleep(10)
        const historyRes = await handleRequest(testApp, "/kiroshi/history", { headers: authHeaders(TOKEN_ALICE) })
        const histData = (await historyRes.json()) as { history: Array<{ type: string; query: string }> }
        expect(histData.history.length).toBe(1)
        expect(histData.history[0]?.query).toBe("bun")
        expect(mockRedisStore.size).toBe(0)
    })

    test("POST /kiroshi/search works and respects isPrivate=true", async () => {
        globalThis.fetch = (async () =>
            new Response(JSON.stringify({ query: "secret", results: [] }), {
                status: 200,
                headers: { "content-type": "application/json" },
            })) as unknown as typeof fetch

        const res = await handleRequest(testApp, "/kiroshi/search", {
            method: "POST",
            headers: authHeaders(TOKEN_ALICE),
            body: { q: "secret", isPrivate: true },
        })
        expect(res.status).toBe(200)
        await Bun.sleep(10)
        expect((await mockDb.search_history.all()).length).toBe(0)
    })

    test("GET /kiroshi/suggestions caches in Redis and supports opensearch format", async () => {
        let calls = 0
        globalThis.fetch = (async () => {
            calls++
            return new Response(JSON.stringify(["bu", ["bun", "bun docs"]]), {
                status: 200,
                headers: { "content-type": "application/json" },
            })
        }) as unknown as typeof fetch

        const r1 = await handleRequest(testApp, "/kiroshi/suggestions?q=bu", { headers: authHeaders(TOKEN_ALICE) })
        const r2 = await handleRequest(testApp, "/kiroshi/suggestions?q=bu&format=opensearch", { headers: authHeaders(TOKEN_ALICE) })
        expect(await r1.json()).toEqual({ suggestions: ["bun", "bun docs"] })
        expect(await r2.json()).toEqual(["bu", ["bun", "bun docs"]])
        expect(calls).toBe(1)
    })

    test("GET /kiroshi/config caches in Redis", async () => {
        let calls = 0
        globalThis.fetch = (async () => {
            calls++
            return new Response(JSON.stringify({ instance_name: "Kiroshi Search", engines: [{ name: "google" }] }), {
                status: 200,
                headers: { "content-type": "application/json" },
            })
        }) as unknown as typeof fetch

        const r1 = await handleRequest(testApp, "/kiroshi/config", { headers: authHeaders(TOKEN_ALICE) })
        const r2 = await handleRequest(testApp, "/kiroshi/config", { headers: authHeaders(TOKEN_ALICE) })
        expect(r1.status).toBe(200)
        expect(r2.status).toBe(200)
        expect(calls).toBe(1)
    })

    test("GET /kiroshi/image-proxy validates URL and returns image bytes", async () => {
        const bad = await handleRequest(testApp, "/kiroshi/image-proxy?url=javascript:alert(1)", {
            headers: authHeaders(TOKEN_ALICE),
        })
        expect(bad.status).toBe(400)

        globalThis.fetch = (async () =>
            new Response(new Uint8Array([137, 80, 78, 71]), {
                status: 200,
                headers: { "content-type": "image/png" },
            })) as unknown as typeof fetch

        const ok = await handleRequest(testApp, "/kiroshi/image-proxy?url=https://example.com/a.png", {
            headers: authHeaders(TOKEN_ALICE),
        })
        expect(ok.status).toBe(200)
        expect(ok.headers.get("content-type")).toBe("image/png")
    })
})

describe("Kiroshi history & settings", () => {
    test("click tracking encrypts at rest, isolates users, filters 30-day window, and supports delete/clear", async () => {
        const clickRes = await handleRequest(testApp, "/kiroshi/history/click", {
            method: "POST",
            headers: authHeaders(TOKEN_ALICE),
            body: {
                url: "https://example.com/photo",
                title: "Nice Photo",
                category: "images",
                thumbnail: "https://example.com/thumb.jpg",
                query: "sunset",
            },
        })
        expect(clickRes.status).toBe(200)
        const { id } = (await clickRes.json()) as { id: string }
        expect(id.length).toBeGreaterThan(0)

        // Add expired record (31 days old)
        await mockDb.search_history.create({
            id: "expired-1",
            userId: ALICE.id,
            type: "query",
            category: "general",
            encryptedPayload: encryptHistoryPayload(ALICE.id, { query: "old query" }, TEST_ENCRYPTION_KEY),
            createdAt: new Date(Date.now() - 31 * 24 * 60 * 60 * 1000),
        })

        // Bob cannot see or delete Alice's record
        const bobHist = (await (await handleRequest(testApp, "/kiroshi/history", { headers: authHeaders(TOKEN_BOB) })).json()) as { history: unknown[] }
        expect(bobHist.history.length).toBe(0)
        const bobDel = await handleRequest(testApp, `/kiroshi/history/${id}`, {
            method: "DELETE",
            headers: authHeaders(TOKEN_BOB),
        })
        expect(bobDel.status).toBe(404)

        // Alice sees only the recent record, not the expired one
        const aliceHist = (await (await handleRequest(testApp, "/kiroshi/history", { headers: authHeaders(TOKEN_ALICE) })).json()) as {
            history: Array<{ id: string; title?: string; url?: string }>
        }
        expect(aliceHist.history.length).toBe(1)
        expect(aliceHist.history[0]?.title).toBe("Nice Photo")
        expect(aliceHist.history[0]?.url).toBe("https://example.com/photo")

        // Clear all history
        const clearRes = await handleRequest(testApp, "/kiroshi/history", {
            method: "DELETE",
            headers: authHeaders(TOKEN_ALICE),
        })
        expect(clearRes.status).toBe(200)
        const afterClear = (await (await handleRequest(testApp, "/kiroshi/history", { headers: authHeaders(TOKEN_ALICE) })).json()) as { history: unknown[] }
        expect(afterClear.history.length).toBe(0)
    })

    test("disabling history prevents recording clicks", async () => {
        await handleRequest(testApp, "/kiroshi/settings", {
            method: "PATCH",
            headers: authHeaders(TOKEN_ALICE),
            body: { historyEnabled: false },
        })
        const res = await handleRequest(testApp, "/kiroshi/history/click", {
            method: "POST",
            headers: authHeaders(TOKEN_ALICE),
            body: { url: "https://example.com", title: "Example" },
        })
        expect(await res.json()).toEqual({ success: true, id: "" })
    })
})
