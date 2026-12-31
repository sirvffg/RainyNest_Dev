// packages/types/index.ts — RainyNest 插件 SPI 类型（@rainynest/plugin-types）
// 本文件是扩展开发的唯一类型来源，随 packages/ 独立分发，不依赖主项目路径别名
// 宿主注入的客户端用结构化类型描述（避免与宿主 Prisma 生成类型的双份实例冲突）；
// 插件内如需精确模型类型，可自行安装 @prisma/client 并用泛型断言
import type { ComponentType, ReactNode } from 'react';

// ═══════════════ 宿主注入的结构化类型 ═══════════════

// Prisma 客户端（主库/访问库共用）：模型名按属性访问，返回 any
export interface HostPrismaClient {
  [model: string]: any;
  $queryRaw(...args: unknown[]): Promise<unknown>;
  $executeRaw(...args: unknown[]): Promise<number>;
  $disconnect(): Promise<void>;
}

// 站点设置（结构化，字段以主库 SiteSetting 为准）
export interface HostSiteSetting {
  [key: string]: any;
  id: string;
  title: string;
  description: string;
}

// 插件独立 SQLite 库
export interface PluginDbStatement {
  run(...params: unknown[]): { changes: number; lastInsertRowid: number | bigint };
  get(...params: unknown[]): unknown;
  all(...params: unknown[]): unknown[];
}

export interface PluginDatabase {
  prepare(sql: string): PluginDbStatement;
  exec(sql: string): unknown;
  pragma(source: string, options?: unknown): unknown;
}

// 插件 JSON 配置存储（db/plugins-json/<slug>.config.json，轻量数据替代 SQLite）
export interface PluginJsonStore {
  /** 读取整个配置；文件不存在或解析失败时返回 {} */
  get(): Promise<Record<string, any>>;
  /** 合并写入（浅合并 patch），返回合并后的完整配置 */
  set(patch: Record<string, any>): Promise<Record<string, any>>;
  /** 整体覆盖写入 */
  replace(data: Record<string, any>): Promise<void>;
}

// ═══════════════ 插件上下文 ═══════════════

export interface PluginLogger {
  info: (...args: unknown[]) => void;
  warn: (...args: unknown[]) => void;
  error: (...args: unknown[]) => void;
}

/** 宿主事件总线订阅接口；事件名用命名空间风格，如 'post.created'，插件自身事件建议加 <slug>. 前缀 */
export interface PluginEventBus {
  /** 订阅事件；返回取消订阅函数 */
  on: (name: string, handler: (data: unknown) => void) => () => void;
  /** 一次性订阅：触发一次后自动移除 */
  once: (name: string, handler: (data: unknown) => void) => () => void;
  /** 取消订阅；省略 handler 时移除本插件对该事件的全部监听 */
  off: (name: string, handler?: (data: unknown) => void) => void;
}

// ═══════════════ 表情库（0.3.8 起支持） ═══════════════

/** 单个评论动态表情 */
export interface PluginEmojiItem {
  /** 短代码，评论内容里写作 :name: */
  name: string;
  /** 中文显示名 */
  label: string;
  /** 动画加载失败时的降级字符，可能为空串 */
  char: string;
  /** lottie=Lottie JSON 动画；image=GIF / WebP / PNG 图片 */
  kind: 'lottie' | 'image';
  /** 站内绝对地址，可直接用于图片加载或交给 lottie-web */
  src: string;
  /** 静态缩略图（Lottie 表情的面板预览图），可能为空 */
  thumb?: string;
  /** 所属库标识与名称，便于按库分组 */
  libraryId: string;
  libraryLabel: string;
}

export interface PluginEmojiLibrary {
  id: string;
  label: string;
  license?: string;
  homepage?: string;
  /** builtin=代码内置库，custom=后台自建库 */
  source: 'builtin' | 'custom';
  emojis: PluginEmojiItem[];
}

/** 只读表情库接口；任何插件都可调用，不涉及写操作 */
export interface PluginEmojiApi {
  /** 表情库列表；默认只含启用中的库与表情，includeDisabled 时包含已关闭的 */
  listLibraries(options?: { includeDisabled?: boolean }): Promise<PluginEmojiLibrary[]>;
  /** 拍平的全部表情，便于搜索、统计与批量展示 */
  listEmojis(options?: { includeDisabled?: boolean }): Promise<PluginEmojiItem[]>;
  /** 按短代码读取单个表情，不存在返回 null */
  resolve(name: string): Promise<PluginEmojiItem | null>;
}

/** 单个 IP 的归属地结果；查不到时除 internal 外均为 null，不会抛错 */
export interface PluginIpLocation {
  ip: string;
  country: string | null;
  region: string | null;
  city: string | null;
  isp: string | null;
  /** 拼好的展示文本，如「中国 江苏省 南京市 · 电信」；内网地址为「内网地址」 */
  location: string | null;
  /** 内网 / 回环 / 保留地址 */
  internal: boolean;
}

/** 只读 IP 归属地接口；任何插件都可调用，不涉及写操作 */
export interface PluginIpApi {
  /** 查询单个 IP；非法输入返回空结果，不抛错 */
  lookup(ip: string): Promise<PluginIpLocation>;
  /** 批量查询（自动去重，单次最多 50 个） */
  lookupMany(ips: string[]): Promise<PluginIpLocation[]>;
}

