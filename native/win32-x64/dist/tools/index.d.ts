import type { AkariTftWindowBinding, AkariToolsBinding, FixLeagueClientWindowConfig, LeagueClientWindowPlacementInfo, TftClickOptions, TftClickResult, TftFindResult, TftGrabOptions, TftGrabResult, TftNativeFailure, TftScreenRect, TftWindowFound } from '../bindings';
export type { AkariTftWindowBinding, FixLeagueClientWindowConfig, LeagueClientWindowPlacementInfo, TftClickOptions, TftClickResult, TftFindResult, TftGrabOptions, TftGrabResult, TftNativeFailure, TftScreenRect, TftWindowFound };
export declare class AkariNativeTools implements AkariToolsBinding {
    load(): void;
    isLoaded(): boolean;
    fixWindowMethodA(clientZoom: number, config: FixLeagueClientWindowConfig): boolean | null;
    isElevated(): boolean;
    getLeagueClientWindowPlacementInfo(): LeagueClientWindowPlacementInfo | null;
    getCommandLine1(pid: number): string;
    getPidsByName(processName: string): number[];
    terminateProcess(pid: number): boolean;
    isProcessForeground(pid: number): boolean;
    isProcessRunning(pid: number): boolean;
    /**
     * 云顶窗口函数（1.6.43）是否可用：addon 已加载且四个函数都在。
     * 旧的预编译 akari-tools-win64.node 没有这些函数，调用方据此关闭「画面点击兜底」。
     */
    hasTftWindowApi(): boolean;
    /** 可用时返回云顶窗口函数，否则 null */
    getTftWindowApi(): AkariTftWindowBinding | null;
}
declare const tools: AkariNativeTools;
export default tools;
