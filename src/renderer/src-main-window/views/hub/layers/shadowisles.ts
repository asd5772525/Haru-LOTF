// 1.6.82：shadowisles 分层素材（只有切到这个城邦时才加载这个文件）
export default import.meta.glob('../../../assets/hub/layer/shadowisles/**/*.webp', {
  eager: true,
  import: 'default',
  query: '?no-inline'
}) as Record<string, string>
