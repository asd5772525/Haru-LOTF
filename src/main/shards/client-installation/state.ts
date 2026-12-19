import { makeAutoObservable, observable } from 'mobx'

export class ClientInstallationState {
  /**
   * 检测到的已经安装的 LeagueClient
   */
  leagueClientExecutablePaths: string[] = []

  /**
   * 检测英雄联盟的安装位置, 腾讯服务器
   */
  tencentInstallationPath: string | null = null

  tclsExecutablePath: string | null = null

  weGameLauncherExecutablePath: string | null = null

  /**
   * 额外检测 WeGame 的安装情况
   */
  weGameExecutablePath: string | null = null

  /**
   * 获取默认的 RiotClient 的路径
   */
  officialRiotClientExecutablePath: string | null = null

  detectedLiveStreamingClients: string[] = []

  setLeagueClientExecutablePaths(clients: string[]) {
    this.leagueClientExecutablePaths = clients
  }

  setTencentInstallationPath(path: string | null) {
    this.tencentInstallationPath = path
  }

  setWeGameExecutablePath(path: string | null) {
    this.weGameExecutablePath = path
  }

  setOfficialRiotClientExecutablePath(path: string | null) {
    this.officialRiotClientExecutablePath = path
  }

  setTclsExecutablePath(path: string | null) {
    this.tclsExecutablePath = path
  }

  setWeGameLauncherExecutablePath(path: string | null) {
    this.weGameLauncherExecutablePath = path
  }

  /** 1.6.46：重新扫描前清空检测结果 */
  resetDetected() {
    this.leagueClientExecutablePaths = []
    this.tencentInstallationPath = null
    this.tclsExecutablePath = null
    this.weGameLauncherExecutablePath = null
    this.weGameExecutablePath = null
    this.officialRiotClientExecutablePath = null
  }

  setDetectedLiveStreamingClients(clients: string[]) {
    this.detectedLiveStreamingClients = clients
  }

  constructor() {
    makeAutoObservable(this, {
      leagueClientExecutablePaths: observable.struct,
      detectedLiveStreamingClients: observable.struct
    })
  }
}
