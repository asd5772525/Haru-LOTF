import { createDefaultOngoingGamePanelPlayerCardTagSettings } from '@shared/shards/ongoing-game'
import { describe, expect, it } from 'vitest'

import {
  championRunesV2PresetSchema,
  summonerSpellsPresetSchema
} from '../auto-champ-config/setting-schemas'
import {
  autoSelectBanConfigSchema,
  autoSelectPickConfigSchema
} from '../auto-select/setting-schemas'
import { ongoingGamePlayerCardTagsSchema } from '../ongoing-game/setting-schemas'

describe('registered complex setting schemas', () => {
  it.each([
    ['auto champion runes', championRunesV2PresetSchema, {}],
    ['auto champion spells', summonerSpellsPresetSchema, {}],
    ['auto select pick config', autoSelectPickConfigSchema, {}],
    ['auto select ban config', autoSelectBanConfigSchema, {}],
    [
      'ongoing game player card tags',
      ongoingGamePlayerCardTagsSchema,
      createDefaultOngoingGamePanelPlayerCardTagSettings()
    ]
  ])('accepts the %s default', (_name, schema, value) => {
    expect(schema.safeParse(value).success).toBe(true)
  })

  it('preserves extra player card tag keys', () => {
    const value = {
      ...createDefaultOngoingGamePanelPlayerCardTagSettings(),
      futureTag: { enabled: true }
    }

    expect(ongoingGamePlayerCardTagsSchema.parse(value)).toEqual(value)
  })
})
