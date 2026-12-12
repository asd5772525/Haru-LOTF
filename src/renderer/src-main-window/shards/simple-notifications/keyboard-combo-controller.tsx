import HaruBrandSpan from '@renderer-shared/components/HaruBrandSpan.vue'
import { useKeyboardCombo } from '@renderer-shared/composables/useKeyboardCombo'
import { useMessage } from 'naive-ui'

export function watchSpecialKeyboardCombo() {
  const message = useMessage()

  useKeyboardCombo('HARU', {
    onFinish: () => {
      message.success(() => <HaruBrandSpan bold />)
    },
    requireSameEl: true,
    caseSensitive: false,
    timeout: 250
  })
}
