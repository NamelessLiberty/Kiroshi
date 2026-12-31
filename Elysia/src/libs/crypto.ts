import { createCipheriv, createDecipheriv, hkdfSync, randomBytes } from "node:crypto"
import { env } from "../env.ts"

const ENVELOPE_VERSION = "v1"
const HKDF_INFO = Buffer.from("kiroshi:history:v1", "utf8")
const IV_BYTES = 12
const KEY_BYTES = 32
const AUTH_TAG_BYTES = 16

export interface EncryptedHistoryPayload {
    query?: string
    url?: string
    title?: string
    thumbnail?: string
}

function resolveMasterKey(overrideKey?: string): Buffer {
    const raw = (overrideKey ?? env.ENCRYPTION_KEY ?? "").trim()
    if (!raw) {
        throw new Error("Missing ENCRYPTION_KEY for Kiroshi history encryption")
    }
    if (/^[0-9a-fA-F]{64}$/.test(raw)) {
        return Buffer.from(raw, "hex")
    }
    return Buffer.from(raw, "utf8")
}

function deriveUserKey(userId: string, overrideMasterKey?: string): Buffer {
    const ikm = resolveMasterKey(overrideMasterKey)
    const salt = Buffer.from(userId, "utf8")
    const derived = hkdfSync("sha256", ikm, salt, HKDF_INFO, KEY_BYTES)
    return Buffer.from(derived)
}

/**
 * Encrypts a Kiroshi history record payload (query, URL, title, thumbnail)
 * with AES-256-GCM using a per-user HKDF-derived key and AAD bound to `userId`.
 */
export function encryptHistoryPayload(
    userId: string,
    payload: EncryptedHistoryPayload,
    overrideMasterKey?: string,
): string {
    const key = deriveUserKey(userId, overrideMasterKey)
    const iv = randomBytes(IV_BYTES)
    const cipher = createCipheriv("aes-256-gcm", key, iv, {
        authTagLength: AUTH_TAG_BYTES,
    })
    cipher.setAAD(Buffer.from(userId, "utf8"))

    const plaintext = Buffer.from(JSON.stringify(payload), "utf8")
    const ciphertext = Buffer.concat([cipher.update(plaintext), cipher.final()])
    const tag = cipher.getAuthTag()

    return `${ENVELOPE_VERSION}.${iv.toString("base64url")}.${tag.toString("base64url")}.${ciphertext.toString("base64url")}`
}

/**
 * Decrypts and authenticates a Kiroshi history envelope for `userId`.
 * Returns `null` if malformed, tampered, or bound to a different user.
 */
export function decryptHistoryPayload(
    userId: string,
    envelope: string,
    overrideMasterKey?: string,
): EncryptedHistoryPayload | null {
    if (!envelope) return null
    const parts = envelope.split(".")
    if (parts.length !== 4 || parts[0] !== ENVELOPE_VERSION) return null

    try {
        const iv = Buffer.from(parts[1]!, "base64url")
        const tag = Buffer.from(parts[2]!, "base64url")
        const ciphertext = Buffer.from(parts[3]!, "base64url")
        if (iv.length !== IV_BYTES || tag.length !== AUTH_TAG_BYTES) return null

        const key = deriveUserKey(userId, overrideMasterKey)
        const decipher = createDecipheriv("aes-256-gcm", key, iv, {
            authTagLength: AUTH_TAG_BYTES,
        })
        decipher.setAAD(Buffer.from(userId, "utf8"))
        decipher.setAuthTag(tag)

        const plaintext = Buffer.concat([decipher.update(ciphertext), decipher.final()])
        const parsed = JSON.parse(plaintext.toString("utf8")) as unknown
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null
        return parsed as EncryptedHistoryPayload
    } catch {
        return null
    }
}
