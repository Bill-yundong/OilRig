<script>
  let canvas = $state(null);
  let ctx = $state(null);
  let animationId = $state(null);
  let hoveredFrequency = $state(null);
  let selectedFrequency = $state(null);
  let isPlaying = $state(true);
  let showLegend = $state(true);
  
  // 频谱数据
  let spectrumData = $state([]);
  let timeDomainData = $state([]);
  let historyData = $state([]);
  
  // 频率配置
  const config = {
    fftSize: 256,
    sampleRate: 44100,
    maxFrequency: 2000,
    historyLength: 100,
    updateInterval: 50
  };

  // 阈值配置
  let thresholds = $state({
    warning: 0.6,
    critical: 0.85
  });

  // 初始化频谱数据
  function initSpectrum() {
    spectrumData = new Array(config.fftSize / 2).fill(0);
    timeDomainData = new Array(config.fftSize).fill(0);
    historyData = [];
  }

  // 初始化 Canvas
  function initCanvas(node) {
    canvas = node;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    initSpectrum();
    
    if (isPlaying) {
      startAnimation();
    }
    
    return {
      destroy() {
        window.removeEventListener('resize', resizeCanvas);
        if (animationId) {
          cancelAnimationFrame(animationId);
        }
      }
    };
  }

  function resizeCanvas() {
    if (!canvas) return;
    const container = canvas.parentElement;
    canvas.width = container.clientWidth;
    canvas.height = 250;
  }

  // 生成模拟频谱数据
  function generateSpectrumData() {
    const time = Date.now() * 0.001;
    const newSpectrum = [];
    
    // 基频和谐波
    const baseFrequency = 50 + Math.sin(time * 0.5) * 20;
    const harmonics = [
      { freq: baseFrequency, amp: 0.4 + Math.random() * 0.2 },
      { freq: baseFrequency * 2, amp: 0.25 + Math.random() * 0.15 },
      { freq: baseFrequency * 3, amp: 0.15 + Math.random() * 0.1 },
      { freq: 120 + Math.sin(time * 0.3) * 30, amp: 0.3 + Math.random() * 0.2 },
      { freq: 350 + Math.sin(time * 0.7) * 50, amp: 0.2 + Math.random() * 0.1 }
    ];
    
    // 随机异常振动
    if (Math.random() > 0.95) {
      harmonics.push({
        freq: 500 + Math.random() * 1000,
        amp: 0.7 + Math.random() * 0.3
      });
    }
    
    for (let i = 0; i < spectrumData.length; i++) {
      const freq = (i / spectrumData.length) * config.maxFrequency;
      let value = 0;
      
      // 添加谐波
      for (const harmonic of harmonics) {
        const distance = Math.abs(freq - harmonic.freq);
        if (distance < 50) {
          value += harmonic.amp * Math.exp(-distance * 0.05);
        }
      }
      
      // 添加噪声
      value += (Math.random() - 0.5) * 0.05;
      
      // 高通滤波效果
      value *= 1 - (freq / config.maxFrequency) * 0.3;
      
      newSpectrum.push(Math.max(0, Math.min(1, value)));
    }
    
    spectrumData = newSpectrum;
    
    // 更新时域数据
    for (let i = 0; i < timeDomainData.length; i++) {
      timeDomainData[i] = Math.sin(time * 100 + i * 0.1) * 0.3 +
                         Math.sin(time * 200 + i * 0.05) * 0.2 +
                         (Math.random() - 0.5) * 0.1;
    }
    
    // 保存历史数据用于瀑布图
    historyData.push([...newSpectrum]);
    if (historyData.length > config.historyLength) {
      historyData.shift();
    }
  }

  // 处理鼠标交互
  function handleMouseMove(event) {
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    const y = event.clientY - rect.top;
    
    const freqIndex = Math.floor((x / canvas.width) * spectrumData.length);
    if (freqIndex >= 0 && freqIndex < spectrumData.length) {
      const frequency = (freqIndex / spectrumData.length) * config.maxFrequency;
      hoveredFrequency = {
        index: freqIndex,
        frequency: Math.round(frequency),
        amplitude: spectrumData[freqIndex],
        x: x,
        y: y
      };
    }
  }

  function handleMouseLeave() {
    hoveredFrequency = null;
  }

  function handleClick(event) {
    if (!canvas) return;
    
    const rect = canvas.getBoundingClientRect();
    const x = event.clientX - rect.left;
    
    const freqIndex = Math.floor((x / canvas.width) * spectrumData.length);
    if (freqIndex >= 0 && freqIndex < spectrumData.length) {
      if (selectedFrequency && selectedFrequency.index === freqIndex) {
        selectedFrequency = null;
      } else {
        const frequency = (freqIndex / spectrumData.length) * config.maxFrequency;
        selectedFrequency = {
          index: freqIndex,
          frequency: Math.round(frequency),
          amplitude: spectrumData[freqIndex]
        };
      }
    }
  }

  // 绘制频谱图
  function draw() {
    if (!ctx || !canvas) return;
    
    const width = canvas.width;
    const height = canvas.height;
    const barWidth = width / spectrumData.length;
    
    // 清空画布
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, width, height);
    
    // 绘制网格
    drawGrid(width, height);
    
    // 绘制阈值线
    drawThresholdLines(width, height);
    
    // 绘制频谱柱状图
    drawSpectrumBars(width, height, barWidth);
    
    // 绘制时域波形
    drawTimeDomain(width, height);
    
    // 绘制悬停提示
    if (hoveredFrequency) {
      drawHoverInfo(width, height);
    }
    
    // 绘制选中标记
    if (selectedFrequency) {
      drawSelectionMarker(width, height, barWidth);
    }
    
    // 绘制图例
    if (showLegend) {
      drawLegend(width, height);
    }
  }

  function drawGrid(width, height) {
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.1)';
    ctx.lineWidth = 1;
    
    // 垂直线 - 频率刻度
    const freqMarkers = [0, 500, 1000, 1500, 2000];
    for (const freq of freqMarkers) {
      const x = (freq / config.maxFrequency) * width;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height * 0.7);
      ctx.stroke();
      
      // 标签
      ctx.fillStyle = 'rgba(224, 224, 224)';
      ctx.font = '10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`${freq}Hz`, x, height * 0.7 + 15);
    }
    
    // 水平线 - 幅度刻度
    ctx.textAlign = 'right';
    for (let i = 0; i <= 4; i++) {
      const y = height * 0.7 * (1 - i / 4);
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
      
      ctx.fillStyle = 'rgba(224, 224, 224)';
      ctx.font = '10px sans-serif';
      ctx.fillText((i / 4).toFixed(1), 35, y + 3);
    }
  }

  function drawThresholdLines(width, height) {
    const chartHeight = height * 0.7;
    
    // 警告阈值
    ctx.strokeStyle = 'rgba(255, 170, 0, 0.5)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1;
    const warningY = chartHeight * (1 - thresholds.warning);
    ctx.beginPath();
    ctx.moveTo(0, warningY);
    ctx.lineTo(width, warningY);
    ctx.stroke();
    
    // 危急阈值
    ctx.strokeStyle = 'rgba(255, 68, 68, 0.5)';
    const criticalY = chartHeight * (1 - thresholds.critical);
    ctx.beginPath();
    ctx.moveTo(0, criticalY);
    ctx.lineTo(width, criticalY);
    ctx.stroke();
    
    ctx.setLineDash([]);
  }

  function drawSpectrumBars(width, height, barWidth) {
    const chartHeight = height * 0.7;
    
    for (let i = 0; i < spectrumData.length; i++) {
      const value = spectrumData[i];
      const barHeight = value * chartHeight;
      const x = i * barWidth;
      const y = chartHeight - barHeight;
      
      // 根据幅度确定颜色
      let color;
      if (value > thresholds.critical) {
        color = 'rgb(255, 68, 68)';
      } else if (value > thresholds.warning) {
        color = 'rgb(255, 170, 0)';
      } else {
        const intensity = Math.floor(200 + value * 55);
        color = `rgb(0, ${intensity}, 255)`;
      }
      
      // 绘制柱子
      ctx.fillStyle = color;
      ctx.fillRect(x + 1, y, barWidth - 2, barHeight);
      
      // 高光效果
      ctx.fillStyle = 'rgba(255, 255, 255, 0.3)';
      ctx.fillRect(x + 1, y, barWidth - 2, 2);
    }
  }

  function drawTimeDomain(width, height) {
    const startY = height * 0.75;
    const chartHeight = height * 0.2;
    const centerY = startY + chartHeight / 2;
    
    // 背景
    ctx.fillStyle = 'rgba(0, 212, 255, 0.05)';
    ctx.fillRect(0, startY, width, chartHeight);
    
    // 中心线
    ctx.strokeStyle = 'rgba(224, 224, 224, 0.3)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, centerY);
    ctx.lineTo(width, centerY);
    ctx.stroke();
    
    // 绘制波形
    ctx.strokeStyle = '#00ff88';
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    for (let i = 0; i < timeDomainData.length; i++) {
      const x = (i / timeDomainData.length) * width;
      const y = centerY + timeDomainData[i] * chartHeight * 0.4;
      
      if (i === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
    
    // 标签
    ctx.fillStyle = '#e0e0e0';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('时域波形', 10, startY + 15);
  }

  function drawHoverInfo(width, height) {
    if (!hoveredFrequency) return;
    
    const freq = hoveredFrequency;
    const tooltipX = Math.min(freq.x + 10, width - 150);
    const tooltipY = Math.min(freq.y - 60, height - 80);
    
    // 背景
    ctx.fillStyle = 'rgba(15, 25, 35, 0.95)';
    ctx.fillRect(tooltipX, tooltipY, 140, 70);
    
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(tooltipX, tooltipY, 140, 70);
    
    // 文本
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('频率信息', tooltipX + 10, tooltipY + 20);
    
    ctx.fillStyle = '#e0e0e0';
    ctx.font = '11px sans-serif';
    ctx.fillText(`频率: ${freq.frequency} Hz`, tooltipX + 10, tooltipY + 40);
    ctx.fillText(`幅度: ${(freq.amplitude * 100).toFixed(1)}%`, tooltipX + 10, tooltipY + 55);
    
    // 垂直线指示
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(freq.x, 0);
    ctx.lineTo(freq.x, height * 0.7);
    ctx.stroke();
    ctx.setLineDash([]);
  }

  function drawSelectionMarker(width, height, barWidth) {
    if (!selectedFrequency) return;
    
    const x = selectedFrequency.index * barWidth + barWidth / 2;
    
    // 标记线
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, height * 0.7);
    ctx.stroke();
    ctx.setLineDash([]);
    
    // 标记点
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(x, height * 0.7, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  function drawLegend(width, height) {
    const legendX = width - 180;
    const legendY = 10;
    
    ctx.fillStyle = 'rgba(15, 25, 35, 0.9)';
    ctx.fillRect(legendX, legendY, 170, 60);
    
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.3)';
    ctx.lineWidth = 1;
    ctx.strokeRect(legendX, legendY, 170, 60);
    
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 11px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText('幅度图例', legendX + 10, legendY + 18);
    
    const items = [
      { color: '#00ff88', label: '正常' },
      { color: '#ffaa00', label: '警告' },
      { color: '#ff4444', label: '危急' }
    ];
    
    ctx.font = '10px sans-serif';
    items.forEach((item, index) => {
      ctx.fillStyle = item.color;
      ctx.fillRect(legendX + 10 + index * 55, legendY + 30, 12, 12);
      ctx.fillStyle = '#e0e0e0';
      ctx.fillText(item.label, legendX + 25 + index * 55, legendY + 40);
    });
  }

  function startAnimation() {
    let lastUpdate = 0;
    
    function animate(timestamp) {
      if (!isPlaying) return;
      
      if (timestamp - lastUpdate >= config.updateInterval) {
        generateSpectrumData();
        lastUpdate = timestamp;
      }
      draw();
      animationId = requestAnimationFrame(animate);
    }
    animate(0);
  }

  function togglePlay() {
    isPlaying = !isPlaying;
    if (isPlaying) {
      startAnimation();
    } else {
      if (animationId) {
        cancelAnimationFrame(animationId);
        animationId = null;
      }
    }
  }
</script>

<div class="spectrum-panel">
  <div class="header">
    <h3>震动频谱动态分析</h3>
    <div class="controls">
      <button 
        class="control-btn" 
        on:click={togglePlay}
        class:active={!isPlaying}
      >
        {isPlaying ? '⏸ 暂停' : '▶ 继续'}
      </button>
      <button 
        class="control-btn" 
        on:click={() => showLegend = !showLegend}
      >
        {showLegend ? '📊 隐藏图例' : '📊 显示图例'}
      </button>
    </div>
  </div>
  <div class="canvas-container">
    <canvas 
      use:initCanvas
      on:mousemove={handleMouseMove}
      on:mouseleave={handleMouseLeave}
      on:click={handleClick}
    ></canvas>
  </div>
  {#if selectedFrequency}
    <div class="selection-info">
      <p>
        <strong>选中频率:</strong> {selectedFrequency.frequency} Hz |
        <strong>幅度:</strong> {(selectedFrequency.amplitude * 100).toFixed(1)}%
        <button class="close-btn" on:click={() => selectedFrequency = null}>✕</button>
      </p>
    </div>
  {/if}
  <div class="info-text">
    <p>💡 提示: 悬停查看频率详情 | 点击选择频率点 | 红色虚线为危急阈值，橙色虚线为警告阈值</p>
  </div>
</div>

<style>
  .spectrum-panel {
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  .header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 1rem;
  }

  h3 {
    margin: 0;
    font-size: 1.2rem;
  }

  .controls {
    display: flex;
    gap: 0.5rem;
  }

  .control-btn {
    background: rgba(0, 212, 255, 0.1);
    border: 1px solid rgba(0, 212, 255, 0.3);
    color: #00d4ff;
    padding: 0.4rem 0.8rem;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.85rem;
    transition: all 0.2s;
  }

  .control-btn:hover {
    background: rgba(0, 212, 255, 0.2);
  }

  .control-btn:active {
    background: rgba(255, 68, 68, 0.2);
    border-color: rgba(255, 68, 68, 0.5);
    color: #ff4444;
  }

  .canvas-container {
    flex: 1;
    min-height: 250px;
    border: 1px solid rgba(0, 212, 255, 0.3);
    border-radius: 4px;
    overflow: hidden;
    cursor: crosshair;
  }

  .selection-info {
    margin-top: 0.5rem;
    padding: 0.5rem;
    background: rgba(0, 255, 136, 0.1);
    border: 1px solid rgba(0, 255, 136, 0.3);
    border-radius: 4px;
  }

  .selection-info p {
    margin: 0;
    display: flex;
    justify-content: space-between;
    align-items: center;
    font-size: 0.9rem;
  }

  .close-btn {
    background: none;
    border: none;
    color: #ff4444;
    cursor: pointer;
    font-size: 1rem;
    padding: 0 0.3rem;
  }

  .close-btn:hover {
    color: #ff6666;
  }

  .info-text {
    margin-top: 0.5rem;
    padding: 0.5rem;
    background: rgba(0, 212, 255, 0.05);
    border-radius: 4px;
    font-size: 0.85rem;
    color: rgba(224, 224, 224, 0.8);
  }

  .info-text p {
    margin: 0;
  }
</style>
