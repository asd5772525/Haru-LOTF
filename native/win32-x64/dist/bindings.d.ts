export interface NativeKeyState {
    vkCode: number;
    pressed: boolean;
    scanCode: number;
}
export type NativeKeyEventCallback = (rawEvent: string) => void;
export interface AkariInputBinding {
    install(): void;
    uninstall(): void;
    onKeyEvent(callback: NativeKeyEventCallback): void;
    sendString(text: string): Promise<void>;
    sendKey(virtualKeyCode: number, pressed: boolean): Promise<void>;
    getKeyStates(): NativeKeyState[];
}
export interface FixLeagueClientWindowConfig {
    baseWidth?: number;
    baseHeight?: number;
}
export interface LeagueClientWindowPlacementInfo {
    left: number;
    top: number;
    right: number;
    bottom: number;
    width: number;
    height: number;
    shownState: number;
    isMinimized: boolean;
    isMaximized: boolean;
    isNormal: boolean;
}
export interface TftScreenRect {
    left: number;
    top: number;
    width: number;
    height: number;
}
/** findTftWindow 找到的窗口事实（判断交给 TS 的 tft-window-guard） */
export interface TftWindowFound {
    ok: true;
    hwnd: number;
    pid: number;
    name: string;
    exe: string;
    pathOk: boolean;
    signed: boolean;
    signer: string;
    cls: string;
    owned: boolean;
    visible: boolean;
    cloaked: boolean;
    iconic: boolean;
    foreground: boolean;
    rect: TftScreenRect;
    client: TftScreenRect;
    dpi: number;
    count: number;
}
export interface TftNativeFailure {
    ok: false;
    error: string;
}
export type TftFindResult = TftWindowFound | TftNativeFailure;
export interface TftGrabOptions {
    hwnd: number;
    pid: number;
    mode: 'window' | 'screen';
    /** 找窗口时的窗口范围，用来核对没换没挪 */
    rect: TftScreenRect;
    /** 要截的屏幕区域（物理像素） */
    area: TftScreenRect;
}
export type TftGrabResult = {
    ok: true;
    width: number;
    height: number;
    bgra: Buffer;
} | TftNativeFailure;
export interface TftClickOptions {
    hwnd: number;
    pid: number;
    x: number;
    y: number;
    rect: TftScreenRect;
}
export type TftClickResult = {
    ok: true;
    method: string;
    switchedFocus: boolean;
    restoredFocus: boolean;
    cursorRestored: [number, number];
} | TftNativeFailure;
/** 1.6.43 起的云顶窗口函数；旧的预编译 .node 里没有，所以是可选的 */
export interface AkariTftWindowBinding {
    findTftWindow(processNames: string[]): Promise<TftFindResult>;
    verifyTftWindow(hwnd: number, pid: number, rect: TftScreenRect): boolean;
    grabTftRegion(options: TftGrabOptions): Promise<TftGrabResult>;
    clickTftWindow(options: TftClickOptions): Promise<TftClickResult>;
}
export interface AkariToolsBinding extends Partial<AkariTftWindowBinding> {
    fixWindowMethodA(clientZoom: number, config: FixLeagueClientWindowConfig): boolean | null;
    isElevated(): boolean;
    getLeagueClientWindowPlacementInfo(): LeagueClientWindowPlacementInfo | null;
    getCommandLine1(pid: number): string;
    getPidsByName(processName: string): number[];
    terminateProcess(pid: number): boolean;
    isProcessForeground(pid: number): boolean;
    isProcessRunning(pid: number): boolean;
}
