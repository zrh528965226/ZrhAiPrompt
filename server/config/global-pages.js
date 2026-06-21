const GLOBAL_PAGE_VISIBILITY_SETTING_KEY = 'global_visible_pages';

const GLOBAL_FRONTEND_PAGE_GROUPS = [
    {
        id: 'home',
        title: '首页与视图',
        pages: [
            { path: 'index.html', label: '首页' },
            { path: 'IndexView.html', label: '视图1' },
            { path: 'timeline.html', label: '时间轴视图' }
        ]
    },
    {
        id: 'media',
        title: '媒体与内容',
        pages: [
            { path: 'ZmtView.html', label: 'ZmtView' },
            { path: 'blog.html', label: '博客' },
            { path: 'News.html', label: 'News' },
            { path: 'ContentPopup/BasePop.html', label: '内容弹窗 BasePop' },
            { path: 'ContentPopup/Compare.html', label: '内容弹窗 Compare' },
            { path: 'ContentPopup/Headlines.html', label: '内容弹窗 Headlines' }
        ]
    },
    {
        id: 'ai',
        title: 'AI 与图库',
        pages: [
            { path: 'Ai.html', label: 'Ai' },
            { path: 'ImgAll.html', label: 'ImgAll' },
            { path: 'AiDrawing.html', label: 'Ai绘图' },
            { path: 'AiTest.html', label: 'AiTest' },
            { path: 'Aiimg.html', label: 'Aiimg' },
            { path: 'ImgCopy.html', label: 'ImgCopy' },
            { path: 'AllApi.html', label: 'AllApi' }
        ]
    },
    {
        id: 'tools',
        title: '工具与白板',
        pages: [
            { path: 'ViewMD.html', label: 'MD 工具' },
            { path: '260508BaiBan/index.html', label: '白板首页' },
            { path: '260508BaiBan/storage.html', label: '白板存储' },
            { path: '260508BaiBan/admin.html', label: '白板管理页' },
            { path: '260508BaiBan/pageB.html', label: '白板 PageB' },
            { path: '260508BaiBan/pageC.html', label: '白板 PageC' },
            { path: '260508BaiBan/pageD.html', label: '白板 PageD' }
        ]
    },
    {
        id: 'schedule',
        title: '日程与计划',
        pages: [
            { path: 'richen/schedule.html', label: '月日程' },
            { path: 'richen/index.html', label: '月历日程表' },
            { path: 'richen/year.html', label: '年视图' },
            { path: 'richen/year_stats.html', label: '年统计' },
            { path: 'richen/year_fields.html', label: '年领域' }
        ]
    },
    {
        id: 'manage',
        title: '管理页面',
        pages: [
            { path: 'users.html', label: '管理中心', locked: true },
            { path: 'manage.html', label: '首页管理' }
        ]
    }
];

const GLOBAL_FRONTEND_PAGE_PATHS = GLOBAL_FRONTEND_PAGE_GROUPS.flatMap((group) =>
    group.pages.map((page) => page.path)
);

const GLOBAL_FRONTEND_LOCKED_PAGE_PATHS = GLOBAL_FRONTEND_PAGE_GROUPS.flatMap((group) =>
    group.pages.filter((page) => page.locked).map((page) => page.path)
);

function createDefaultGlobalVisiblePages() {
    return GLOBAL_FRONTEND_PAGE_PATHS.slice();
}

module.exports = {
    GLOBAL_PAGE_VISIBILITY_SETTING_KEY,
    GLOBAL_FRONTEND_PAGE_GROUPS,
    GLOBAL_FRONTEND_PAGE_PATHS,
    GLOBAL_FRONTEND_LOCKED_PAGE_PATHS,
    createDefaultGlobalVisiblePages
};
