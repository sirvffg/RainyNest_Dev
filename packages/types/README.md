# @rainynest/plugin-types

RainyNest 博客插件/主题扩展开发的 SPI 类型定义。纯类型包，无运行时代码。

## 安装

```bash
npm i -D @rainynest/plugin-types
```

## 使用

```ts
import type { PluginContext, ExtensionHandlers } from '@rainynest/plugin-types';

export default function myPlugin(ctx: PluginContext): ExtensionHandlers {
  return {
    onMount(ctx) {
      ctx.logger.info('hello', ctx.site.title);
    },
  };
}
```

配合 CLI 使用：

```bash
npx @rainynest/ext new plugin my-plugin
npx @rainynest/ext build my-plugin -o dist
npx @rainynest/ext pack dist --format zip
# 产出 my-plugin.zip.rainy-plugin，到 RainyNest 后台「系统 → 插件」上传安装
```

## 定时任务（v0.3.6：系统级调度器）

宿主只有一个统一节拍器（20 秒），系统内置任务与插件任务共用，通过 `ctx.scheduler` 注册：

```ts
import type { PluginContext, ExtensionHandlers } from '@rainynest/plugin-types';

export default function myPlugin(ctx: PluginContext): ExtensionHandlers {
  ctx.scheduler.register({
    name: '清理过期缓存',
    description: '每小时删除超过 7 天的缓存文件',
    intervalSeconds: 3600,
    runOnStart: false,
    handler: async () => {
      // 抛出的错误会被记录到该任务的 lastError，不影响其他任务
    },
  });

  return {};
}
```

接口：

```ts
interface PluginScheduler {
  register: (options: SchedulerRegisterOptions) => () => void; // 返回取消注册函数
  list: () => SchedulerTaskInfo[];                             // 查看全部任务（含系统内置）
}

interface SchedulerRegisterOptions {
  id?: string;              // 唯一标识，缺省由 source + name 生成；同 id 重复注册视为更新
  name: string;
  description?: string;
  intervalSeconds: number;  // 执行间隔（秒），小于节拍 20 秒按 20 秒处理
  runOnStart?: boolean;     // 注册后立即执行一次
  handler: () => void | Promise<void>;
}
```

行为约定：

- 任务来源固定为 `plugin:<插件 slug>`，插件卸载、停用、重载时宿主动注销它的全部任务
- 执行状态（执行次数、失败次数、耗时、最近错误、下次执行时间）由宿主采集，可在后台「系统 → 定时任务」（`/console/system/scheduler`）查看
- 系统内置任务来源为 `system`，例如定时发布（20 秒）、访问统计聚合（60 秒）、WAL 合并（30 分钟）

## 后台侧栏嵌套菜单（v0.8.0）

后台侧栏分组里的嵌套折叠项（二级按钮，如内置「更多」）向插件开放：既能把菜单塞进已有嵌套项，也能自建嵌套项。

```ts
customAdminRoutes: [
  // 1. 塞进已有嵌套项「更多」（系统分组）
  { path: 'my-logs', title: '我的日志', group: '系统', parent: '更多', component: () => import('./admin.js') },

  // 2. 自建嵌套项，按钮名「运维工具」，归入「工具」分组
  {
    title: '运维工具',
    group: '工具',
    children: [
      { path: 'sync', title: '同步数据', component: () => import('./admin.js') },
      { path: 'check', title: '健康检查', component: () => import('./admin.js') },
    ],
  },
],
```

- `parent` 指定的嵌套项不存在时，宿主按该标题在目标分组内新建
- 带 `path` 的 `AdminRouteDef` 也可以写 `children`：父菜单自身可点击跳转 同时支持展开子菜单（Halo 风格）

```ts
{
  path: 'tools',
  title: '工具箱',
  group: '工具',
  component: () => import('./admin.js'),
  children: [
    { path: 'logs', title: '日志', component: () => import('./admin.js') },
    { path: 'check', title: '检查', component: () => import('./admin.js') },
  ],
}
```

- `AdminNestedNavDef` 只支持一层子菜单，子项必须是带 `path` 的 `AdminRouteDef`
- 菜单只是入口，按钮触发的写操作仍须在插件自己的服务端接口校验权限

## 主题开发（v0.3.2：Halo 级系统模板）

主题在 `templates/` 下按页面放置 TSX 即可覆盖系统布局：

```tsx
// templates/post.tsx
import type { PostDetailTemplateProps } from '@rainynest/plugin-types';

export default function PostDetail({ post, html, commentsCount, slots }: PostDetailTemplateProps) {
  return (
    <div>
      <h1>{post.title}</h1>
      <div className="markdown-body" dangerouslySetInnerHTML={{ __html: html }} />
      {slots.contentBlocks}
      {slots.comments}
    </div>
  );
}
```

支持的模板名（Props 见 `ThemeTemplateMap`）：

`layout`、`home`、`post-list`、`post`（`post-detail` 兼容）、`page`、`archive`、`categories`、`category`、`tags`、`tag`、`search`、`moments`、`moment`、`links`、`gallery`、`photo`、`error`。

编译方式为混合模式：

- 已安装主题由宿主 `predev` / `prebuild` 生成静态注册表，**支持 `@/` 别名与 `'use client'` 客户端组件**
- 新安装、尚未重启的主题退回运行时编译，仅支持服务端模板
- 评论表单、目录、分页、灯箱等交互区块以 `props.slots` 传入，可直接复用，也可自行实现
