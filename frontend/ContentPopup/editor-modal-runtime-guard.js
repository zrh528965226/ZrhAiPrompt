// Shared runtime guard for Blog/News editor modal pages.

(function initEditorModalRuntimeGuard() {
  window.createEditorModalRuntimeGuard = function createEditorModalRuntimeGuard(config = {}) {
    const {
      loadErrorFlag,
      requiredFunctions = [],
      errorTitle = '编辑器弹窗运行时缺失:',
      toastMessage = '编辑器组件加载失败，刷新页面后重试',
      fallbackMessage = '编辑器弹窗组件未正确加载',
      actions = {},
      onReason,
      onMissingFunction,
      onVerifySuccess
    } = config;

    function getLoadError() {
      return !!(loadErrorFlag && window[loadErrorFlag]);
    }

    function verify(options = {}) {
      const { notify = false } = options;
      const missing = requiredFunctions.filter((name) => typeof window[name] !== 'function');
      const ok = !getLoadError() && !missing.length;
      if (ok) {
        if (typeof onVerifySuccess === 'function') onVerifySuccess();
        return true;
      }

      const reason = getLoadError() ? 'script-load-error' : `missing:${missing.join(',')}`;
      console.error(errorTitle, reason);
      if (typeof onReason === 'function') onReason(reason, missing);
      if (notify && typeof window.showToast === 'function') {
        window.showToast(toastMessage);
      }
      return false;
    }

    function installFallbacks() {
      const fallback = (actionLabel) => () => {
        verify({ notify: true });
        console.error(`${actionLabel}不可用：${fallbackMessage}`);
      };

      Object.entries(actions).forEach(([name, actionLabel]) => {
        if (typeof window[name] !== 'function') {
          window[name] = fallback(actionLabel);
          if (typeof onMissingFunction === 'function') onMissingFunction(name, actionLabel);
        }
      });
    }

    function init(options = {}) {
      installFallbacks();
      verify(options);
    }

    return {
      verify,
      installFallbacks,
      init
    };
  };
})();
