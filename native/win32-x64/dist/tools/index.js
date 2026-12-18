"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.AkariNativeTools = void 0;
const addon_binding_1 = require("../addon-binding");
const TFT_WINDOW_FUNCTIONS = [
    'findTftWindow',
    'verifyTftWindow',
    'grabTftRegion',
    'clickTftWindow'
];
const addon = new addon_binding_1.NativeAddonBinding('tools', () => require('../../addons/akari-tools-win64.node'));
class AkariNativeTools {
    load() {
        addon.load();
    }
    isLoaded() {
        return addon.isLoaded();
    }
    fixWindowMethodA(clientZoom, config) {
        return addon.get().fixWindowMethodA(clientZoom, config);
    }
    isElevated() {
        return addon.get().isElevated();
    }
    getLeagueClientWindowPlacementInfo() {
        return addon.get().getLeagueClientWindowPlacementInfo();
    }
    getCommandLine1(pid) {
        return addon.get().getCommandLine1(pid);
    }
    getPidsByName(processName) {
        return addon.get().getPidsByName(processName);
    }
    terminateProcess(pid) {
        return addon.get().terminateProcess(pid);
    }
    isProcessForeground(pid) {
        return addon.get().isProcessForeground(pid);
    }
    isProcessRunning(pid) {
        return addon.get().isProcessRunning(pid);
    }
    /**
     * 云顶窗口函数（1.6.43）是否可用：addon 已加载且四个函数都在。
     * 旧的预编译 akari-tools-win64.node 没有这些函数，调用方据此关闭「画面点击兜底」。
     */
    hasTftWindowApi() {
        if (!addon.isLoaded()) {
            return false;
        }
        const binding = addon.get();
        return TFT_WINDOW_FUNCTIONS.every((name) => typeof binding[name] === 'function');
    }
    /** 可用时返回云顶窗口函数，否则 null */
    getTftWindowApi() {
        if (!this.hasTftWindowApi()) {
            return null;
        }
        const binding = addon.get();
        return {
            findTftWindow: (names) => binding.findTftWindow(names),
            verifyTftWindow: (hwnd, pid, rect) => binding.verifyTftWindow(hwnd, pid, rect),
            grabTftRegion: (options) => binding.grabTftRegion(options),
            clickTftWindow: (options) => binding.clickTftWindow(options)
        };
    }
}
exports.AkariNativeTools = AkariNativeTools;
const tools = new AkariNativeTools();
exports.default = tools;
