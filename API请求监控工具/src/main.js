  // 清空历史记录
  //测试版本新增
  function clearHistory() {
    requestHistory = [];
    consoleLogs = []; // 清空控制台日志
    pendingConsoleLogs = []; // 丢弃尚未渲染的日志，避免清空后又冒出来

    // 立即清除落盘历史并取消 pending debounce
    persistRequestHistoryNow("[]");

    updateRequestList();
    updateConsoleLogs(); // 更新控制台日志显示

    // 关闭详情抽屉并重置选中
    closeDetailDrawer();
  }

  // 恢复历史记录时做基本清洗：丢弃结构异常的条目，避免渲染报错
  function sanitizeRestoredHistory(list) {
    if (!Array.isArray(list)) return [];
    return list
      .filter((item) => item && typeof item === "object" && (item.id != null || item.url))
      .map((item) => {
        const copy = Object.assign({}, item);
        if (copy.id == null) copy.id = String(Date.now() + Math.random());
        if (copy.headers == null) copy.headers = {};
        if (copy.responseHeaders == null) copy.responseHeaders = {};
        return copy;
      })
      .slice(0, MAX_HISTORY_SIZE);
  }

  // 确保在DOM加载完成后初始化
  function initializeScript() {
    // 获取监控关键字列表
    getMonitorKeywords();

    // 从GM_getValue加载保存的请求历史记录
    try {
      const savedHistory = GM_getValue("apiRequestHistory", "[]");
      if (savedHistory) {
        requestHistory = sanitizeRestoredHistory(
          typeof savedHistory === "string" ? JSON.parse(savedHistory) : savedHistory
        );
        console.log(`已恢复 ${requestHistory.length} 条API请求历史记录`);
      }
    } catch (e) {
      console.error("加载请求历史失败:", e);
      requestHistory = [];
    }

    // 添加调试日志
    console.log(
      `API监控工具已加载 - 监控关键字: ${monitorKeywords.join(", ")}`
    );

    // 页面卸载（含 401/403 跳登录页、刷新）前把内存历史立即落盘，
    // 避免只依赖 debounce 导致刚记录的请求随页面丢失。
    window.addEventListener("pagehide", flushRequestHistoryNow);
    window.addEventListener("beforeunload", flushRequestHistoryNow);

    // 恢复保存的监控状态
    restoreMonitoringState();
    // 加载解密配置（解析并缓存私钥）
    applyDecryptConfig(getDecryptConfig());
    // 初始化菜单
    initializeMenu();

    // 始终创建状态图标
    createStatusIcon();

    // 如果之前保存的状态是开启的，恢复监控
    if (isMonitoring) {
      console.log("根据保存的状态恢复监控");
      createMonitorWindow();
      // startMonitoring函数已经包含了console方法的拦截，无需重复添加
      startMonitoring();
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", initializeScript);
  } else {
    initializeScript();
  }
