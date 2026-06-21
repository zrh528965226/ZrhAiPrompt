# Debug Session: index-delete-request-error [FIXED]

## 症状
- 首页右键删除卡片后，用户看到一个包含 `request is` 的异常提示。
- 预期应只出现正常的删除/回收站提示，不应出现额外报错。

## 当前假设
1. 首页删除后触发的某个前端异步请求失败，错误对象被直接展示，文本里包含 `request is ...`。
2. 删除成功后联动刷新的某个函数继续发起请求，其中有脚本引用了未定义的 `request` 变量，导致浏览器报 `request is not defined`。
3. 不是首页删除主流程本身，而是公共脚本、扩展脚本或埋点脚本在删除后被动触发并抛错。
4. 服务端接口返回了非预期字符串或 HTML，前端在解析/提示时截断成了 `request is ...`。
5. 删除后的二次动作，例如活动日志、刷新列表或回收站更新，其中一个分支抛错并被用户误认为删除失败。

## 计划
- 给首页删除链路加最小化运行时埋点，只记录删除主流程、刷新流程和日志流程的关键节点。
- 复现一次删除，抓到真实报错文本和来源脚本。
- 依据证据判断根因，再做最小修复。

## 证据
- 已确认删除接口本身成功：`moveItemToRecycle:response` 返回 `200 OK`。
- 已确认删除后的列表刷新请求本身成功：`loadPromptsFromServer:success` 已记录到分页数据。
- 已确认异常发生在刷新完成后的前端脚本阶段，而不是接口阶段：运行时日志捕获到 `unhandled rejection`，消息为 `requestId is not defined`。
- 堆栈指向 `frontend/index.html` 的 `loadPromptsFromServer()` 尾部 `finally` 区域，说明是一个作用域错误。

## 根因
- `loadPromptsFromServer()` 中的 `requestId` 使用 `const` 声明在 `try` 代码块内，但函数尾部还保留了一个空的 `finally`，其中再次访问 `requestId`。
- 当删除后触发列表刷新时，`finally` 执行并访问不到该块级变量，于是抛出 `requestId is not defined`，用户看到的提示被截断成了 `request is ...`。

## 修复
- 删除无实际作用的空 `finally` 块，避免刷新完成后再访问越界变量。
- 业务删除逻辑、删除接口、回收站行为均未改动，只修复异常来源。

## 验证
- 用户已按原路径再次右键删除卡片，确认不再出现 `request is` 提示。

## 清理
- 已移除 `frontend/index.html` 中用于本次排查的运行时埋点代码。
- 已停止本次调试会话对应的本地 Debug Server 进程。
- 已尝试删除调试产物，但当前环境的删除工具在“移动到回收站”阶段失败，因此保留了最小化的会话文件，并清空了 `.dbg` 中的会话日志内容。
