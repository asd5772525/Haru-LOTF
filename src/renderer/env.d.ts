/// <reference types="vite/client" />

declare module '*.vue' {
  import type { DefineComponent } from 'vue'
  // eslint-disable-next-line @typescript-eslint/no-explicit-any, @typescript-eslint/ban-types
  const component: DefineComponent<{}, {}, any>
  export default component
}

/** 1.6.82：?no-inline = 小图也输出成文件（不内联成 base64 进 JS） */
declare module '*?no-inline' {
  const src: string
  export default src
}
