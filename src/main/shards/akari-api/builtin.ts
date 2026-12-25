import {
  AkariAutoSelectGroupsConfig,
  AkariLeagueServersConfig,
  AkariSupportedQueuesConfig
} from '@shared/shards/akari-api'

export const BUILTIN_SGP_LEAGUE_SERVERS_CONFIG: AkariLeagueServersConfig = {
  updatedAt: '2026-07-18T04:00:00.000Z',
  servers: {
    TENCENT_HN1: {
      matchHistory: 'https://hn1-k8s-sgp.lol.qq.com:21019',
      common: 'https://hn1-k8s-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_HN10: {
      matchHistory: 'https://hn10-k8s-sgp.lol.qq.com:21019',
      common: 'https://hn10-k8s-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_TJ100: {
      matchHistory: 'https://tj100-sgp.lol.qq.com:21019',
      common: 'https://tj100-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_TJ101: {
      matchHistory: 'https://tj101-sgp.lol.qq.com:21019',
      common: 'https://tj101-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_NJ100: {
      matchHistory: 'https://nj100-sgp.lol.qq.com:21019',
      common: 'https://nj100-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_GZ100: {
      matchHistory: 'https://gz100-sgp.lol.qq.com:21019',
      common: 'https://gz100-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_CQ100: {
      matchHistory: 'https://cq100-sgp.lol.qq.com:21019',
      common: 'https://cq100-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_BGP2: {
      matchHistory: 'https://bgp2-k8s-sgp.lol.qq.com:21019',
      common: 'https://bgp2-k8s-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_PBE: {
      matchHistory: 'https://pbe-sgp.lol.qq.com:21019',
      common: 'https://pbe-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TENCENT_PREPBE: {
      matchHistory: 'https://prepbe-sgp.lol.qq.com:21019',
      common: 'https://prepbe-sgp.lol.qq.com:21019',
      isTencent: true
    },
    TW2: {
      common: 'https://tw2-red.lol.sgp.pvp.net',
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      isTencent: false
    },
    SG2: {
      common: 'https://sg2-red.lol.sgp.pvp.net',
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      isTencent: false
    },
    PH2: {
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      common: 'https://ph2-red.lol.sgp.pvp.net',
      isTencent: false
    },
    VN2: {
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      common: 'https://vn2-red.lol.sgp.pvp.net',
      isTencent: false
    },
    PBE: {
      matchHistory: 'https://usw2-red.pp.sgp.pvp.net',
      common: 'https://pbe-red.lol.sgp.pvp.net',
      isTencent: false,
      regionPathParam: 'PBE1'
    },
    EUW: {
      matchHistory: 'https://euc1-red.pp.sgp.pvp.net',
      common: 'https://euw-red.lol.sgp.pvp.net',
      isTencent: false,
      regionPathParam: 'EUW1'
    },
    JP: {
      matchHistory: 'https://apne1-red.pp.sgp.pvp.net',
      common: 'https://jp-red.lol.sgp.pvp.net',
      isTencent: false,
      regionPathParam: 'JP1'
    },
    RU: {
      matchHistory: 'https://euc1-red.pp.sgp.pvp.net',
      common: 'https://ru-red.lol.sgp.pvp.net',
      isTencent: false
    },
    BR1: {
      matchHistory: 'https://usw2-red.pp.sgp.pvp.net',
      common: 'https://br-red.lol.sgp.pvp.net',
      isTencent: false
    },
    OC1: {
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      common: 'https://oce-red.lol.sgp.pvp.net',
      isTencent: false
    },
    TR1: {
      matchHistory: 'https://euc1-red.pp.sgp.pvp.net',
      common: 'https://tr-red.lol.sgp.pvp.net',
      isTencent: false
    },
    LA1: {
      matchHistory: 'https://usw2-red.pp.sgp.pvp.net',
      common: 'https://lan-red.lol.sgp.pvp.net',
      isTencent: false
    },
    LA2: {
      matchHistory: 'https://usw2-red.pp.sgp.pvp.net',
      common: 'https://las-red.lol.sgp.pvp.net',
      isTencent: false
    },
    NA1: {
      matchHistory: 'https://usw2-red.pp.sgp.pvp.net',
      common: 'https://na-red.lol.sgp.pvp.net',
      isTencent: false
    },
    TH2: {
      matchHistory: 'https://apse1-red.pp.sgp.pvp.net',
      common: 'https://th2-red.lol.sgp.pvp.net',
      isTencent: false
    },
    KR: {
      matchHistory: 'https://apne1-red.pp.sgp.pvp.net',
      common: 'https://kr-red.lol.sgp.pvp.net',
      isTencent: false
    }
  },
  // 1.6.60：只保留简体中文服务器名
  serverNames: {
    'zh-CN': {
      TENCENT_HN1: '艾欧尼亚',
      TENCENT_HN10: '黑色玫瑰',
      TENCENT_TJ100: '联盟四区',
      TENCENT_TJ101: '联盟五区',
      TENCENT_NJ100: '联盟一区',
      TENCENT_GZ100: '联盟二区',
      TENCENT_CQ100: '联盟三区',
      TENCENT_BGP2: '峡谷之巅',
      TENCENT_PBE: 'PBE (腾讯)',
      TENCENT_PREPBE: 'PREPBE (腾讯)',
      TW2: '台湾',
      SG2: '新加坡',
      PH2: '菲律宾',
      VN2: '越南',
      PBE: 'PBE',
      EUW: 'EUW',
      JP: '日本',
      RU: '俄罗斯',
      BR1: '巴西',
      OC1: '大洋洲',
      TR1: '土耳其',
      LA1: '拉丁美洲北部',
      LA2: '拉丁美洲南部',
      NA1: '北美',
      TH2: '泰国',
      KR: '韩国'
    }
  }
}

