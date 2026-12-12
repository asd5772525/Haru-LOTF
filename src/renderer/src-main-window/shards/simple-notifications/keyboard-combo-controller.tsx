import LeagueAkariSpan from '@renderer-shared/components/LeagueAkariSpan.vue'
import { useKeyboardCombo } from '@renderer-shared/composables/useKeyboardCombo'
import { useMessage } from 'naive-ui'

export function watchSpecialKeyboardCombo() {
  const message = useMessage()

  useKeyboardCombo('AKARI', {
    onFinish: () => {
      message.success(() => <LeagueAkariSpan bold />)
    },
    requireSameEl: true,
    caseSensitive: false,
    timeout: 250
  })
}
