// src/index.ts — __SLUG__ 插件入口
import type { PluginContext, ExtensionHandlers } from '@rainynest/plugin-types';

export default function createPlugin(ctx: PluginContext): ExtensionHandlers {
  ctx.logger.info('__SLUG__ 已加载，版本', ctx.version);

  // 页面小组件示例：注册 <rn-<插件slug>-hello />，可在自定义 HTML 页面与主题模板里使用
  // 标签必须以 rn- 开头；与内置组件同名时不生效，插件之间也不能互相覆盖
  ctx.pageWidgets.register({
    tag: `rn-${ctx.slug.toLowerCase().replace(/[^a-z0-9-]/g, '-')}-hello`,
    name: '问候卡片',
    description: '__SLUG__ 插件的示例小组件',
    render: (attrs) =>
      `<div class="rnw-card"><h3 class="rnw-title">${attrs.text || '你好'}</h3>` +
      `<p class="rnw-meta">来自 __SLUG__ 插件</p></div>`,
  });

  return {
    // 在这里实现扩展点，例如：
    // onMount(ctx) {},
    // injectFooter() { return []; },

    // ── 0.3.0 新增 SPI 示例（按需取消注释）──

    // 1) apiMiddleware：/api 请求前置中间件，return Response 即拦截
    // apiMiddleware: [{
    //   path: '/api/posts', methods: ['GET'],
    //   async handler(_req, next) {
    //     const res = await next();
    //     const headers = new Headers(res.headers);
    //     headers.set('x-demo', '1');
    //     return new Response(res.body, { status: res.status, headers });
    //   },
    // }],

    // 2) attachmentStorage：provider 型扩展点，第一个提供的插件生效
    // attachmentStorage: {
    //   name: '__SLUG__',
    //   async upload(input) { return { url: `/uploads/${input.filename}` }; },
    // },

    // 3) injectHeaderAction：主题顶栏按钮
    // injectHeaderAction: () => [{ key: 'demo', label: '示例', href: '/' }],

    // 4) dashboardQuickAction：后台仪表盘快捷入口
    // dashboardQuickAction: [{ label: '示例入口', href: '/console' }],

    // 5) pluginDetailTab：插件详情页 Tab（组件动态加载）
    // pluginDetailTab: [{ key: 'demo', label: '示例', component: () => import('./admin.js') }],
  };
}
