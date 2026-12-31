import {
    buildRbacModelSchemas,
    syncAppRoles as syncRolesToEleuthia,
    type PermissionDefinition,
    type RoleDefinition,
} from "@namelessliberty/shared/session"
import { defaultsConfig } from "./config/defaults.ts"
import { discovery } from "./discovery.ts"
import { logger } from "./logger.ts"

const rbacLogger = logger.getChild("rbac")

export const APP_PERMISSIONS: PermissionDefinition[] = [
    {
        id: `${defaultsConfig.id}.search.read`,
        description: `Perform web searches and fetch suggestions in ${defaultsConfig.name}`,
    },
    {
        id: `${defaultsConfig.id}.history.read`,
        description: `View search and activity history in ${defaultsConfig.name}`,
    },
    {
        id: `${defaultsConfig.id}.history.write`,
        description: `Record and clear search history in ${defaultsConfig.name}`,
    },
    {
        id: `${defaultsConfig.id}.settings.write`,
        description: `Update search preferences in ${defaultsConfig.name}`,
    },
]

export const APP_ROLES: RoleDefinition[] = [
    {
        id: `${defaultsConfig.name}-user`,
        appId: defaultsConfig.id,
        description: "Standard user access",
        permissions: [
            `${defaultsConfig.id}.search.read`,
            `${defaultsConfig.id}.history.read`,
            `${defaultsConfig.id}.history.write`,
            `${defaultsConfig.id}.settings.write`,
        ],
    },
    {
        id: `${defaultsConfig.name}-admin`,
        appId: defaultsConfig.id,
        description: "App administrator",
        permissions: [`${defaultsConfig.id}.*`],
    },
]

export const appRbacModels = buildRbacModelSchemas({
    prefix: defaultsConfig.name,
    permissions: APP_PERMISSIONS,
    roles: APP_ROLES,
})

/**
 * Syncs this app's role definitions to Eleuthia on startup via HMAC-signed peer RPC.
 */
export async function syncAppRoles(delaysMs?: readonly number[]): Promise<void> {
    await syncRolesToEleuthia({
        appId: defaultsConfig.id,
        roles: APP_ROLES,
        appClient: discovery.appClient,
        logger: rbacLogger,
        delaysMs,
    })
}
