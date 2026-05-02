<script>
  import { dbManager } from '../lib/indexedDB.js';
  
  let isInitialized = $state(false);
  let isAutoLogging = $state(false);
  let logs = $state([]);
  let events = $state([]);
  let dbStats = $state({
    fatigueLogs: 0,
    sensorReadings: 0,
    events: 0,
    unacknowledgedEvents: 0
  });
  
  let fatigueStats = $state({
    total: 0,
    normal: 0,
    warning: 0,
    critical: 0,
    maxStress: 0,
    avgStress: 0,
    sensorCounts: {}
  });

  let selectedTimeRange = $state('lastHour');
  let selectedSensor = $state('all');
  let logInterval = $state(null);
  
  const sensorIds = ['SENSOR-001', 'SENSOR-002', 'SENSOR-003', 'SENSOR-004'];
  
  const timeRanges = {
    last10Minutes: 10 * 60 * 1000,
    lastHour: 60 * 60 * 1000,
    last6Hours: 6 * 60 * 60 * 1000,
    last24Hours: 24 * 60 * 60 * 1000,
    last7Days: 7 * 24 * 60 * 60 * 1000
  };

  async function init() {
    try {
      await dbManager.init();
      isInitialized = true;
      await loadAllData();
    } catch (error) {
      console.error('初始化数据库失败:', error);
    }
  }

  async function loadAllData() {
    const now = Date.now();
    const range = timeRanges[selectedTimeRange];
    const startTime = now - range;
    const sensorId = selectedSensor === 'all' ? undefined : selectedSensor;
    
    [logs, events, dbStats, fatigueStats] = await Promise.all([
      dbManager.getFatigueLogs({ startTime, endTime: now, sensorId, limit: 50 }),
      dbManager.getEvents({ startTime, endTime: now, limit: 20 }),
      dbManager.getDatabaseStats(),
      dbManager.getFatigueStats({ startTime, endTime: now, sensorId })
    ]);
  }

  function toggleAutoLogging() {
    if (isAutoLogging) {
      stopAutoLogging();
    } else {
      startAutoLogging();
    }
  }

  function startAutoLogging() {
    isAutoLogging = true;
    
    logInterval = setInterval(async () => {
      const now = Date.now();
      const sensorId = sensorIds[Math.floor(Math.random() * sensorIds.length)];
      
      const stressLevel = Math.random() * 100;
      let severity = 'normal';
      
      if (stressLevel > 80) {
        severity = 'critical';
      } else if (stressLevel > 50) {
        severity = 'warning';
      }
      
      const logData = {
        sensorId,
        stressLevel,
        severity,
        displacement: {
          x: (Math.random() - 0.5) * 50,
          y: (Math.random() - 0.5) * 50,
          z: (Math.random() - 0.5) * 10
        },
        vibration: {
          frequency: 50 + Math.random() * 100,
          amplitude: Math.random() * 0.5
        },
        temperature: 20 + Math.random() * 30,
        timestamp: now
      };
      
      try {
        await dbManager.addFatigueLog(logData);
        
        if (severity === 'critical' || (severity === 'warning' && Math.random() > 0.7)) {
          await dbManager.addEvent({
            eventType: severity === 'critical' ? 'ALARM' : 'WARNING',
            sensorId,
            message: `${severity === 'critical' ? '危急' : '警告'}: 传感器 ${sensorId} 检测到异常应力值 ${stressLevel.toFixed(1)}%`,
            severity,
            relatedLogId: null
          });
        }
        
        await loadAllData();
      } catch (error) {
        console.error('记录日志失败:', error);
      }
    }, 2000);
  }

  function stopAutoLogging() {
    isAutoLogging = false;
    if (logInterval) {
      clearInterval(logInterval);
      logInterval = null;
    }
  }

  async function acknowledgeEvent(eventId) {
    try {
      await dbManager.acknowledgeEvent(eventId);
      await loadAllData();
    } catch (error) {
      console.error('确认事件失败:', error);
    }
  }

  async function exportData() {
    try {
      const now = Date.now();
      const range = timeRanges[selectedTimeRange];
      const startTime = now - range;
      
      const data = await dbManager.exportToJSON({ startTime, endTime: now });
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `oilrig-monitoring-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      
      URL.revokeObjectURL(url);
    } catch (error) {
      console.error('导出数据失败:', error);
    }
  }

  async function clearOldData() {
    if (!confirm('确定要清除 30 天前的所有数据吗？此操作不可撤销。')) {
      return;
    }
    
    try {
      await dbManager.clearOldData(30);
      await loadAllData();
    } catch (error) {
      console.error('清除数据失败:', error);
    }
  }

  function formatTimestamp(timestamp) {
    const date = new Date(timestamp);
    return date.toLocaleString('zh-CN', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit'
    });
  }

  function getSeverityClass(severity) {
    switch (severity) {
      case 'normal': return 'status-indicator normal';
      case 'warning': return 'status-indicator warning';
      case 'critical': return 'status-indicator critical';
      default: return 'status-indicator';
    }
  }

  function getSeverityLabel(severity) {
    switch (severity) {
      case 'normal': return '正常';
      case 'warning': return '警告';
      case 'critical': return '危急';
      default: return severity;
    }
  }

  // 初始化
  init();
  
  // 自动刷新
  let refreshInterval;
  refreshInterval = setInterval(() => {
    if (isInitialized) {
      loadAllData();
    }
  }, 5000);
</script>

<div class="fatigue-logger-panel">
  <div class="header">
    <h3>结构疲劳日志记录系统</h3>
    <div class="header-controls">
      <button 
        class="control-btn {isAutoLogging ? 'active' : ''}"
        on:click={toggleAutoLogging}
      >
        {isAutoLogging ? '⏹ 停止记录' : '▶ 开始模拟记录'}
      </button>
    </div>
  </div>

  <!-- 统计面板 -->
  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">疲劳日志总数</div>
      <div class="stat-value">{dbStats.fatigueLogs.toLocaleString()}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">传感器读数</div>
      <div class="stat-value">{dbStats.sensorReadings.toLocaleString()}</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">事件数量</div>
      <div class="stat-value">{dbStats.events.toLocaleString()}</div>
    </div>
    <div class="stat-card warning-card">
      <div class="stat-label">未确认事件</div>
      <div class="stat-value warning">{dbStats.unacknowledgedEvents}</div>
    </div>
  </div>

  <!-- 疲劳统计 -->
  <div class="fatigue-stats">
    <h4>当前时间段统计</h4>
    <div class="severity-breakdown">
      <div class="severity-item">
        <span class="status-indicator normal"></span>
        <span class="severity-name">正常</span>
        <span class="severity-count">{fatigueStats.normal}</span>
        <div class="severity-bar">
          <div class="bar-fill normal-bar" style="width: {fatigueStats.total > 0 ? (fatigueStats.normal / fatigueStats.total) * 100 : 0}%"></div>
        </div>
      </div>
      <div class="severity-item">
        <span class="status-indicator warning"></span>
        <span class="severity-name">警告</span>
        <span class="severity-count">{fatigueStats.warning}</span>
        <div class="severity-bar">
          <div class="bar-fill warning-bar" style="width: {fatigueStats.total > 0 ? (fatigueStats.warning / fatigueStats.total) * 100 : 0}%"></div>
        </div>
      </div>
      <div class="severity-item">
        <span class="status-indicator critical"></span>
        <span class="severity-name">危急</span>
        <span class="severity-count">{fatigueStats.critical}</span>
        <div class="severity-bar">
          <div class="bar-fill critical-bar" style="width: {fatigueStats.total > 0 ? (fatigueStats.critical / fatigueStats.total) * 100 : 0}%"></div>
        </div>
      </div>
    </div>
    <div class="summary-stats">
      <div class="summary-item">
        <span class="summary-label">最大应力:</span>
        <span class="summary-value">{fatigueStats.maxStress.toFixed(1)}%</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">平均应力:</span>
        <span class="summary-value">{fatigueStats.avgStress.toFixed(1)}%</span>
      </div>
      <div class="summary-item">
        <span class="summary-label">总计:</span>
        <span class="summary-value">{fatigueStats.total} 条</span>
      </div>
    </div>
  </div>

  <!-- 过滤器 -->
  <div class="filters">
    <div class="filter-group">
      <label>时间范围:</label>
      <select bind:value={selectedTimeRange} on:change={loadAllData}>
        <option value="last10Minutes">最近 10 分钟</option>
        <option value="lastHour">最近 1 小时</option>
        <option value="last6Hours">最近 6 小时</option>
        <option value="last24Hours">最近 24 小时</option>
        <option value="last7Days">最近 7 天</option>
      </select>
    </div>
    <div class="filter-group">
      <label>传感器:</label>
      <select bind:value={selectedSensor} on:change={loadAllData}>
        <option value="all">全部传感器</option>
        {#each sensorIds as sensorId}
          <option value={sensorId}>{sensorId}</option>
        {/each}
      </select>
    </div>
    <div class="filter-group actions">
      <button class="control-btn" on:click={loadAllData}>🔄 刷新</button>
      <button class="control-btn" on:click={exportData}>📥 导出数据</button>
      <button class="control-btn danger" on:click={clearOldData}>🗑 清理旧数据</button>
    </div>
  </div>

  <!-- 事件列表 -->
  {#if events.length > 0}
    <div class="events-section">
      <h4>最近事件 ({events.length})</h4>
      <div class="events-list">
        {#each events as event}
          <div class="event-item" class:unacknowledged={!event.acknowledged}>
            <div class="event-header">
              <span class={getSeverityClass(event.severity)}></span>
              <span class="event-type">{event.eventType}</span>
              <span class="event-time">{formatTimestamp(event.timestamp)}</span>
              {#if !event.acknowledged}
                <button class="acknowledge-btn" on:click={() => acknowledgeEvent(event.id)}>
                  ✓ 确认
                </button>
              {/if}
            </div>
            <div class="event-message">{event.message}</div>
            <div class="event-sensor">传感器: {event.sensorId}</div>
          </div>
        {/each}
      </div>
    </div>
  {/if}

  <!-- 日志列表 -->
  <div class="logs-section">
    <h4>疲劳日志 (最近 {logs.length} 条)</h4>
    <div class="logs-table-container">
      <table class="logs-table">
        <thead>
          <tr>
            <th>时间</th>
            <th>传感器</th>
            <th>状态</th>
            <th>应力</th>
            <th>位移 (X,Y)</th>
            <th>振动频率</th>
            <th>温度</th>
          </tr>
        </thead>
        <tbody>
          {#each logs as log}
            <tr class:warning-row={log.severity === 'warning'} class:critical-row={log.severity === 'critical'}>
              <td class="timestamp">{formatTimestamp(log.timestamp)}</td>
              <td class="sensor-id">{log.sensorId}</td>
              <td>
                <span class={getSeverityClass(log.severity)}></span>
                {getSeverityLabel(log.severity)}
              </td>
              <td class="stress-value">{log.stressLevel?.toFixed(1)}%</td>
              <td>
                ({log.displacement?.x?.toFixed(1)}, {log.displacement?.y?.toFixed(1)})
              </td>
              <td>{log.vibration?.frequency?.toFixed(1)} Hz</td>
              <td>{log.temperature?.toFixed(1)} °C</td>
            </tr>
          {/each}
        </tbody>
      </table>
    </div>
  </div>
</div>

<style>
  .fatigue-logger-panel {
    height: 100%;
    display: flex;
    flex-direction: column;
    overflow-y: auto;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  h3, h4 {
    margin: 0;
    color: #00d4ff;
  }

  h3 {
    font-size: 1.2rem;
  }

  h4 {
    font-size: 1rem;
    margin-bottom: 0.75rem;
  }

  .header-controls {
    display: flex;
    gap: 0.5rem;
  }

  .control-btn {
    background: rgba(0, 212, 255, 0.1);
    border: 1px solid rgba(0, 212, 255, 0.3);
    color: #00d4ff;
    padding: 0.5rem 1rem;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.85rem;
    transition: all 0.2s;
  }

  .control-btn:hover {
    background: rgba(0, 212, 255, 0.2);
  }

  .control-btn.active {
    background: rgba(255, 68, 68, 0.2);
    border-color: rgba(255, 68, 68, 0.5);
    color: #ff4444;
  }

  .control-btn.danger {
    background: rgba(255, 68, 68, 0.1);
    border-color: rgba(255, 68, 68, 0.3);
    color: #ff4444;
  }

  .control-btn.danger:hover {
    background: rgba(255, 68, 68, 0.2);
  }

  .stats-grid {
    display: grid;
    grid-template-columns: repeat(4, 1fr);
    gap: 1rem;
    margin-bottom: 1rem;
  }

  @media (max-width: 768px) {
    .stats-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  .stat-card {
    background: rgba(0, 212, 255, 0.05);
    border: 1px solid rgba(0, 212, 255, 0.2);
    border-radius: 6px;
    padding: 1rem;
    text-align: center;
  }

  .warning-card {
    border-color: rgba(255, 170, 0, 0.3);
    background: rgba(255, 170, 0, 0.05);
  }

  .stat-label {
    font-size: 0.8rem;
    color: rgba(224, 224, 224, 0.7);
    margin-bottom: 0.5rem;
  }

  .stat-value {
    font-size: 1.5rem;
    font-weight: bold;
    color: #00d4ff;
  }

  .stat-value.warning {
    color: #ffaa00;
  }

  .fatigue-stats {
    background: rgba(0, 212, 255, 0.03);
    border: 1px solid rgba(0, 212, 255, 0.1);
    border-radius: 6px;
    padding: 1rem;
    margin-bottom: 1rem;
  }

  .severity-breakdown {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .severity-item {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .severity-name {
    width: 50px;
    font-size: 0.85rem;
  }

  .severity-count {
    width: 40px;
    text-align: right;
    font-family: 'Courier New', monospace;
    font-size: 0.85rem;
  }

  .severity-bar {
    flex: 1;
    height: 8px;
    background: rgba(255, 255, 255, 0.1);
    border-radius: 4px;
    overflow: hidden;
  }

  .bar-fill {
    height: 100%;
    border-radius: 4px;
    transition: width 0.3s;
  }

  .normal-bar { background: #00ff88; }
  .warning-bar { background: #ffaa00; }
  .critical-bar { background: #ff4444; }

  .summary-stats {
    display: flex;
    gap: 2rem;
    padding-top: 0.75rem;
    border-top: 1px solid rgba(0, 212, 255, 0.1);
  }

  .summary-item {
    font-size: 0.9rem;
  }

  .summary-label {
    color: rgba(224, 224, 224, 0.7);
  }

  .summary-value {
    color: #66ffff;
    font-weight: bold;
    margin-left: 0.25rem;
  }

  .filters {
    display: flex;
    flex-wrap: wrap;
    gap: 1rem;
    margin-bottom: 1rem;
    padding: 1rem;
    background: rgba(0, 212, 255, 0.03);
    border-radius: 6px;
  }

  .filter-group {
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }

  .filter-group label {
    font-size: 0.85rem;
    color: rgba(224, 224, 224, 0.8);
  }

  .filter-group select {
    background: rgba(15, 25, 35, 0.9);
    border: 1px solid rgba(0, 212, 255, 0.3);
    color: #e0e0e0;
    padding: 0.4rem 0.75rem;
    border-radius: 4px;
    font-size: 0.85rem;
  }

  .filter-group select:focus {
    outline: none;
    border-color: #00d4ff;
  }

  .filter-group.actions {
    margin-left: auto;
    gap: 0.5rem;
  }

  .events-section {
    margin-bottom: 1rem;
  }

  .events-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .event-item {
    background: rgba(0, 212, 255, 0.03);
    border: 1px solid rgba(0, 212, 255, 0.1);
    border-radius: 6px;
    padding: 0.75rem;
  }

  .event-item.unacknowledged {
    border-color: rgba(255, 170, 0, 0.4);
    background: rgba(255, 170, 0, 0.05);
  }

  .event-header {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    margin-bottom: 0.5rem;
  }

  .event-type {
    font-weight: bold;
    font-size: 0.9rem;
  }

  .event-time {
    font-size: 0.75rem;
    color: rgba(224, 224, 224, 0.6);
    margin-left: auto;
  }

  .acknowledge-btn {
    background: rgba(0, 255, 136, 0.1);
    border: 1px solid rgba(0, 255, 136, 0.3);
    color: #00ff88;
    padding: 0.25rem 0.5rem;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.75rem;
  }

  .acknowledge-btn:hover {
    background: rgba(0, 255, 136, 0.2);
  }

  .event-message {
    font-size: 0.85rem;
    margin-bottom: 0.25rem;
  }

  .event-sensor {
    font-size: 0.75rem;
    color: rgba(224, 224, 224, 0.6);
  }

  .logs-section {
    flex: 1;
    min-height: 0;
  }

  .logs-table-container {
    max-height: 300px;
    overflow-y: auto;
    border: 1px solid rgba(0, 212, 255, 0.1);
    border-radius: 6px;
  }

  .logs-table {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.8rem;
  }

  .logs-table th {
    background: rgba(0, 212, 255, 0.1);
    padding: 0.75rem 0.5rem;
    text-align: left;
    color: #00d4ff;
    font-weight: normal;
    position: sticky;
    top: 0;
  }

  .logs-table td {
    padding: 0.5rem;
    border-bottom: 1px solid rgba(0, 212, 255, 0.05);
  }

  .logs-table tr:hover {
    background: rgba(0, 212, 255, 0.03);
  }

  .warning-row {
    background: rgba(255, 170, 0, 0.05);
  }

  .critical-row {
    background: rgba(255, 68, 68, 0.05);
  }

  .timestamp {
    font-family: 'Courier New', monospace;
    font-size: 0.75rem;
  }

  .sensor-id {
    font-family: 'Courier New', monospace;
  }

  .stress-value {
    font-weight: bold;
    font-family: 'Courier New', monospace;
  }
</style>