export interface PluginContext {
  db: HostPrismaClient;                   // 主库
  analytics: HostPrismaClient;            // 访问库
  pluginDb: PluginDatabase;               // 插件独立 SQLite 库
  pluginJson: PluginJsonStore;            // 插件 JSON 配置存储（轻量数据）
  slug: string;
  version: string;
  config: Record<string, any>;
  site: HostSiteSetting;
  env: Record<string, string | undefined>;
  logger: PluginLogger;
  emitEvent: (name: string, data: unknown) => void;
  /** 订阅宿主/其他插件事件（0.3.3 起支持）；插件卸载/重载时监听器自动清理 */
  events: PluginEventBus;
  /** 系统级定时任务（0.3.6 起支持）；插件卸载/重载时其注册的任务自动清理 */
  scheduler: PluginScheduler;
  /** 评论动态表情库只读接口（0.3.8 起支持） */
  emojis: PluginEmojiApi;
  /** IP 归属地只读接口（0.4.0 起支持，宿主本地离线库） */
  ip: PluginIpApi;
  /** 全站通用人机验证（0.6.0 起支持）：登记场景并复用站点「安全验证」配置 */
  captcha: PluginCaptchaApi;
  /** 统一通知（0.7.0 起支持）：登记自己的邮件模板并通过统一接口发通知 */
  notify: PluginNotifyApi;
  /** 页面小组件（0.9.0 起支持）：注册 <rn-*> 标签，供自定义 HTML 页面与主题模板使用 */
  pageWidgets: PluginPageWidgetApi;
  /** 服务端统一上传（0.11.0 起支持）：走与 /api/upload 相同的校验、存储与落库链路 */
  upload: PluginUploadApi;
  /**
   * 附件上传场景注册（0.13.0 起支持）：插件必须在 index 里主动登记，
   * 登记后才出现在「设置 → 附件 → 存储 → 插件页面上传」。
   * 插件只要有存储提供者（attachmentStorage/attachmentStorages）或声明了 upload:true 的页面，
   * 就必须至少注册一个场景，否则宿主拒绝加载该插件。
   */
  attachmentScenes: PluginAttachmentScenesApi;
  /**
   * 登录方式注册（0.13.0 起支持）：插件在 index 里主动登记自己提供的登录方式，
   * 登记后出现在「后台 → 身份认证」与登录页；启用状态、配置表单、会话签发、账号绑定
   * 均由宿主统一处理，插件只提供配置字段声明与授权/校验回调。
   */
  authProviders: PluginAuthProvidersApi;
}

// ═══════════════ 插件登录方式（0.13.0 起支持） ═══════════════

/** 登录方式配置字段（后台配置页渲染） */
export interface PluginAuthProviderField {
  key: string;
  label: string;
  /** 字段类型：默认 text；password 与 secret:true 等同 后台脱敏保存 */
  type?: 'text' | 'password' | 'textarea' | 'select' | 'switch';
  placeholder?: string;
  hint?: string;
  /** 必填：留空时该登录方式视为未配置 登录页不展示且不可启用 */
  required?: boolean;
  /** 密钥字段：后台不下发原值 留空保存表示保留旧值 */
  secret?: boolean;
  defaultValue?: string;
  options?: Array<{ value: string; label: string }>;
}

/** 表单登录方式在登录页 / 绑定页展示的输入字段 */
export interface PluginAuthLoginField {
  key: string;
  label: string;
  type?: 'text' | 'password';
  placeholder?: string;
  required?: boolean;
  defaultValue?: string;
}

/** 插件返回给宿主的归一化用户资料 */
export interface PluginAuthProviderProfile {
  /** 该登录方式下的唯一用户标识（必填） */
  id: string;
  name?: string;
  email?: string;
  image?: string;
  unionId?: string;
  /** 平台返回的原始用户信息快照（宿主脱敏令牌后存档 用于绑定展示与头像回退） */
  raw?: Record<string, unknown>;
}

/** OAuth2 回调上下文：配置值 + 宿主生成的回调地址与 state */
export interface PluginAuthOAuthContext {
  config: Record<string, string>;
  redirectUri: string;
  state: string;
  requestUrl: string;
}

/** OAuth2 exchange 上下文 */
export interface PluginAuthExchangeContext extends PluginAuthOAuthContext {
  code: string;
  /** 回调查询参数（含 code / state 之外平台附加参数） */
  params: Record<string, string>;
}

/** 表单登录 / 绑定校验上下文 */
export interface PluginAuthVerifyContext {
  /** 登录页或绑定页用户填写的字段值 */
  fields: Record<string, string>;
  config: Record<string, string>;
  /** login：登录校验；bind：已登录用户绑定校验 */
  action: 'login' | 'bind';
}

/**
 * 插件登录方式声明。
 * - group=oauth2：必须提供 authorize 与 exchange；宿主提供 /start、/callback 路由并处理 state、ticket、绑定与注册策略
 * - group=form：必须提供 verify 与 loginFields；宿主渲染登录表单并通过 plugin-login 凭据完成登录
 * 插件不能自行签发会话、写入 Identity 表或绕过宿主注册 / 双重验证 / 人机验证策略。
 */
