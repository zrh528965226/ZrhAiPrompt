// nav.js — 全站统一导航（一处维护）
// ✅ 兼容根目录和子文件夹中的页面
// ✅ 修改指南：
//   1. NAV_ITEMS 的 file 字段：填相对于项目根目录的路径
//   2. activeKey 的 map：把子文件夹页面的文件名(小写,不含.html)映射到对应 key
(function(){
  // 注入 iframe 样式，适配新版 UI
  if (window !== window.top) {
      const style = document.createElement('style');
      style.innerHTML = `
          body { background: #ffffff !important; padding: 20px 14px 32px !important; }
          #appNav, .navBox { display: none !important; }
          .wrap { max-width: 100% !important; padding: 0 10px; }
          :root {
              --border: #e2e8f0 !important;
              --accent: #111827 !important;
              --text: #1D1D1F !important;
              --muted: #86868B !important;
              --radius: 18px !important;
              --shadow: 0 4px 24px rgba(0,0,0,0.04) !important;
              --shadow2: 0 12px 32px rgba(0,0,0,0.08) !important;
          }
          .btn { border-radius: 10px !important; }
          .day { border-radius: 14px !important; }
          .toolbar, .yearBar { border-radius: 14px !important; }
          .modal { border-radius: 18px !important; }
          
          /* 改进方案：使用 Grid 布局更精准地控制两列布局 */
          body { display: grid !important; grid-template-columns: 77.77% 22.22%; grid-template-rows: auto auto; gap: 0 16px; padding-right: 14px !important; }
          .wrap { grid-column: 1; grid-row: 1 / span 2; width: 100% !important; max-width: 100% !important; padding: 0 !important; }
          .leftShowCol { grid-column: 2; grid-row: 1; position: static !important; width: 100% !important; max-width: 100% !important; max-height: none !important; margin-top: 0 !important; display: flex !important; flex-direction: column !important; gap: 16px !important; }
          .floatCol { grid-column: 2; grid-row: 2; position: static !important; width: 100% !important; max-width: 100% !important; max-height: none !important; display: flex !important; flex-direction: column !important; margin-top: 16px !important; align-items: stretch !important; gap: 16px !important; }
          
          .leftShowCol aside, .floatCol aside { flex: none !important; width: 100% !important; border: 1px solid var(--border) !important; box-shadow: none !important; background: #f8fafc !important; }
          .showList { max-height: none !important; overflow: visible !important; }
          .noteTa { min-height: 150px !important; }
          .statList { max-height: none !important; overflow: visible !important; }
          
          /* 调整顺序：当月统计(leftShowCol), 统计(floatCol 第1个), 备注(floatCol 第2个) */
          .floatCol aside:nth-child(1) { order: 2; /* 备注放最后 */ }
          .floatCol aside:nth-child(2) { order: 1; /* 统计放中间 */ }
          
          /* 隐藏各个页面的主标题 */
          .title { display: none !important; }
          
          /* 修复图3：统计总览左侧悬浮窗放底部，并将横向列表改为垂直列表 */
          .leftYearCol { order: 2; position: static !important; width: 100% !important; flex-direction: column !important; gap: 16px !important; margin-top: 20px !important; }
          .leftYearCol aside { flex: none !important; width: 100% !important; box-shadow: none !important; border: 1px solid var(--border) !important; background: #f8fafc !important; margin-bottom: 0 !important; }
          .yearShowList { max-height: 400px !important; overflow-y: auto !important; overflow-x: hidden !important; display: flex !important; flex-direction: column !important; flex-wrap: nowrap !important; gap: 10px !important; }
          .yearShowList > div { flex: none !important; width: 100% !important; min-width: 0 !important; }
      `;
      document.head.appendChild(style);
  }

  // --- 配置项：定义导航栏中的按钮名称、唯一标识及对应的文件路径 ---
  const NAV_ITEMS = [
    { key: "year",        label: "📒备注",  file: "year.html" },
    { key: "month",       label: "🗓️日程",  file: "index.html" },
    { key: "year_stats",  label: "📊统计",  file: "year_stats.html" },
    { key: "year_fields", label: "🔎字段",  file: "year_fields.html" },
    { key: "page_a",      label: "📌All",   file: "../260302Html/260312All.html" },
    { key: "page_b",      label: "📌B",     file: "page_b.html" },
    { key: "page_c",      label: "📌C",     file: "page_c.html" },
    { key: "page_d",      label: "📌D",     file: "page_d.html" },
  ];

  // ========= 路径工具 =========
// 获取当前正在运行的 HTML 文件名（转为小写，处理末尾斜杠）
  function currentFile(){
    const f = (location.pathname.split("/").pop() || "").toLowerCase();
    return f || "index.html";
  }
  // 检测当前页面在项目中的深度（通过 script 标签的 ../ 数量来判断）
  // 作用：让子文件夹中的页面也能准确找到根目录的文件
  // 计算当前页面相对于项目根目录的深度
  // 原理：nav.js 始终放在根目录，子文件夹引用时写 ../nav.js
  // 所以 <script src> 里有几个 "../" 就代表当前页面在第几层子目录
  function currentDepth(){
    const scripts = document.querySelectorAll('script[src*="nav.js"]');
    for(const s of scripts){
      const src = s.getAttribute("src") || "";// 匹配路径中的 ../ 
      const matches = src.match(/\.\.\//g);
      if(matches) return matches.length; // 返回层级深度
    }
    return 0;// 0 代表在根目录
  }

  function resolveHref(rootRelativePath){
    return rootRelativePath; 
  }
// 检测当前页面的文件名模式（是否带有特殊后缀，如 _nav, _sync 等）
  function detectMode(){
    const f = currentFile();
    if(/_nav_clean(_v\d+)?\.html$/.test(f)) return "nav_clean";
    if(/_nav(_v\d+)?\.html$/.test(f)) return "nav";
    if(/_sync(_v\d+)?\.html$/.test(f)) return "sync";
    return "plain";
  }
 // 根据当前页面的文件名后缀，决定跳转目标是否也要带上相同的后缀
  function targetFor(file){
    const mode = detectMode();
    if(mode === "plain") return file;
    const baseName = file.replace(/\.html$/i,"");
    if(mode === "nav_clean") return `${baseName}_nav_clean.html`;
    if(mode === "nav") return `${baseName}_nav.html`;
    if(mode === "sync") return `${baseName}_sync.html`;
    return file;
  }
// 核心逻辑：识别当前页面应该高亮显示哪一个导航按钮
  function activeKey(){
    const f = currentFile();
    // 剔除文件名中的各种后缀和版本号，还原成原始名称
    const baseName = f
      .replace(/_nav_clean(_v\d+)?\.html$/i,"")
      .replace(/_nav(_v\d+)?\.html$/i,"")
      .replace(/_sync(_v\d+)?\.html$/i,"")
      .replace(/\.html$/i,"");
       // 建立文件名与按钮 Key 的映射关系
    const map = {
      year:"year", month:"month", year_stats:"year_stats", year_fields:"year_fields",
      index:"month",
      page_a:"page_a", page_b:"page_b", page_c:"page_c", page_d:"page_d","260312all":"page_a",
      // ✅ 子文件夹页面映射（文件名小写，不含 .html）
      // 例：如果 A 页面指向 260302Html/260312All.html，就加：
      // "260312all":"page_a"
    };
    return map[baseName] || "";
  }
// 渲染函数：将导航按钮注入到页面的 #appNav 容器中
  function mount(){
    const host = document.getElementById("appNav");
    if(!host) return;// 如果页面没准备好容器，则不执行

    const ak = activeKey();// 获取当前需要高亮的 Key
    host.innerHTML = "";// 清空容器内容

    NAV_ITEMS.forEach((item, idx)=>{
      // 在第 4 个按钮后面插入一个垂直分隔线
      if(idx === 4){
        const sep = document.createElement("div");
        sep.style.cssText = "width:1px;height:24px;background:rgba(255,255,255,.14);flex-shrink:0;";
        host.appendChild(sep);
      }
      // 创建按钮元素
      const btn = document.createElement("button");
      btn.className = "navBtn" + (item.key===ak ? " active" : "");
      btn.type = "button";
      btn.textContent = item.label;// 设置显示的文字
      // 绑定点击事件，处理路径并执行跳转
      btn.addEventListener("click", ()=>{
        const targetFile = targetFor(item.file);// 处理后缀名
        const href = resolveHref(targetFile);// 处理路径层级
        location.href = href + window.location.search;// 执行页面跳转，保留当前参数（如 ?mode=shared）
      });
      host.appendChild(btn); // 将按钮添加到导航栏容器
    });
  }
// 启动逻辑：确保在 HTML 加载完成后执行渲染
  if(document.readyState === "loading"){
    document.addEventListener("DOMContentLoaded", mount);
  }else{
    mount();
  }
})();
