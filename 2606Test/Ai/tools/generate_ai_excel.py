from pathlib import Path

from openpyxl import Workbook
from openpyxl.styles import Alignment, Border, Font, PatternFill, Side
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation


OUT = Path(__file__).resolve().parents[1] / "Ai.html测试用例.xlsx"

HEADERS = [
    "用例ID",
    "功能模块",
    "测试点",
    "前置条件",
    "操作步骤",
    "预期结果",
    "优先级",
    "测试类型",
    "适合接口自动化",
    "适合UI自动化",
    "自动化脚本建议",
    "备注",
]

ROWS = [
    ["AI-001", "访问与权限", "未登录访问 Ai.html 自动跳转登录", "清空浏览器登录态", "打开 /Ai.html", "跳转到 login.html 或出现登录页", "P0", "功能/安全", "否", "是", "Playwright: auth redirect", "权限入口冒烟"],
    ["AI-002", "访问与权限", "管理员登录后可进入 Ai.html", "存在管理员账号", "登录后打开 /Ai.html", "模型区、输入区、输出区可见", "P0", "功能", "否", "是", "Playwright: loginAndOpenAi", "首屏核心"],
    ["AI-003", "访问与权限", "普通用户登录后页面可访问性", "存在普通账号", "普通用户登录并打开 /Ai.html", "页面按权限正常展示或限制敏感配置", "P1", "权限", "部分", "是", "Playwright + settings api", "需按真实权限策略确认"],
    ["AI-004", "首屏布局", "桌面端无横向溢出", "已登录", "1440x900 打开 Ai.html", "document/body scrollWidth 不超过 viewport", "P1", "兼容性", "否", "是", "Playwright viewport check", "布局回归"],
    ["AI-005", "首屏布局", "移动端无横向溢出", "已登录", "390x844 打开 Ai.html", "页面无横向滚动，控件不重叠", "P1", "兼容性", "否", "是", "Playwright mobile viewport", "移动端回归"],
    ["AI-006", "稳定性", "浏览器 console 无错误", "已登录", "打开页面并等待初始化", "无 console.error", "P1", "稳定性", "否", "是", "Playwright console listener", "第三方资源失败需关注"],
    ["AI-007", "模型选择", "默认模型选中状态正确", "已登录", "打开页面观察模型复选框", "默认 DeepSeek 选中，已选模型文本同步", "P0", "功能", "否", "是", "Playwright checkbox assertion", "防止默认配置退化"],
    ["AI-008", "模型选择", "取消/选择模型后文案同步", "已登录", "取消 DeepSeek，选择 MiniMax", "已选模型文本更新", "P1", "功能", "否", "是", "Playwright checkbox", "UI状态联动"],
    ["AI-009", "运行参数", "运行模式可切换", "已登录", "选择 fastest/all", "select value 正确保存", "P1", "功能", "否", "是", "Playwright selectOption", ""],
    ["AI-010", "运行参数", "对话模式可切换", "已登录", "选择 single/multi", "select value 正确保存", "P1", "功能", "否", "是", "Playwright selectOption", ""],
    ["AI-011", "运行参数", "响应格式可切换", "已登录", "选择 markdown/json", "select value 正确保存", "P1", "功能", "否", "是", "Playwright selectOption", ""],
    ["AI-012", "运行参数", "temperature 边界值", "已登录", "输入 0、0.7、2", "控件接受合法范围，生成请求使用对应值", "P2", "边界", "否", "是", "Playwright + request mock", "建议后续加请求拦截"],
    ["AI-013", "运行参数", "maxTokens 边界值", "已登录", "输入 1、600、极大值", "合法值可用，异常值有浏览器/业务限制", "P2", "边界", "否", "是", "Playwright", ""],
    ["AI-014", "提示词输入", "系统提示词可编辑", "已登录", "修改 systemPrompt", "内容可输入并参与生成参数", "P1", "功能", "否", "是", "Playwright", "可配合 mock 验证 payload"],
    ["AI-015", "提示词输入", "用户输入为空拦截", "已登录", "清空 userInput 点击生成", "日志提示输入不能为空，不发起模型调用", "P0", "功能", "否", "是", "Playwright", "当前脚本已覆盖"],
    ["AI-016", "Provider配置", "DeepSeek Key 为空拦截", "已登录，选中 DeepSeek", "清空 deepseekKey 点击生成", "日志提示 Key 未填，不调用外部接口", "P0", "功能", "否", "是", "Playwright", "避免真实扣费"],
    ["AI-017", "Provider配置", "配置保存接口成功", "管理员登录", "POST /api/settings/ai_config", "返回成功，敏感字段按权限保存", "P1", "接口", "是", "否", "API runner 可增加手动开关", "默认跳过写配置保护真实数据"],
    ["AI-018", "Provider配置", "配置读取接口成功", "已登录", "GET /api/settings/ai_config", "返回 200 和配置对象", "P0", "接口", "是", "部分", "API runner", "当前脚本已覆盖"],
    ["AI-019", "文件上传", "txt 文件上传解析", "已登录", "上传 .txt 文件", "文件列表出现，预览内容正确", "P1", "功能", "否", "是", "Playwright setInputFiles", "当前脚本已覆盖"],
    ["AI-020", "文件上传", "预览内容追加到输入框", "已上传文件", "点击追加解析内容", "userInput 包含文件内容", "P1", "功能", "否", "是", "Playwright", "当前脚本已覆盖"],
    ["AI-021", "文件上传", "预览内容覆盖输入框", "已上传文件且输入框已有文本", "点击覆盖输入", "userInput 被文件内容替换", "P1", "功能", "否", "是", "Playwright", "当前脚本已覆盖"],
    ["AI-022", "文件上传", "清空上传文件", "已上传文件", "点击清空文件", "文件数量归零，预览清空", "P1", "功能", "否", "是", "Playwright", "当前脚本已覆盖"],
    ["AI-023", "文件上传", "不支持文件类型提示", "已登录", "上传未知扩展文件", "给出不支持或无法解析提示", "P2", "异常", "否", "是", "Playwright", "建议补充"],
    ["AI-024", "生成任务", "点击生成按钮状态切换", "已填输入和 mock key", "点击生成", "运行中按钮禁用，停止按钮可用", "P1", "功能", "否", "是", "Playwright + route mock", "后续可用 mock 覆盖"],
    ["AI-025", "生成任务", "停止生成", "任务运行中", "点击停止", "请求中断或状态恢复", "P1", "功能", "否", "是", "Playwright + mock delay", ""],
    ["AI-026", "生成任务", "多模型最快返回模式", "配置 mock provider", "选择 fastest 运行", "首个成功响应展示，其它请求按设计停止或忽略", "P2", "集成", "否", "是", "Playwright route mock", "真实外部接口不建议自动跑"],
    ["AI-027", "生成任务", "多模型全部返回模式", "配置 mock provider", "选择 all 运行", "多个模型结果均展示或汇总", "P2", "集成", "否", "是", "Playwright route mock", ""],
    ["AI-028", "输出区", "TXT 导出", "输出区有内容", "点击导出 TXT", "下载 ai_output.txt", "P1", "功能", "否", "是", "Playwright download", "当前脚本已覆盖"],
    ["AI-029", "输出区", "HTML 导出", "输出区有内容", "点击导出 HTML", "下载 ai_output.html", "P1", "功能", "否", "是", "Playwright download", "当前脚本已覆盖"],
    ["AI-030", "输出区", "复制输出", "输出区有内容", "点击复制", "剪贴板写入成功或提示成功", "P2", "功能", "否", "是", "Playwright clipboard permission", "可后续补充"],
    ["AI-031", "导入博客", "打开导入博客弹窗", "输出区有内容", "点击导入博客", "弹窗打开，正文带入输出内容", "P1", "功能", "否", "是", "Playwright", "当前脚本已覆盖"],
    ["AI-032", "导入博客", "保存博客成功", "管理员登录，弹窗已填", "POST /api/blogs/item 或点击保存", "博客保存成功", "P0", "接口/功能", "是", "是", "API runner + Playwright", "接口脚本已覆盖临时博客"],
    ["AI-033", "导入博客", "博客保存字段校验", "管理员登录", "提交空 item 或缺标题", "返回 400 或页面提示", "P0", "接口/异常", "是", "部分", "API runner", "当前脚本已覆盖空 body"],
    ["AI-034", "AI日志", "保存 AI 日志成功", "已登录", "POST /api/ai/logs 完整字段", "返回 200，写入日志", "P0", "接口", "是", "否", "API runner", "当前脚本已覆盖"],
    ["AI-035", "AI日志", "保存 AI 日志缺字段失败", "已登录", "POST /api/ai/logs 缺必填字段", "返回 400", "P0", "接口/异常", "是", "否", "API runner", "当前脚本已覆盖"],
    ["AI-036", "AI日志", "AI 日志列表查询", "已登录且有日志", "GET /api/ai/logs?limit=10", "返回数组结构", "P0", "接口", "是", "部分", "API runner", "当前脚本已覆盖"],
    ["AI-037", "AI日志", "AI 日志月份筛选刷新", "已登录", "选择当前月份点击刷新", "日志区域刷新且页面不报错", "P1", "功能", "是", "是", "API runner + Playwright", "当前脚本已覆盖"],
    ["AI-038", "安全", "未登录访问 AI 日志接口", "无 token", "GET/POST /api/ai/logs", "返回 401/403", "P0", "安全", "是", "否", "API runner", "当前脚本已覆盖"],
    ["AI-039", "回归", "关键控件 ID 稳定性", "已登录", "检查关键控件 selector", "关键控件存在，自动化脚本不失效", "P1", "回归", "否", "是", "Playwright smoke", ""],
]