export const BUILTIN_SUPPORTED_QUEUES: AkariSupportedQueuesConfig = {
  updatedAt: '2026-07-18T04:00:00.000Z',
  queues: [
    420, 440, 430, 450, 480, 1700, 1750, 490, 1900, 900, 2300, 2400, 4210, 4220, 4240, 4250, 4260
  ]
}

export const BUILTIN_AUTO_SELECT_GROUPS: AkariAutoSelectGroupsConfig = {
  updatedAt: '2026-07-18T04:00:00.000Z',
  groups: [
    {
      groupId: 'ranked',
      name: { 'zh-CN': '排位模式' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Classic_SRU/img/game-select-icon-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'CLASSIC',
          queueTypes: ['RANKED_SOLO_5x5', 'RANKED_FLEX_SR']
        }
      ],
      positions: ['top', 'jungle', 'middle', 'bottom', 'utility'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'normal',
      name: { 'zh-CN': '普通模式' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Classic_SRU/img/game-select-icon-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'CLASSIC',
          queueTypes: ['NORMAL']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'aram',
      name: { 'zh-CN': '大乱斗类' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/ARAM/img/game-select-icon-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'ARAM',
          queueTypes: ['*']
        },
        {
          gameMode: 'KIWI',
          queueTypes: ['*']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'cherry',
      name: { 'zh-CN': '斗魂竞技场' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Cherry/img/game-select-icon-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'CHERRY',
          queueTypes: ['*']
        }
      ],
      positions: ['default'],
      additionalPicks: [-3],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'urf',
      name: { 'zh-CN': '无限火力' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Shared/img/icon-rgm-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'URF',
          queueTypes: ['*']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'oneforall',
      name: { 'zh-CN': '克隆模式' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Shared/img/icon-rgm-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'ONEFORALL',
          queueTypes: ['*']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'ultbook',
      name: { 'zh-CN': '终极魔典' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Shared/img/icon-rgm-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'ULTBOOK',
          queueTypes: ['*']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'bot',
      name: { 'zh-CN': '人机模式' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Classic_SRU/img/game-select-icon-hover.png',
      isCustom: false,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'SWIFTPLAY',
          queueTypes: ['RIOTSCRIPT_BOT']
        }
      ],
      positions: ['default'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    },
    {
      groupId: 'custom',
      name: { 'zh-CN': '自定义对局' },
      iconPath:
        '/lol-game-data/assets/content/src/LeagueClient/GameModeAssets/Classic_SRU/img/game-select-icon-hover.png',
      isCustom: true,
      supportedSgpServers: ['*'],
      targetGameModes: [
        {
          gameMode: 'CLASSIC',
          queueTypes: ['NORMAL']
        },
        {
          gameMode: 'PRACTICETOOL',
          queueTypes: ['NORMAL']
        }
      ],
      positions: ['top', 'jungle', 'middle', 'bottom', 'utility'],
      additionalPicks: [],
      additionalBans: [],
      excludedPicks: [-1],
      excludedBans: []
    }
  ]
}