export interface PluginAuthProviderDef {
  /** 插件内唯一标识：小写字母开头 仅小写字母 数字 横线 2-30 位 */
  key: string;
  title: string;
  description?: string;
  /** 登录页图标地址（http(s) 或站内路径） */
  logo?: string;
  /** 默认 oauth2 */
  group?: 'form' | 'oauth2';
  /** 后台配置字段 */
  fields?: PluginAuthProviderField[];
  /** 表单登录方式在登录页/绑定页的输入字段 */
  loginFields?: PluginAuthLoginField[];
  /** 是否允许已登录用户在个人中心绑定该方式（默认 false） */
  supportsBinding?: boolean;
  /** 首次登录未匹配到本地账号时 是否自动创建本地账号并授予注册默认角色（默认 false） */
  autoCreate?: boolean;
  /** OAuth2：返回第三方授权跳转地址（必须是 http(s)） */
  authorize?: (ctx: PluginAuthOAuthContext) => Promise<string> | string;
  /** OAuth2：用回调 code 换取归一化用户资料 */
  exchange?: (
    ctx: PluginAuthExchangeContext
  ) => Promise<PluginAuthProviderProfile | null> | PluginAuthProviderProfile | null;
  /** 表单方式：校验用户输入 返回归一化用户资料；验证失败返回 null */
  verify?: (
    ctx: PluginAuthVerifyContext
  ) => Promise<PluginAuthProviderProfile | null> | PluginAuthProviderProfile | null;
}

export interface PluginAuthProvidersApi {
  /** 插件启动时注册登录方式 与既有登录方式或同插件其它方式 key 冲突时忽略 */
  register: (def: PluginAuthProviderDef) => void;
}

// ═══════════════ 附件上传场景注册 ═══════════════

export interface PluginAttachmentSceneInput {
  /** 完整场景标识：plugin:admin|uc|frontend:<插件slug>:<路径> */
  scene: string;
  /** 设置页展示名称 */
  label: string;
  description?: string;
  /** 页面入口地址（可选） */
  href?: string;
}

export interface PluginAttachmentScenesApi {
  register: (meta: PluginAttachmentSceneInput) => void;
}

// ═══════════════ 统一上传（服务端） ═══════════════

/** ctx.upload 入参：插件已经把文件读进内存 */
export interface PluginUploadInput {
  /** 原始文件名，用于附件库展示与扩展名兜底 */
  filename: string;
  /** 文件 MIME；图片会按真实字节重新嗅探并纠正 */
  mimeType: string;
  /** 文件内容，最大 50MB */
  buffer: Uint8Array;
}

export interface PluginUploadResult {
  /** 站内地址或 attachmentStorage 提供者返回的地址 */
  url: string;
  /** local 或存储提供者名称 */
  storage: string;
  /** 附件库记录 ID */
  attachmentId: string;
}

export interface PluginUploadApi {
  /**
   * 服务端直接上传文件：类型校验、内容嗅探、EXIF 转正、
   * attachmentStorage 存储与附件记录写入全部由宿主统一完成。
   * 失败时抛出带中文说明的 Error。
   * 0.11.1 起支持第二参数 onProgress，按阶段上报进度（可选）。
   */
  upload: (input: PluginUploadInput, options?: PluginUploadOptions) => Promise<PluginUploadResult>;
}

/** ctx.upload 可选参数（0.11.1 起） */
export interface PluginUploadOptions {
  /** 阶段进度回调：stage 为 size / scan / validate / store / done，percent 为 0-100 */
  onProgress?: (progress: { stage: string; percent: number }) => void;
}

// ═══════════════ 通用人机验证 ═══════════════

/** 插件登记的人机验证场景 */
export interface PluginCaptchaSceneMeta {
  /** 场景 ID，建议 `<插件slug>.<名称>`，避免与内置场景冲突 */
  id: string;
  label: string;
  description?: string;
}

/** 签发结果：enabled=false 表示总开关或场景未启用，前端可跳过验证 */
export type PluginCaptchaIssueResult =
  | { enabled: false }
  | { enabled: true; type: 'TURNSTILE'; siteKey: string }
  | { enabled: true; type: 'ALPHANUMERIC' | 'ARITHMETIC'; svg: string; token: string };

export interface PluginCaptchaVerifyOptions {
  /** 登记过的场景 ID */
  scene: string;
  /** 图形验证码签名 token，通常取自 Cookie rn_captcha */
  token?: string | null;
  /** 用户填写的图形验证码 */
  input?: string | null;
  /** Turnstile 回调 token */
  turnstileToken?: string | null;
  /** 客户端 IP，用于 Turnstile 校验 */
  ip?: string;
}

export interface PluginCaptchaApi {
  /** 启动时登记场景，登记后可在「安全验证」页看到 */
  registerScene: (meta: PluginCaptchaSceneMeta) => void;
  /** 为场景签发验证码（图形 SVG 或 Turnstile Site Key） */
  issue: (scene: string) => Promise<PluginCaptchaIssueResult>;
  /** 校验验证码：通过返回 null，失败返回错误文案 */
  verify: (options: PluginCaptchaVerifyOptions) => Promise<string | null>;
}

