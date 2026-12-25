import { z } from 'zod'

import type {
  AkariAutoSelectGroupsConfig,
  AkariLeagueServersConfig,
  AkariRelease,
  AkariSupportedQueuesConfig,
  AkariTftTablesConfig
} from './types'

const ConfigMetadataShape = {
  updatedAt: z.iso.datetime({ offset: true })
}

export const AkariAutoSelectGroupsConfigSchema: z.ZodType<AkariAutoSelectGroupsConfig> = z
  .object({
    ...ConfigMetadataShape,
    groups: z.array(
      z
        .object({
          groupId: z.string(),
          name: z.object({
            // 1.6.60：只保留简体中文名称，旧配置里的 en 字段会被忽略
            'zh-CN': z.string()
          }),
          iconPath: z.string().regex(/^\/lol-game-data\/assets\/.+/),
          isCustom: z.boolean(),
          supportedSgpServers: z.array(z.string()).min(1),
          targetGameModes: z.array(
            z
              .object({
                gameMode: z.string(),
                queueTypes: z.array(z.string())
              })
              .passthrough()
          ),
          positions: z.array(z.string()),
          additionalPicks: z.array(z.number()),
          additionalBans: z.array(z.number()),
          excludedPicks: z.array(z.number()),
          excludedBans: z.array(z.number())
        })
        .passthrough()
    )
  })
  .passthrough()

export const AkariLeagueServersConfigSchema: z.ZodType<AkariLeagueServersConfig> = z
  .object({
    ...ConfigMetadataShape,
    servers: z.record(
      z.string(),
      z
        .object({
          matchHistory: z.string(),
          common: z.string(),
          isTencent: z.boolean(),
          regionPathParam: z.string().optional()
        })
        .passthrough()
    ),
    serverNames: z.record(z.string(), z.record(z.string(), z.string()))
  })
  .passthrough()

export const AkariSupportedQueuesConfigSchema: z.ZodType<AkariSupportedQueuesConfig> = z
  .object({
    ...ConfigMetadataShape,
    queues: z.array(z.number())
  })
  .passthrough()

const PercentSchema = z.number().min(0).max(100)
const ShopOddsRowSchema = z
  .tuple([PercentSchema, PercentSchema, PercentSchema, PercentSchema, PercentSchema])
  .refine((row) => Math.abs(row.reduce((a, b) => a + b, 0) - 100) < 0.01, {
    message: 'each shop odds row must sum to 100'
  })
const LevelKeySchema = z.string().regex(/^(?:[1-9]|1[0-1])$/)

export const AkariTftTablesConfigSchema: z.ZodType<AkariTftTablesConfig> = z
  .object({
    ...ConfigMetadataShape,
    patch: z.string().min(1).max(64),
    shopOdds: z.record(LevelKeySchema, ShopOddsRowSchema),
    xpToNext: z.record(LevelKeySchema, z.number().int().positive())
  })
  .passthrough()

export const AkariReleaseSchema: z.ZodType<AkariRelease> = z
  .object({
    version: z.string(),
    publishedAt: z.iso.datetime({ offset: true }),
    description: z.string(),
    artifacts: z.array(
      z
        .object({
          platform: z.string(),
          arch: z.string(),
          fileName: z.string(),
          size: z.number(),
          contentType: z.string(),
          sha256: z.string().nullable(),
          downloadUrl: z.url()
        })
        .passthrough()
    )
  })
  .passthrough()
