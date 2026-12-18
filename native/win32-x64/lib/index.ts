import tools from './tools'

export * as input from './input'

export * from './errors'
export { tools }
export type {
  AkariTftWindowBinding,
  TftClickOptions,
  TftClickResult,
  TftFindResult,
  TftGrabOptions,
  TftGrabResult,
  TftNativeFailure,
  TftScreenRect,
  TftWindowFound
} from './bindings'