// ═══════════════ 统一通知（0.7.0 起支持） ═══════════════

/** 插件登记的自定义通知模板：会出现在后台「通知记录 → 邮件模板」并可被编辑 */
export interface PluginNotifyTemplateMeta {
  /** 场景 ID，建议 `<插件slug>.<名称>`，避免与内置场景冲突 */
  scene: string;
  /** 后台展示的中文名 */
  label: string;
  /** 默认邮件主题，变量写成 {{name}} */
  subject: string;
  /** 默认邮件正文 HTML */
  html: string;
  /** 变量名 → 中文说明；siteName / siteUrl 由宿主自动注入，无需声明 */
  vars?: Record<string, string>;
}

export interface PluginNotifySendOptions {
  /** 已登记模板的场景 ID */
  scene: string;
  /** 模板变量；siteName / siteUrl 自动注入 */
  vars?: Record<string, string>;
  /** 收件邮箱 */
  email?: string | null;
  /** 收件手机号；短信受服务商模板限制，固定用通知模板（变量 name / url） */
  phone?: string | null;
}

export interface PluginNotifyResult {
  mail?: { ok: boolean; error?: string };
  sms?: { ok: boolean; error?: string };
}

export interface PluginNotifyApi {
  /** 启动时登记模板，登记后在后台通知记录里可见、可编辑、可预览 */
  registerTemplate: (meta: PluginNotifyTemplateMeta) => void;
  /** 走统一通知接口发送：邮件自动写入通知记录（成功与失败都记） */
  send: (options: PluginNotifySendOptions) => Promise<PluginNotifyResult>;
}

// ═══════════════ 页面小组件（0.9.0 起支持） ═══════════════

/** 小组件文档示例 */
export interface PluginPageWidgetExample {
  /** 示例占位标签，如 <rn-demo-posts limit="3" /> */
  usage: string;
  /** 该示例的说明 */
  note: string;
}

export interface PluginPageWidgetDef {
  /** 占位标签，必须以 rn- 开头，建议用 rn-<插件slug>-<名称> 避免冲突 */
  tag: string;
  /** 组件名，显示在页面编辑器的组件文档里 */
  name: string;
  /** 一句话说明 */
  description: string;
  /** 文档示例 */
  examples?: PluginPageWidgetExample[];
  /** 返回 HTML 字符串；attrs 是解析后的标签属性，全部为字符串 */
  render: (attrs: Record<string, string>) => Promise<string> | string;
}

export interface PluginPageWidgetApi {
  /** 插件启动时注册；与内置组件同名时以内置为准，插件之间也不能互相覆盖 */
  register: (def: PluginPageWidgetDef) => void;
}

// ═══════════════ 系统级定时任务 ═══════════════

export type SchedulerTaskStatus = 'ok' | 'error';

/** 定时任务只读快照（list() 返回） */
export interface SchedulerTaskInfo {
  id: string;
  name: string;
  description?: string;
  /** 任务来源：system（宿主内置）或 plugin:<slug>（插件） */
  source: string;
  intervalSeconds: number;
  /** 当前是否在执行中 */
  running: boolean;
  runCount: number;
  errorCount: number;
  lastStatus: SchedulerTaskStatus | null;
  lastRunAt: string | null;
  lastDurationMs: number | null;
  lastError: string | null;
  nextRunAt: string | null;
}

export interface SchedulerRegisterOptions {
  /** 任务唯一标识；缺省由 source + name 生成，同 id 重复注册视为更新 */
  id?: string;
  name: string;
  description?: string;
  /** 执行间隔（秒）；调度器节拍为 20 秒，小于该值按 20 秒处理 */
  intervalSeconds: number;
  /** 注册后立即执行一次 */
  runOnStart?: boolean;
  handler: () => void | Promise<void>;
}

export interface PluginScheduler {
  /** 注册定时任务；返回取消注册函数 */
  register: (options: SchedulerRegisterOptions) => () => void;
  /** 查看全部已注册任务（含宿主内置任务） */
  list: () => SchedulerTaskInfo[];
  /**
   * 在任务执行中追加一条明细，落到该任务当天的运行日志（后台「定时任务」页可查看）。
   * 不在任务执行里调用时无任何副作用。
   */
  log?: (line: string) => void;
}

// ═══════════════ 服务端扩展点 ═══════════════

export interface BeforeSavePostMeta {
  patch?: Record<string, any>;
}

export interface MetadataPatchInput {
  metadata: Record<string, any>;
  post: Record<string, any> | null;
}

export interface CustomApiRouteDef {
  method: 'GET' | 'POST' | 'PUT' | 'DELETE';
  path: string;
  handler: (req: Request) => Promise<Response>;
  auth: boolean;
}

export interface SearchProvider {
  name: string;
  builtIn?: boolean;
  search: (query: string, options?: { limit?: number; offset?: number }) => Promise<SearchResult[]>;
}

export interface SearchResult {
  id: string;
  title: string;
  slug: string;
  summary: string | null;
  snippet: string;
  score: number;
}

