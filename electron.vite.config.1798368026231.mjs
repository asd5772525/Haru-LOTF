// electron.vite.config.ts
import yaml from "@modyfi/vite-plugin-yaml";
import tailwindcss from "@tailwindcss/vite";
import vue from "@vitejs/plugin-vue";
import vueJsx from "@vitejs/plugin-vue-jsx";
import { defineConfig, swcPlugin } from "electron-vite";
import { resolve } from "path";
import vueDevTools from "vite-plugin-vue-devtools";
var __electron_vite_injected_dirname = "/workspace/work/haru";
var minify = !process.env.HARU_NOMINIFY && process.env.NODE_ENV === "production";
var MAIN_EXTERNALS = [
  "electron",
  "typeorm",
  "better-sqlite3",
  /^league-akari-native-win32(?:\/.*)?$/
];
var LC_CUSTOM_TAGS = /* @__PURE__ */ new Set([
  "mainText",
  "stats",
  "active",
  "passive",
  "attention",
  "rarityMythic",
  "rarityLegendary",
  "rarityGeneric",
  "keywordStealth",
  // 隐形
  "scaleArmor",
  "scaleMR",
  "scaleAD",
  "scaleAP",
  "feSteal",
  // 物理吸血
  "flavorText",
  // 小字彩蛋
  "rules",
  "status",
  "speed",
  "shield",
  "heang",
  // 似乎是和治疗相关的，回复生命值
  "scaleMana",
  "scalemana",
  // 不知道为什么有小写的，虽然在 HTML 中都会看作小写
  "magicDamage",
  "trueDamage",
  "physicalDamage",
  "ornnBonus",
  "buffedStat",
  "nerfedStat",
  "keywordMajor"
  // 关键词护卫
]);
var electron_vite_config_default = defineConfig({
  main: {
    plugins: [swcPlugin(), yaml()],
    // Vite 8 uses Oxc for its default transform. Keep SWC as the sole transform for
    // legacy decorators and emitDecoratorMetadata until swcPlugin disables Oxc itself.
    oxc: false,
    build: {
      minify,
      rollupOptions: {
        external: MAIN_EXTERNALS
      }
    },
    resolve: {
      alias: {
        "@shared": resolve("src/shared"),
        "@main": resolve("src/main"),
        "@resources": resolve("resources")
      }
    }
  },
  preload: {
    plugins: [swcPlugin()],
    oxc: false,
    build: {
      minify,
      // 1.6.60：渲染进程开启 sandbox 后，preload 只能 require('electron')，
      // 所以 @electron-toolkit/preload 等依赖要打进 preload 包里，不能外部化
      externalizeDeps: false,
      rollupOptions: {
        external: ["electron"]
      }
    },
    resolve: {
      alias: {
        "@shared": resolve("src/shared"),
        "@renderer-shared": resolve("src/renderer-shared")
      }
    }
  },
  renderer: {
    resolve: {
      alias: {
        "@main-window": resolve("src/renderer/src-main-window"),
        "@aux-window": resolve("src/renderer/src-aux-window"),
        "@ongoing-game-window": resolve("src/renderer/src-ongoing-game-window"),
        "@cd-timer-window": resolve("src/renderer/src-cd-timer-window"),
        "@game-hint-window": resolve("src/renderer/src-game-hint-window"),
        "@shared": resolve("src/shared"),
        "@renderer-shared": resolve("src/renderer-shared")
      }
    },
    plugins: [
      yaml(),
      vue({
        template: { compilerOptions: { isCustomElement: (tag) => LC_CUSTOM_TAGS.has(tag) } }
      }),
      tailwindcss(),
      vueDevTools(),
      vueJsx({
        tsTransform: "built-in",
        babelPlugins: [["@babel/plugin-syntax-decorators", { legacy: true }]]
      })
    ],
    build: {
      minify,
      rollupOptions: {
        input: {
          mainWindow: resolve(__electron_vite_injected_dirname, "src/renderer/main-window.html"),
          auxWindow: resolve(__electron_vite_injected_dirname, "src/renderer/aux-window.html"),
          ongoingGameWindow: resolve(__electron_vite_injected_dirname, "src/renderer/ongoing-game-window.html"),
          cdTimerWindow: resolve(__electron_vite_injected_dirname, "src/renderer/cd-timer-window.html"),
          tftOverlayWindow: resolve(__electron_vite_injected_dirname, "src/renderer/tft-overlay-window.html"),
          gameHintWindow: resolve(__electron_vite_injected_dirname, "src/renderer/game-hint-window.html")
        }
      }
    }
  }
});
export {
  electron_vite_config_default as default
};
