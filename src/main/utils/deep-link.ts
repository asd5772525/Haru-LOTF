import { is } from '@electron-toolkit/utils'

export const DEEP_LINK_PROTOCOL = is.dev ? 'haru-lotf-dev' : 'haru-lotf'

export const DEEP_LINK_PROTOCOL_PROD = 'haru-lotf'

export const DEEP_LINK_PROTOCOL_DEV = 'haru-lotf-dev'