// ═══════════════ 主题端 / 后台 UI 扩展点 ═══════════════

export interface SidebarWidgetDef {
  title?: string;
  component: ComponentType | (() => Promise<{ default: ComponentType }>);
  order?: number;
}

export interface DashboardWidgetDef {
  title: string;
  icon?: string;
  component: ComponentType | (() => Promise<{ default: ComponentType }>);
  permissions?: string[];
  colSpan?: number;
}

export interface ListItemOperationDef {
  label: string;
  icon?: string;
  variant?: 'default' | 'ghost' | 'outline';
  // 降级为链接型：作为 href 模板使用，支持 {id} {slug} 占位符
  onClick?: string;
  permissions?: string[];
}

export interface AdminRouteDef {
  path: string;
  title: string;
  icon?: string;
  // 归入的侧栏分组（总览/内容/站点/系统/工具，或自定义分组名）；缺省进「插件」组
  group?: string;
  // 收进侧栏某个嵌套折叠项（二级按钮，如内置的「更多」）；该项不存在时按此标题新建一个
  parent?: string;
  hideSidebar?: boolean;
  /**
   * 该页面有上传时声明 upload: true：
   * 宿主会在「设置 → 附件 → 存储 → 插件页面上传」自动列出这个页面，
   * 可为它单独指定存储库；页面里的上传统一用宿主上传窗口（见 4.17）
   */
  upload?: boolean;
  /**
   * 可选的一层子菜单：配置后父菜单自身可点击跳转，同时支持展开子项（Halo 风格）
   */
  children?: AdminRouteDef[];
  component: () => Promise<{ default: ComponentType }>;
}

// 插件自建的侧栏嵌套折叠项（二级按钮），自身不挂页面地址，children 只支持一层菜单项
export interface AdminNestedNavDef {
  title: string;
  group?: string;
  children: AdminRouteDef[];
}

export interface FrontendRouteDef {
  path: string;
  title: string;
  component: () => Promise<{ default: ComponentType }>;
  ssr?: boolean;
  /** 该页面有上传时声明 upload: true，用于「设置 → 附件 → 存储」按页面指定存储库 */
  upload?: boolean;
}

/**
 * 个人中心页面（customUcRoutes）
 * 挂载地址：/uc/p/<插件slug>/<path>
 * 页面会渲染在个人中心外壳内（左侧导航 + 顶部用户区）
 */
export interface UcRouteDef {
  /** 相对路径，不带前导 /；留空表示插件个人中心首页 */
  path: string;
  title: string;
  description?: string;
  /** lucide 图标名，如 BookOpen / Activity；未识别时使用默认图标 */
  icon?: string;
  /**
   * 访问所需权限点（必填；缺省时页面默认不开放）
   * 必须同时在 plugin.json 的 permissions 中声明
   */
  permission?: string;
  /** 导航排序，越小越靠前，默认 100 */
  order?: number;
  /** 该页面有上传时声明 upload: true，用于「设置 → 附件 → 存储」按页面指定存储库 */
  upload?: boolean;
  component: () => Promise<{ default: ComponentType }> | { default: ComponentType };
}

// ── API 过滤器：所有 /api 请求前置中间件（对应 Halo AdditionalWebFilter）──
export interface ApiMiddlewareDef {
  /** 匹配的路径前缀，如 /api/posts；留空表示全部 API */
  path?: string;
  /** 限定方法；缺省为全部 */
  methods?: ('GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE')[];
  /** 返回 Response 表示拦截；返回 void / next() 继续（next() 只能调用一次） */
  handler: (req: Request, next: () => Promise<Response>) => Response | void | Promise<Response | void>;
  /**
   * 安全策略标记（0.3.3 起支持）：critical 中间件自身抛错/超时/重复调用 next() 时
   * 宿主返回 503 拒绝请求（默认拒绝）；普通中间件失败仅记录日志并放行
   */
  critical?: boolean;
  /** 单个中间件超时毫秒数（0.3.3 起支持）；缺省 10000 */
  timeout?: number;
}

// ── 附件存储：可替换默认本地磁盘存储（七牛 / OSS / S3 等）──
export interface AttachmentUploadInput {
  filename: string;
  mimeType: string;
  size: number;
  buffer: Uint8Array;
}

export interface AttachmentStorageResult {
  url: string;
  id?: string;
  name?: string;
  size?: number;
  meta?: Record<string, unknown>;
}

/** 插件存储库类型的配置字段声明：后台新建 / 编辑该类型存储库时渲染表单并保存到策略配置 */
export interface AttachmentStorageField {
  key: string;
  label: string;
  type?: 'text' | 'password' | 'select' | 'multiselect' | 'number';
  placeholder?: string;
  help?: string;
  required?: boolean;
  /** 密钥字段：接口只返回空字符串，编辑时留空表示保留原值 */
  secret?: boolean;
  options?: { value: string; label: string }[];
  defaultValue?: string;
}

/** 上传 / 删除时传入的存储库上下文：管理员为该存储库填写的配置 */
export interface AttachmentStorageContext {
  /** 当前存储库的配置（由后台按 fields 表单收集，密钥字段为真实值） */
  config: Record<string, string>;
  /** 当前存储库（StoragePolicy）ID */
  policyId?: string | null;
}

