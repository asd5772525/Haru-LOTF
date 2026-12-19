import type { ClientInstallationLauncher } from './client-launcher'
import type { ClientInstallationMainContext } from './context'
import type { ClientInstallationDetector } from './installation-detector'

export class ClientInstallationIpcHandlers {
  constructor(
    private readonly _context: ClientInstallationMainContext,
    private readonly _launcher: ClientInstallationLauncher,
    private readonly _detector: ClientInstallationDetector
  ) {}

  register() {
    this._context.ipc.onCall(this._context.namespace, 'launchTencentTcls', async () => {
      await this._launcher.launchTencentTcls()
    })

    this._context.ipc.onCall(this._context.namespace, 'launchWeGame', async () => {
      await this._launcher.launchWeGame()
    })

    this._context.ipc.onCall(this._context.namespace, 'launchWeGameAuto', (_, customPath?: string | null) =>
      this._launcher.launchWeGameAuto(customPath)
    )

    this._context.ipc.onCall(this._context.namespace, 'getLauncherProcesses', () =>
      this._launcher.getLauncherProcesses()
    )

    this._context.ipc.onCall(this._context.namespace, 'resolveWeGamePath', (_, customPath?: string | null) =>
      this._launcher.resolveWeGamePath(customPath)
    )

    // 1.6.46：设置里「重新扫描」——清缓存，全量重扫客户端和 WeGame
    this._context.ipc.onCall(this._context.namespace, 'rescanInstallations', async () => {
      await this._detector.rescan()
      const wegame = await this._launcher.resolveWeGamePath(null, { force: true })
      const s = this._context.state
      return {
        tencentInstallationPath: s.tencentInstallationPath,
        leagueClientCount: s.leagueClientExecutablePaths.length,
        wegame
      }
    })

    this._context.ipc.onCall(this._context.namespace, 'pickWeGamePath', () => this._launcher.pickWeGamePath())

    this._context.ipc.onCall(this._context.namespace, 'launchDefaultRiotClient', async () => {
      await this._launcher.launchDefaultRiotClient()
    })

    this._context.ipc.onCall(this._context.namespace, 'launchWeGameLeagueOfLegends', async () => {
      await this._launcher.launchWeGameLeagueOfLegends()
    })
  }
}
