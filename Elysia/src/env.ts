import { inAotBuild } from "elysia"
import { createBaseEnv, envString, envUrl } from "@namelessliberty/shared/env"
import {
    parseDevPortRange,
    parseSeedsList,
    parseUdpPort,
} from "@namelessliberty/shared/discovery"
import { defaultsConfig } from "./libs/config/defaults.ts"

export const env = createBaseEnv({
    id: defaultsConfig.id,
    elysiaPort: defaultsConfig.elysia.port,
    nextPort: defaultsConfig.next.port,
    discoveryPortRangeParser: parseDevPortRange,
    seedsListParser: parseSeedsList,
    udpPortParser: parseUdpPort,
    skipValidation: inAotBuild(),
    extra: {
        SEARXNG_URL: envUrl({ optional: true }),
        ENCRYPTION_KEY: envString({ optional: true }),
    },
})

export type Env = typeof env
