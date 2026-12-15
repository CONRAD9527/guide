/**
 * DeepSeek Harness 宿主桥接层
 * 负责自动获取宿主可用模型、转发聊天补全请求，并在非宿主独立调试时提供平滑降级。
 */
(function (global) {
  const DEFAULT_HARNESS_ENDPOINT = 'http://127.0.0.1:18080/v1/chat/completions';

  const HarnessBridge = {
    isHarnessEnv: false,
    availableModels: ['deepseek-chat', 'deepseek-reasoner'],
    endpoint: DEFAULT_HARNESS_ENDPOINT,

    async init() {
      // 1. 检测 DeepSeek Harness 注入的原生 SDK 对象
      if (global.deepseekHarness && typeof global.deepseekHarness.getModels === 'function') {
        this.isHarnessEnv = true;
        try {
          const models = await global.deepseekHarness.getModels();
          if (Array.isArray(models) && models.length > 0) {
            this.availableModels = models.map(m => (typeof m === 'string' ? m : m.id));
          }
        } catch (err) {
          console.warn('[HarnessBridge] 获取宿主模型列表失败，使用默认锁定列表:', err);
        }
      } else {
        // 2. 检测 URL 参数或本地存储中的 Harness 网关配置
        const params = new URLSearchParams(global.location.search);
        const injectedEndpoint = params.get('harness_endpoint') || localStorage.getItem('ds_harness_endpoint');
        if (injectedEndpoint) {
          this.endpoint = injectedEndpoint;
          this.isHarnessEnv = true;
        }
      }
      return {
        isHarnessEnv: this.isHarnessEnv,
        models: this.availableModels,
        endpoint: this.endpoint
      };
    },

    async chatCompletion({ model, messages, temperature = 0.7 }) {
      // 优先走 DeepSeek Harness 原生 JS Bridge
      if (global.deepseekHarness && typeof global.deepseekHarness.chat === 'function') {
        const res = await global.deepseekHarness.chat({ model, messages, temperature });
        return res?.content || res?.choices?.[0]?.message?.content || '';
      }

      // 其次走 Harness 本地 OpenAI 兼容端点
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 8000);
      try {
        const response = await fetch(this.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: controller.signal,
          body: JSON.stringify({ model, messages, temperature })
        });
        clearTimeout(timer);
        if (!response.ok) throw new Error(`HTTP ${response.status}`);
        const data = await response.json();
        return data?.choices?.[0]?.message?.content?.trim() || '';
      } catch (err) {
        clearTimeout(timer);
        throw err;
      }
    }
  };

  global.HarnessBridge = HarnessBridge;
})(window);