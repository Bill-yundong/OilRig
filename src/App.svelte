<script>
  import DisplacementCompensation from './components/DisplacementCompensation.svelte';
  import VibrationSpectrum from './components/VibrationSpectrum.svelte';
  import AudioFeatureExtractor from './components/AudioFeatureExtractor.svelte';
  import FatigueLogger from './components/FatigueLogger.svelte';

  let activeTab = $state('displacement');
  let systemTime = $state(new Date());

  const tabs = [
    { id: 'displacement', label: '位移补偿', icon: '⚓' },
    { id: 'spectrum', label: '震动频谱', icon: '📊' },
    { id: 'audio', label: '音频特征', icon: '🎙️' },
    { id: 'logger', label: '疲劳日志', icon: '📋' }
  ];

  // 更新系统时间
  setInterval(() => {
    systemTime = new Date();
  }, 1000);

  function formatSystemTime(date) {
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }
</script>

<div class="app-container">
  <!-- 顶部导航栏 -->
  <header class="header">
    <div class="header-left">
      <div class="logo">
        <span class="logo-icon">🏗️</span>
        <span class="logo-text">OilRig Monitor</span>
      </div>
      <div class="system-info">
        <span class="system-label">海上钻井平台结构动力学监测系统</span>
        <span class="system-time">{formatSystemTime(systemTime)}</span>
      </div>
    </div>
    <div class="header-right">
      <div class="status-indicators">
        <span class="status-item">
          <span class="status-indicator normal"></span>
          <span class="status-text">系统运行正常</span>
        </span>
      </div>
    </div>
  </header>

  <!-- 标签导航 -->
  <nav class="tab-nav">
    {#each tabs as tab}
      <button
        class="tab-btn"
        class:active={activeTab === tab.id}
        on:click={() => activeTab = tab.id}
      >
        <span class="tab-icon">{tab.icon}</span>
        <span class="tab-label">{tab.label}</span>
      </button>
    {/each}
  </nav>

  <!-- 主内容区域 -->
  <main class="main-content">
    {#if activeTab === 'displacement'}
      <div class="tab-content">
        <DisplacementCompensation />
      </div>
    {:else if activeTab === 'spectrum'}
      <div class="tab-content">
        <VibrationSpectrum />
      </div>
    {:else if activeTab === 'audio'}
      <div class="tab-content">
        <AudioFeatureExtractor />
      </div>
    {:else if activeTab === 'logger'}
      <div class="tab-content">
        <FatigueLogger />
      </div>
    {/if}
  </main>

  <!-- 底部状态栏 -->
  <footer class="footer">
    <div class="footer-left">
      <span class="footer-text">© 2026 OilRig Monitoring System v1.0.0</span>
    </div>
    <div class="footer-right">
      <span class="footer-text">Svelte 5 | Canvas | Web Audio API | IndexedDB</span>
    </div>
  </footer>
</div>

<style>
  .app-container {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    background: linear-gradient(135deg, #1a1a2e 0%, #16213e 50%, #0f3460 100%);
  }

  /* 头部样式 */
  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 1rem 1.5rem;
    background: rgba(15, 25, 35, 0.95);
    border-bottom: 1px solid rgba(0, 212, 255, 0.2);
    backdrop-filter: blur(10px);
  }

  .header-left {
    display: flex;
    align-items: center;
    gap: 2rem;
  }

  .logo {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .logo-icon {
    font-size: 1.8rem;
  }

  .logo-text {
    font-size: 1.4rem;
    font-weight: bold;
    color: #00d4ff;
    letter-spacing: 1px;
  }

  .system-info {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
    padding-left: 2rem;
    border-left: 1px solid rgba(0, 212, 255, 0.2);
  }

  .system-label {
    font-size: 0.85rem;
    color: rgba(224, 224, 224, 0.7);
  }

  .system-time {
    font-size: 0.9rem;
    color: #00ff88;
    font-family: 'Courier New', monospace;
  }

  .header-right {
    display: flex;
    align-items: center;
  }

  .status-indicators {
    display: flex;
    gap: 1.5rem;
  }

  .status-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .status-text {
    font-size: 0.85rem;
    color: #e0e0e0;
  }

  /* 标签导航样式 */
  .tab-nav {
    display: flex;
    gap: 0.25rem;
    padding: 0.75rem 1.5rem;
    background: rgba(15, 25, 35, 0.9);
    border-bottom: 1px solid rgba(0, 212, 255, 0.1);
  }

  .tab-btn {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.75rem 1.5rem;
    background: transparent;
    border: none;
    border-radius: 6px 6px 0 0;
    color: rgba(224, 224, 224, 0.7);
    font-size: 0.95rem;
    cursor: pointer;
    transition: all 0.3s;
    position: relative;
  }

  .tab-btn:hover {
    background: rgba(0, 212, 255, 0.05);
    color: #00d4ff;
  }

  .tab-btn.active {
    background: rgba(0, 212, 255, 0.1);
    color: #00d4ff;
  }

  .tab-btn.active::after {
    content: '';
    position: absolute;
    bottom: 0;
    left: 0;
    right: 0;
    height: 2px;
    background: linear-gradient(90deg, #00d4ff, #00ff88);
    border-radius: 2px 2px 0 0;
  }

  .tab-icon {
    font-size: 1.1rem;
  }

  .tab-label {
    font-weight: 500;
  }

  /* 主内容区域 */
  .main-content {
    flex: 1;
    padding: 1.5rem;
    overflow-y: auto;
  }

  .tab-content {
    height: 100%;
    background: rgba(30, 41, 59, 0.8);
    border: 1px solid rgba(0, 212, 255, 0.2);
    border-radius: 8px;
    padding: 1.5rem;
    backdrop-filter: blur(10px);
  }

  /* 底部状态栏 */
  .footer {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.75rem 1.5rem;
    background: rgba(15, 25, 35, 0.95);
    border-top: 1px solid rgba(0, 212, 255, 0.1);
  }

  .footer-text {
    font-size: 0.8rem;
    color: rgba(224, 224, 224, 0.5);
  }

  /* 响应式设计 */
  @media (max-width: 1024px) {
    .header {
      flex-direction: column;
      gap: 1rem;
      align-items: flex-start;
    }

    .header-left {
      flex-wrap: wrap;
    }

    .system-info {
      padding-left: 0;
      border-left: none;
      width: 100%;
    }

    .tab-nav {
      overflow-x: auto;
      padding: 0.75rem 1rem;
    }

    .tab-btn {
      padding: 0.6rem 1rem;
      white-space: nowrap;
    }

    .main-content {
      padding: 1rem;
    }

    .tab-content {
      padding: 1rem;
    }
  }

  @media (max-width: 600px) {
    .header {
      padding: 1rem;
    }

    .logo-text {
      font-size: 1.2rem;
    }

    .tab-label {
      display: none;
    }

    .tab-btn {
      padding: 0.75rem;
    }

    .footer {
      flex-direction: column;
      gap: 0.5rem;
      text-align: center;
    }
  }

  /* 滚动条样式 */
  .main-content::-webkit-scrollbar {
    width: 8px;
  }

  .main-content::-webkit-scrollbar-track {
    background: rgba(0, 0, 0, 0.1);
    border-radius: 4px;
  }

  .main-content::-webkit-scrollbar-thumb {
    background: rgba(0, 212, 255, 0.3);
    border-radius: 4px;
  }

  .main-content::-webkit-scrollbar-thumb:hover {
    background: rgba(0, 212, 255, 0.5);
  }
</style>
