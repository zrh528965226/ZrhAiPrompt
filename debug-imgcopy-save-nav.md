[CLOSED] Debug Session: imgcopy-save-nav

Root cause and fix summary:
- `ImgCopy.html`: `openEditModal(index)` 未同步 `currentTargetIndex`，导致从卡片顶部“编辑”入口打开弹窗时，`saveCardEdit()` 命中静默返回。已在打开弹窗时写入索引，并为异常索引补充错误提示。
- `users.html`: 页面内 `GLOBAL_PAGE_VISIBILITY_SETTING_KEY` 与 `nav-auth.js` 同名全局常量冲突，导致公共导航脚本在解析阶段中断。已将管理页内常量重命名，恢复导航初始化。

Verification summary:
- `ImgCopy` 顶部“编辑”入口保存后，弹窗关闭，卡片内容更新，并在刷新后仍保留。
- `users.html` 顶部公共导航恢复渲染，`window.checkAuthAndUpdateNav` 可用，控制台不再出现重复声明异常。