/** 宿主统一上传窗口的调用参数（window.RNUpload.open） */
export interface PluginUploadDialogOptions {
  /**
   * 上传场景：声明了 upload: true 的页面场景 plugin:admin|uc|frontend:<slug>:<path>
   * - plugin:admin / plugin:uc：弹出统一上传窗口，可选存储库
   * - plugin:frontend：不弹选择窗口，直接弹出系统文件选择框并上传到设置里为该场景指定的存储库
   */
  scene?: string;
  title?: string;
  /** 文件选择 accept，如 image/* */
  accept?: string;
  multiple?: boolean;
  showLibrary?: boolean;
  showUrlImport?: boolean;
  folder?: string;
}

/** 宿主统一上传窗口的返回结果（window.RNUpload.open） */
export interface PluginUploadDialogResult {
  ok: boolean;
  urls: string[];
  url?: string;
  error?: string;
}

declare global {
  interface Window {
    /** 宿主注入的统一上传窗口：插件页面必须用它上传，不允许自建上传界面（见 4.17.2） */
    RNUpload?: {
      open: (options?: PluginUploadDialogOptions) => Promise<PluginUploadDialogResult>;
    };
  }
}

/**
 * 插件存储库类型（对应 Halo 的 AttachmentHandler + PolicyTemplate）：
 * - 可声明 fields 配置表单，管理员在「附件库 → 新建存储库」里选类型并填写；
 * - upload / delete 会收到该存储库的 config，按配置接入任意 OSS；
 * - 一个插件可声明多个类型：用 attachmentStorages 数组；旧写法 attachmentStorage 仍兼容。
 */
export interface AttachmentStorageProvider {
  /** 存储后端标识（同一插件内唯一；附件的 storage 字段记录这个值） */
  name: string;
  /** 存储库类型展示名称（缺省用 name） */
  label?: string;
  /** 类型说明（新建存储库时展示） */
  description?: string;
  /** 配置字段声明（不声明则不显示配置表单） */
  fields?: AttachmentStorageField[];
  upload: (input: AttachmentUploadInput, context?: AttachmentStorageContext) => Promise<AttachmentStorageResult>;
  delete?: (urlOrId: string, context?: AttachmentStorageContext) => Promise<boolean>;
  /** 可选配置校验：返回错误文案，通过返回 null */
  validate?: (config: Record<string, string>) => string | null;
}

// ── 通知器：接管/增强系统统一通知层（邮件与短信两个通道） ──
// 宿主所有业务通知都经过 lib/notify 统一分发，插件 notifier 优先执行：
//   channel = 'mail'（默认）→ 邮件，字段同邮件通知
//   channel = 'sms'        → 短信，使用 template + vars（verify: {code} / notice: {name,url}）
export type PluginNotification =
  | {
      channel?: 'mail';
      to: string | string[];
      subject: string;
      html?: string;
      text?: string;
      replyTo?: string;
      /** 业务场景：code / comment-approved / comment-reply / new-comment / link-application / test */
      scene?: string;
    }
  | {
      channel: 'sms';
      to: string | string[];
      /** 短信模板：verify 验证码模板 | notice 通知模板 */
      template: 'verify' | 'notice';
      /** 模板变量：verify 为 { code }；notice 为 { name, url } */
      vars: Record<string, string>;
      text?: string;
      scene?: string;
    };

export interface PluginNotifier {
  name: string;
  send: (message: PluginNotification) => Promise<{ ok: boolean; error?: string; messageId?: string }>;
}

// ── 主题端：顶栏按钮 / 独立页面底部 / 评论表单字段 ──
export interface HeaderActionDef {
  key: string;
  label: string;
  icon?: string;
  href?: string;
  order?: number;
  permissions?: string[];
}

export type CommentFieldType = 'text' | 'textarea' | 'email' | 'url' | 'number' | 'select';

export interface CommentFieldDef {
  key: string;
  label: string;
  type?: CommentFieldType;
  required?: boolean;
  placeholder?: string;
  options?: { label: string; value: string }[];
  defaultValue?: string;
}

// ── 后台：快捷操作 / 列表字段 / Tab / 编辑器 ──
export interface QuickActionDef {
  label: string;
  icon?: string;
  href: string;
  permissions?: string[];
}

export interface ListItemFieldDef {
  key: string;
  label: string;
  width?: number;
  sortable?: boolean;
  /** 返回单元格纯文本；null 表示该行不显示 */
  render: (item: Record<string, any>) => string | number | null | Promise<string | number | null>;
}

export interface TabDef {
  key: string;
  label: string;
  icon?: string;
  permissions?: string[];
  component: ComponentType | (() => Promise<{ default: ComponentType }>);
}

/** 用户详情「内容」里单条插件内容 */
export interface UserContentItemDef {
  id: string;
  title: string;
  excerpt?: string | null;
  /** 状态码，宿主内置映射（PUBLISHED / APPROVED / active / DRAFT / PENDING / REJECTED 等）；留空不显示徽标 */
  status?: string | null;
  createdAt?: string | Date | null;
  meta?: string | null;
  /** 前台地址，填写后列表显示「打开」 */
  url?: string | null;
}