def main() -> None:
    wb = Workbook()
    ws = wb.active
    ws.title = "AiCases"
    ws.append(HEADERS)
    for row in ROWS:
        ws.append(row)

    header_fill = PatternFill("solid", fgColor="1F4E78")
    header_font = Font(color="FFFFFF", bold=True)
    thin = Side(style="thin", color="D9E2F3")
    for cell in ws[1]:
        cell.fill = header_fill
        cell.font = header_font
        cell.alignment = Alignment(horizontal="center", vertical="center")
        cell.border = Border(top=thin, left=thin, right=thin, bottom=thin)

    widths = [12, 16, 28, 28, 38, 38, 10, 14, 16, 16, 28, 22]
    for i, width in enumerate(widths, 1):
        ws.column_dimensions[get_column_letter(i)].width = width
    for row in ws.iter_rows(min_row=2):
        for cell in row:
            cell.alignment = Alignment(vertical="top", wrap_text=True)
            cell.border = Border(top=thin, left=thin, right=thin, bottom=thin)

    ws.freeze_panes = "A2"
    ws.auto_filter.ref = ws.dimensions
    for col, values in {
        "G": "P0,P1,P2,P3",
        "I": "是,否,部分",
        "J": "是,否,部分",
    }.items():
        validation = DataValidation(type="list", formula1=f'"{values}"', allow_blank=False)
        ws.add_data_validation(validation)
        validation.add(f"{col}2:{col}{ws.max_row}")

    summary = wb.create_sheet("Summary")
    summary.append(["分类", "数量"])
    summary_rows = [
        ["总用例数", len(ROWS)],
        ["适合接口自动化", sum(1 for row in ROWS if row[8] in ("是", "部分"))],
        ["适合UI自动化", sum(1 for row in ROWS if row[9] in ("是", "部分"))],
        ["P0", sum(1 for row in ROWS if row[6] == "P0")],
        ["P1", sum(1 for row in ROWS if row[6] == "P1")],
        ["P2", sum(1 for row in ROWS if row[6] == "P2")],
    ]
    for item in summary_rows:
        summary.append(item)
    for cell in summary[1]:
        cell.fill = header_fill
        cell.font = header_font
    summary.column_dimensions["A"].width = 24
    summary.column_dimensions["B"].width = 12

    wb.save(OUT)
    print(OUT)


if __name__ == "__main__":
    main()
