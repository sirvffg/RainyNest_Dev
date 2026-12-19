// src/index.ts — __SLUG__ 插件入口
import type { PluginContext, ExtensionHandlers } from '@rainynest/plugin-types';

function escapeHtml(value: string) {
  return value.replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!
  );
}

export default function createPlugin(ctx: PluginContext): ExtensionHandlers {
  ctx.logger.info('__SLUG__ 已加载，版本', ctx.version);

  // 页面小组件示例：注册 <rn-<插件slug>-hello />，可在自定义 HTML 页面与主题模板里使用
  // 标签必须以 rn- 开头；与内置组件同名时不生效，插件之间也不能互相覆盖
  ctx.pageWidgets.register({
    tag: `rn-${ctx.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-hello`,
    name: '问候卡片',
    description: '__SLUG__ 插件的示例小组件',
    render: (attrs) =>
      `<div class="rnw-card"><h3 class="rnw-title">${escapeHtml(attrs.text || '你好')}</h3>` +
      `<p class="rnw-meta">来自 __SLUG__ 插件</p></div>`,
  });

  return {
    // 在这里实现扩展点，例如：
    // onMount(ctx) {},
    // injectFooter() { return []; },
  };
}
