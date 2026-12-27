import type { ComponentType, ReactNode } from 'react';
export interface TemplateSite {
    title: string;
    subtitle: string | null;
    description: string | null;
    logo: string | null;
    url: string | null;
    footerText: string | null;
    icp: string | null;
}
export interface TemplatePost {
    id: string;
    title: string;
    slug: string;
    summary: string | null;
    coverImage: string | null;
    views: number;
    createdAt: Date;
    publishedAt: Date | null;
    isTop?: boolean;
    category?: {
        name: string;
        slug: string;
    } | null;
}
export interface TemplateMenuItem {
    name: string;
    url: string;
}
export interface TemplateMoment {
    id: string;
    content: string;
    images: string[];
    createdAt: Date;
    user: {
        displayName: string;
        avatar: string | null;
    };
}
/** 整体壳：负责 Header/Sidebar/Footer 的摆放，children 是页面内容 */
export interface LayoutTemplateProps {
    site: TemplateSite;
    menus: TemplateMenuItem[];
    header: ReactNode;
    sidebar: ReactNode;
    footer: ReactNode;
    footerNodes: ReactNode;
    children: ReactNode;
}
export interface HomeTemplateProps {
    site: TemplateSite;
    posts: TemplatePost[];
    total: number;
    slots: {
        posts: ReactNode;
    };
}
export interface PostListTemplateProps {
    posts: TemplatePost[];
    total: number;
    page: number;
    totalPages: number;
    slots: {
        list: ReactNode;
        pagination: ReactNode;
    };
}
export interface PostDetailTemplateProps {
    post: {
        slug: string;
        title: string;
        /** 作者展示名 */
        author: string;
        /** 发布时间（无则用创建时间） */
        date: Date;
        /** 浏览量 */
        views: number;
        /** 预计阅读时间（分钟，宿主统一估算，至少 1） */
        readingMinutes: number;
        /** 正文字数（中日韩按字计，英文按词计） */
        wordCount: number;
        category: {
            name: string;
            slug: string;
        } | null;
        tags: {
            name: string;
            slug: string;
        }[];
        coverImage: string | null;
        allowComment: boolean;
    };
    html: string;
    commentsCount: number;
    slots: {
        tocMobile: ReactNode;
        tocDesktop: ReactNode;
        comments: ReactNode;
        contentBlocks: ReactNode;
        related: ReactNode;
    };
}
export interface PageTemplateProps {
    page: {
        title: string;
        summary: string | null;
        html: string;
        sidebarHtml: string | null;
        showSidebar: boolean;
    };
    slots: {
        contentBlocks: ReactNode;
    };
}
export interface ArchiveTemplateProps {
    total: number;
    years: {
        year: number;
        posts: {
            id: string;
            title: string;
            slug: string;
            date: Date;
        }[];
    }[];
}
export interface CategoriesTemplateProps {
    categories: {
        id: string;
        name: string;
        slug: string;
        description: string | null;
        count: number;
    }[];
}
export interface CategoryTemplateProps {
    category: {
        name: string;
        slug: string;
        description: string | null;
    };
    posts: TemplatePost[];
    slots: {
        list: ReactNode;
    };
}
export interface TagsTemplateProps {
    tags: {
        id: string;
        name: string;
        slug: string;
        count: number;
    }[];
}
export interface TagTemplateProps {
    tag: {
        name: string;
        slug: string;
    } | null;
    posts: TemplatePost[];
    slots: {
        list: ReactNode;
    };
}
export interface SearchTemplateProps {
    query: string;
    results: {
        id: string;
        title: string;
        slug: string;
        summary: string | null;
        snippet: string;
    }[];
    slots: {
        form: ReactNode;
    };
}
export interface MomentsTemplateProps {
    moments: TemplateMoment[];
    slots: {
        list: ReactNode;
    };
}
export interface MomentTemplateProps {
    moment: TemplateMoment;
    prev: {
        id: string;
        content: string;
    } | null;
    next: {
        id: string;
        content: string;
    } | null;
    slots: {
        lightbox: ReactNode;
    };
}
export interface LinksTemplateProps {
    links: {
        id: string;
        name: string;
        url: string;
        logo: string | null;
        description: string | null;
    }[];
    slots: {
        list: ReactNode;
    };
}
export interface GalleryTemplateProps {
    galleries: {
        id: string;
        title: string;
        slug: string;
        description: string | null;
        coverImage: string | null;
        count: number;
    }[];
    slots: {
        list: ReactNode;
    };
}
export interface PhotoTemplateProps {
    gallery: {
        title: string;
        description: string | null;
    };
    photos: {
        url: string;
        title: string | null;
        width: number | null;
        height: number | null;
    }[];
    slots: {
        grid: ReactNode;
    };
}
export interface ErrorTemplateProps {
    status: number;
    title: string;
    message: string;
}
/** 主题自定义路由声明（theme.json 的 routes 字段，0.3.4 起支持） */
export interface ThemeRouteDef {
    /** 路由路径（相对 /t/ 前缀），如 "timeline" 对应 /t/timeline */
    path: string;
    /** 页面标题（generateMetadata 使用） */
    title: string;
    /** 保留字段：当前宿主统一 SSR 渲染（'use client' 组件由注册表支持水合），暂未实现客户端-only 加载 */
    ssr?: boolean;
}
/** 主题自定义路由模板 Props（templates/routes/<name>.tsx） */
export interface ThemeRouteTemplateProps {
    site: TemplateSite;
    /** 当前主题合并后的配置（configSchema 默认值 + 用户配置） */
    config: Record<string, any>;
}
/** 模板名 → Props 映射，主题作者可据此实现对应模板 */
export interface ThemeTemplateMap {
    layout: LayoutTemplateProps;
    home: HomeTemplateProps;
    'post-list': PostListTemplateProps;
    post: PostDetailTemplateProps;
    'post-detail': PostDetailTemplateProps;
    page: PageTemplateProps;
    archive: ArchiveTemplateProps;
    categories: CategoriesTemplateProps;
    category: CategoryTemplateProps;
    tags: TagsTemplateProps;
    tag: TagTemplateProps;
    search: SearchTemplateProps;
    moments: MomentsTemplateProps;
    moment: MomentTemplateProps;
    links: LinksTemplateProps;
    gallery: GalleryTemplateProps;
    photo: PhotoTemplateProps;
    error: ErrorTemplateProps;
}
export type ThemeTemplateName = keyof ThemeTemplateMap;
/** 旧名兼容：文章详情模板组件 */
export type PostDetailTemplate = ComponentType<PostDetailTemplateProps>;
/** 旧名兼容：系统模板名 */
export type SystemTemplateName = ThemeTemplateName;
/** 旧名兼容：文章详情模板中的文章数据 */
export type SystemTemplatePost = PostDetailTemplateProps['post'];
/** 单个主题模板组件类型 */
export type ThemeTemplateComponent<Name extends ThemeTemplateName> = ComponentType<ThemeTemplateMap[Name]>;