/** 插件内容分页查询参数 */
export interface UserContentQuery {
  /** 当前被查看的用户 ID */
  userId: string;
  page: number;
  pageSize: number;
}

/** 插件内容分页结果；total 省略时按 items.length 计 */
export interface UserContentResult {
  items: UserContentItemDef[];
  total?: number;
}

/**
 * 用户详情「内容」分块：插件提交的内容（收藏 / 投稿 / 工单等）按此声明后，
 * 出现在后台用户详情「内容」页的系统六类之后，数量与分页由宿主统一渲染。
 */
export interface UserContentSectionDef {
  /** 插件内唯一键，宿主拼成 `<插件slug>:<key>` */
  key: string;
  label: string;
  permissions?: string[];
  /** 该用户在该分块下的内容数量；返回 0 时该分块不显示 */
  count: (userId: string) => number | Promise<number>;
  list: (query: UserContentQuery) => UserContentResult | Promise<UserContentResult>;
}

/** 编辑器工具请求：点击后调用插件自身 customApi，用返回文本修改文章 */
export interface EditorToolRequestDef {
  /** 相对插件自身的 API 路径，如 '/rewrite'；宿主请求 /api/plugin/<插件slug><path> */
  path: string;
  /** 请求方法，默认 POST */
  method?: 'GET' | 'POST';
  /** 返回文本的应用方式：insert 光标处插入；replace 替换当前选区；默认 insert */
  apply?: 'insert' | 'replace';
}

/** 编辑器工具按钮/菜单项定义 */
export interface EditorToolItemDef {
  key: string;
  label: string;
  /** 内联 SVG 图标，如 '<svg ...>...</svg>' */
  icon?: string;
  /** 悬浮提示，缺省使用 label */
  tooltip?: string;
  /** 插入模板，支持 {selection} 当前选中内容、{text} 当前全文 */
  insert?: string;
  /** 包裹选中内容的前后缀，如 ['**', '**']，优先于 insert */
  wrap?: [string, string];
  shortcut?: string;
  /** 请求插件 API，用返回文本插入或替换选区；优先于 insert/wrap */
  request?: EditorToolRequestDef;
}

export interface EditorActionDef extends EditorToolItemDef {
  /** 下拉菜单项；提供后按钮渲染为下拉菜单，顶层 insert/wrap/request 不生效 */
  items?: EditorToolItemDef[];
  /** 注册到哪个内置工具之后，默认 'emoji' */
  after?: string;
  permissions?: string[];
}

export interface CommentSubjectRefDef {
  key: string;
  label: string;
  href: (item: Record<string, any>) => string;
  icon?: string;
}

// ═══════════════ 评论审核 ═══════════════

export type CommentReviewStatus = 'PENDING' | 'APPROVED' | 'REJECTED';

/** beforeCommentApprove 的入参：主程序已算好的默认状态随参数下发，插件只需在需要时覆盖 */
export interface CommentApproveInput {
  postId: string;
  /** 非文章/页面的评论挂载点（如 links 友链墙），与 postId 互斥 */
  targetKey?: string | null;
  userId: string;
  content: string;
  parentId?: string | null;
  ip?: string;
  userAgent?: string;
  /** 主程序按站点「评论审核」开关与当前用户权限得出的默认状态 */
  defaultStatus: CommentReviewStatus;
}

/** 返回字符串等价于 { status }；reason 会写入评论的拒绝原因 */
export type CommentApproveVerdict =
  | CommentReviewStatus
  | { status: CommentReviewStatus; reason?: string };

/** 审核动作完成后广播给插件（单个审核与批量审核都会触发） */
export interface CommentReviewedEvent {
  commentId: string;
  from: CommentReviewStatus;
  to: CommentReviewStatus;
  reviewerId: string;
  reason?: string | null;
}

// ═══════════════ Sitemap 来源 ═══════════════

export interface SitemapUrlEntry {
  url: string;
  lastModified?: string | Date;
  changeFrequency?: 'always' | 'hourly' | 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never';
  priority?: number;
}

export interface SitemapSourceDef {
  /** 全局唯一来源 id，设置页按 id 记住是否展示；建议 <插件slug>-<用途> */
  id: string;
  /** 设置页展示的名称 */
  name: string;
  /** 该来源输出的链接，相对路径会按站点地址补全 */
  urls: (string | SitemapUrlEntry)[];
}

// ═══════════════ 扩展点汇总 ═══════════════

