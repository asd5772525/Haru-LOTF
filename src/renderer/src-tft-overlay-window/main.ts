import 'reflect-metadata'

import { createPinia } from 'pinia'
import { createApp } from 'vue'

import App from './App.vue'
import { manager } from './shards'

try {
  const app = createApp(App).use(createPinia()).use(manager)
  await manager.setup()
  app.mount('#app')
} catch (error) {
  console.error('Haru-LOTF 小窗无法加载：', error)
}
