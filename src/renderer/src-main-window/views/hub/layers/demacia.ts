// 1.6.82：demacia 分层素材（只有切到这个城邦时才加载这个文件）
export default import.meta.glob('../../../assets/hub/layer/demacia/**/*.webp', {
  eager: true,
  import: 'default',
  query: '?no-inline'
}) as Record<string, string>