export interface ExtensionHandlers {
  // 服务端
  onMount?: (ctx: PluginContext) => void | Promise<void>;
  beforeSavePost?: (post: Record<string, any>, meta: BeforeSavePostMeta) => void | Promise<void>;
  // 评论审核扩展点：返回新状态或 { status, reason }，void 表示沿用默认状态
  beforeCommentApprove?: (
    comment: CommentApproveInput
  ) => CommentApproveVerdict | void | Promise<CommentApproveVerdict | void>;
  // 审核完成回调：用于插件同步外部系统、补发通知等，返回值不参与审核结果
  afterCommentReviewed?: (review: CommentReviewedEvent) => void | Promise<void>;
  afterSavePost?: (post: Record<string, any>) => void | Promise<void>;
  beforeDeletePost?: (postId: string) => void | Promise<void>;
  onGenerateMetadata?: (input: MetadataPatchInput) => Record<string, unknown> | Promise<Record<string, unknown>>;
  onRenderMarkdown?: (content: string) => string | Promise<string>;
  /** sitemap 内容来源：每组在设置页可单独开关，被关闭的组不写进 sitemap.xml */
  sitemapSources?: () => SitemapSourceDef[] | Promise<SitemapSourceDef[]>;
  excerptGenerator?: (content: string, length: number) => string | Promise<string>;
  injectHead?: () => (string | ReactNode)[] | Promise<(string | ReactNode)[]>;
  injectFooter?: () => (string | ReactNode)[] | Promise<(string | ReactNode)[]>;
  onPageView?: (data: { path: string; ip: string; sessionId?: string }) => void | Promise<void>;
  searchProvider?: SearchProvider;
  apiMiddleware?: ApiMiddlewareDef[];
  /** 插件存储库类型（单个，兼容旧写法） */
  attachmentStorage?: AttachmentStorageProvider;
  /** 插件存储库类型（多个；与 attachmentStorage 可同时声明，按 name 去重） */
  attachmentStorages?: AttachmentStorageProvider[];
  notifier?: PluginNotifier;

  // 主题端
  /** 声明插件自带、可被主题覆盖的模板名（对应 templates/<name>.tsx） */
  providesTemplates?: string[];
  injectSidebarWidget?: () => SidebarWidgetDef[];
  injectHeaderAction?: () => HeaderActionDef[];
  injectPostContent?: () => ComponentType[];
  injectSinglePageContent?: () => ComponentType[];
  injectCommentWidget?: () => ComponentType | null;
  injectCommentField?: () => CommentFieldDef[];

  // 后台 Console UI
  // 按钮的渲染方式由插件决定，入口通过以下扩展点声明即可
  // 按钮触发的操作必须在服务端校验权限 permissions 只控制按钮显不显示
  // customApi 的 auth: true 只判断已登录 不等于权限校验
  dashboardWidget?: DashboardWidgetDef[];
  dashboardQuickAction?: QuickActionDef[];
  postListItemOperation?: ListItemOperationDef[];
  pageListItemOperation?: ListItemOperationDef[];
  commentListItemOperation?: ListItemOperationDef[];
  replyListItemOperation?: ListItemOperationDef[];
  pluginListItemOperation?: ListItemOperationDef[];
  themeListItemOperation?: ListItemOperationDef[];
  attachmentListItemOperation?: ListItemOperationDef[];
  backupListItemOperation?: ListItemOperationDef[];
  postListItemField?: ListItemFieldDef[];
  pageListItemField?: ListItemFieldDef[];
  pluginListItemField?: ListItemFieldDef[];
  pluginDetailTab?: TabDef[];
  themeListTab?: TabDef[];
  attachmentSelectorTab?: TabDef[];
  pluginInstallTab?: TabDef[];
  backupTab?: TabDef[];
  userDetailTab?: TabDef[];
  /** 用户详情「内容」分块：插件提交的内容统一在系统六类之后展示 */
  userContentSection?: UserContentSectionDef[];
  editorCreate?: () => EditorActionDef[];
  commentEditorReplace?: () => ComponentType | null;
  commentListItemContentReplace?: () => ComponentType | null;
  commentSubjectRef?: () => CommentSubjectRefDef[];
  customAdminRoutes?: (AdminRouteDef | AdminNestedNavDef)[];
  customFrontendRoutes?: FrontendRouteDef[];
  /** 个人中心页面：挂载在 /uc/p/<插件slug>/<path>，按 permission 控制访问 */
  customUcRoutes?: UcRouteDef[];

  // 自定义 REST API
  customApi?: CustomApiRouteDef[];
}

export interface LoadedPlugin {
  slug: string;
  meta: PluginMeta;
  handlers: ExtensionHandlers;
  enabled: boolean;
  config: Record<string, unknown>;
}

export interface PluginMeta {
  slug: string;
  name: string;
  version: string;
  description?: string;
  author?: string;
  entry?: string;
  permissions?: { name: string; displayName: string; group: string }[];
  roleTemplates?: {
    name: string;
    displayName: string;
    description?: string;
    dependsOn?: string[];
    permissions: string[];
  }[];
  database?: {
    enabled?: boolean;
    migrations?: { version: string; description?: string; file: string }[];
  };
  configSchema?: Record<string, unknown>;
  /** 清单（manifest）格式版本，当前固定 "1.0"；与插件 SPI / 类型包版本无关 */
  specVersion?: string;
  /** 要求的最低核心版本 */
  requiresCore?: string;
  /** 是否为原生（内置）插件 */
  native?: boolean;
}

// ═══════════════ 主题模板契约（v0.3.2 起独立模块） ═══════════════
//
// 完整模板名、Props 映射见 ./theme.ts（ThemeTemplateMap）。
// 已安装主题由宿主构建期注册表编译，支持 `@/` 别名与 `'use client'`。
export type * from './theme';
