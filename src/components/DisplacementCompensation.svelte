<script>
  let canvas = $state(null);
  let ctx = $state(null);
  let animationId = $state(null);
  
  // 平台状态数据
  let platformData = $state({
    x: 0,
    y: 0,
    rotation: 0,
    compensatedX: 0,
    compensatedY: 0,
    compensatedRotation: 0,
    waveHeight: 0,
    wavePhase: 0,
    status: 'normal',
    lastUpdate: Date.now()
  });

  // 传感器数据模拟
  let sensorData = $state({
    displacement: { x: 0, y: 0, z: 0 },
    acceleration: { x: 0, y: 0, z: 0 },
    rotation: { roll: 0, pitch: 0, yaw: 0 }
  });

  // 配置参数
  const config = {
    maxDisplacement: 50,
    maxRotation: 5,
    compensationStrength: 0.8,
    waveFrequency: 0.02,
    waveAmplitude: 20,
    updateInterval: 16 // 约60fps
  };

  // 初始化 Canvas
  function initCanvas(node) {
    canvas = node;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    startAnimation();
    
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
    canvas.height = 300;
  }

  // 模拟传感器数据
  function updateSensorData() {
    const time = Date.now() * 0.001;
    
    // 模拟波浪引起的位移
    const waveEffect = Math.sin(time * config.waveFrequency * 10) * config.waveAmplitude;
    
    // 随机波动
    const randomX = (Math.random() - 0.5) * 10;
    const randomY = (Math.random() - 0.5) * 10;
    const randomRotation = (Math.random() - 0.5) * 2;
    
    // 更新传感器数据
    sensorData.displacement.x += randomX * 0.1;
    sensorData.displacement.y = waveEffect;
    sensorData.displacement.z += (Math.random() - 0.5) * 0.5;
    
    sensorData.rotation.roll += randomRotation * 0.1;
    sensorData.rotation.pitch = Math.sin(time * 0.5) * 2;
    sensorData.rotation.yaw += (Math.random() - 0.5) * 0.5;
    
    // 限制最大值
    sensorData.displacement.x = Math.max(-config.maxDisplacement, Math.min(config.maxDisplacement, sensorData.displacement.x));
    sensorData.rotation.roll = Math.max(-config.maxRotation, Math.min(config.maxRotation, sensorData.rotation.roll));
    
    // 计算补偿值
    platformData.x = sensorData.displacement.x;
    platformData.y = sensorData.displacement.y;
    platformData.rotation = sensorData.rotation.roll;
    platformData.waveHeight = waveEffect;
    platformData.wavePhase = time * config.waveFrequency;
    
    // 位移补偿计算
    platformData.compensatedX = -platformData.x * config.compensationStrength;
    platformData.compensatedY = -platformData.y * config.compensationStrength;
    platformData.compensatedRotation = -platformData.rotation * config.compensationStrength;
    
    // 更新状态
    const totalDisplacement = Math.sqrt(
      Math.pow(sensorData.displacement.x, 2) + 
      Math.pow(sensorData.displacement.y, 2)
    );
    
    if (totalDisplacement > 40 || Math.abs(sensorData.rotation.roll) > 4) {
      platformData.status = 'critical';
    } else if (totalDisplacement > 25 || Math.abs(sensorData.rotation.roll) > 2.5) {
      platformData.status = 'warning';
    } else {
      platformData.status = 'normal';
    }
    
    platformData.lastUpdate = Date.now();
  }

  // 绘制 Canvas
  function draw() {
    if (!ctx || !canvas) return;
    
    const width = canvas.width;
    const height = canvas.height;
    const centerX = width / 2;
    const centerY = height / 2;
    
    // 清空画布
    ctx.fillStyle = '#0f1923';
    ctx.fillRect(0, 0, width, height);
    
    // 绘制网格背景
    drawGrid(width, height);
    
    // 绘制海浪
    drawWaves(centerX, height * 0.7, width, height);
    
    // 保存状态
    ctx.save();
    
    // 应用平台位移（未补偿）
    ctx.translate(centerX + platformData.x, centerY + platformData.y);
    ctx.rotate((platformData.rotation * Math.PI) / 180);
    
    // 绘制未补偿的平台（半透明）
    drawPlatform(ctx, true);
    
    ctx.restore();
    
    // 绘制补偿后的平台
    ctx.save();
    ctx.translate(centerX + platformData.compensatedX, centerY + platformData.compensatedY);
    ctx.rotate((platformData.compensatedRotation * Math.PI) / 180);
    
    drawPlatform(ctx, false);
    ctx.restore();
    
    // 绘制状态指示器
    drawStatusIndicator(ctx, width, height);
    
    // 绘制数据面板
    drawDataPanel(ctx, width, height);
  }

  function drawGrid(width, height) {
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.1)';
    ctx.lineWidth = 1;
    
    const gridSize = 40;
    for (let x = 0; x < width; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y < height; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
  }

  function drawWaves(centerX, baseY, width, height) {
    ctx.fillStyle = 'rgba(0, 100, 200, 0.6)';
    ctx.beginPath();
    ctx.moveTo(0, baseY + height * 0.3);
    
    for (let x = 0; x <= width; x += 5) {
      const y = baseY + Math.sin((x + platformData.wavePhase * 1000) * 0.02) * 10 +
                Math.sin((x + platformData.wavePhase * 500) * 0.03) * 5;
      ctx.lineTo(x, y);
    }
    
    ctx.lineTo(width, height);
    ctx.lineTo(0, height);
    ctx.closePath();
    ctx.fill();
    
    // 波浪表面高光
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    for (let x = 0; x <= width; x += 5) {
      const y = baseY + Math.sin((x + platformData.wavePhase * 1000) * 0.02) * 10;
      if (x === 0) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
    }
    ctx.stroke();
  }

  function drawPlatform(ctx, isOriginal) {
    const opacity = isOriginal ? 0.3 : 1;
    const color = isOriginal ? '#ff4444' : '#00d4ff';
    
    ctx.globalAlpha = opacity;
    
    // 平台底座
    ctx.fillStyle = color;
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    
    // 绘制平台主体
    ctx.beginPath();
    ctx.roundRect(-80, -10, 160, 20, 5);
    ctx.fill();
    ctx.stroke();
    
    // 平台支柱
    ctx.fillRect(-70, 10, 10, 40);
    ctx.fillRect(60, 10, 10, 40);
    ctx.fillRect(-20, 10, 10, 40);
    ctx.fillRect(10, 10, 10, 40);
    
    // 平台上部结构
    ctx.fillStyle = isOriginal ? '#ff6666' : '#00e5ff';
    ctx.fillRect(-60, -25, 50, 15);
    ctx.fillRect(10, -25, 50, 15);
    
    // 钻井塔
    ctx.fillStyle = isOriginal ? '#ff8888' : '#66ffff';
    ctx.fillRect(-5, -80, 10, 70);
    
    // 平台中心线
    ctx.strokeStyle = isOriginal ? 'rgba(255, 255, 255, 0.5)' : 'rgba(255, 255, 255, 0.8)';
    ctx.lineWidth = 1;
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(0, -90);
    ctx.lineTo(0, 60);
    ctx.stroke();
    ctx.setLineDash([]);
    
    ctx.globalAlpha = 1;
  }

  function drawStatusIndicator(ctx, width, height) {
    const indicatorY = 30;
    const indicatorX = 30;
    
    ctx.fillStyle = 'rgba(15, 25, 35, 0.9)';
    ctx.fillRect(indicatorX, indicatorY - 20, 150, 50);
    
    ctx.strokeStyle = platformData.status === 'normal' ? '#00ff88' :
                      platformData.status === 'warning' ? '#ffaa00' : '#ff4444';
    ctx.lineWidth = 2;
    ctx.strokeRect(indicatorX, indicatorY - 20, 150, 50);
    
    ctx.fillStyle = '#ffffff';
    ctx.font = '14px sans-serif';
    ctx.fillText('平台状态:', indicatorX + 10, indicatorY + 5);
    
    ctx.fillStyle = platformData.status === 'normal' ? '#00ff88' :
                    platformData.status === 'warning' ? '#ffaa00' : '#ff4444';
    const statusText = platformData.status === 'normal' ? '正常' :
                       platformData.status === 'warning' ? '警告' : '危急';
    ctx.font = 'bold 16px sans-serif';
    ctx.fillText(statusText, indicatorX + 80, indicatorY + 5);
  }

  function drawDataPanel(ctx, width, height) {
    const panelX = width - 220;
    const panelY = 20;
    
    ctx.fillStyle = 'rgba(15, 25, 35, 0.9)';
    ctx.fillRect(panelX, panelY, 200, 160);
    
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.5)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX, panelY, 200, 160);
    
    ctx.fillStyle = '#00d4ff';
    ctx.font = 'bold 14px sans-serif';
    ctx.fillText('实时数据', panelX + 10, panelY + 20);
    
    ctx.fillStyle = '#e0e0e0';
    ctx.font = '12px sans-serif';
    
    const items = [
      { label: '横向位移:', value: `${platformData.x.toFixed(1)} px`, color: platformData.x > 30 ? '#ff4444' : '#e0e0e0' },
      { label: '纵向位移:', value: `${platformData.y.toFixed(1)} px`, color: platformData.y > 30 ? '#ff4444' : '#e0e0e0' },
      { label: '倾斜角度:', value: `${platformData.rotation.toFixed(2)}°`, color: Math.abs(platformData.rotation) > 3 ? '#ff4444' : '#e0e0e0' },
      { label: '补偿值 X:', value: `${platformData.compensatedX.toFixed(1)} px`, color: '#00ff88' },
      { label: '补偿值 Y:', value: `${platformData.compensatedY.toFixed(1)} px`, color: '#00ff88' },
      { label: '补偿角度:', value: `${platformData.compensatedRotation.toFixed(2)}°`, color: '#00ff88' }
    ];
    
    items.forEach((item, index) => {
      ctx.fillStyle = '#e0e0e0';
      ctx.fillText(item.label, panelX + 10, panelY + 45 + index * 18);
      ctx.fillStyle = item.color;
      ctx.fillText(item.value, panelX + 90, panelY + 45 + index * 18);
    });
  }

  function startAnimation() {
    function animate() {
      updateSensorData();
      draw();
      animationId = requestAnimationFrame(animate);
    }
    animate();
  }
</script>

<div class="displacement-panel">
  <h3>平台位移补偿实时监控</h3>
  <div class="canvas-container">
    <canvas use:initCanvas></canvas>
  </div>
  <div class="info-text">
    <p><span class="status-indicator critical"></span> 原始位移 | 
       <span class="status-indicator normal"></span> 补偿后位置</p>
  </div>
</div>

<style>
  .displacement-panel {
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  h3 {
    margin-bottom: 1rem;
    font-size: 1.2rem;
  }

  .canvas-container {
    flex: 1;
    min-height: 300px;
    border: 1px solid rgba(0, 212, 255, 0.3);
    border-radius: 4px;
    overflow: hidden;
  }

  .info-text {
    margin-top: 1rem;
    padding: 0.5rem;
    background: rgba(0, 212, 255, 0.05);
    border-radius: 4px;
    font-size: 0.9rem;
  }

  .info-text p {
    margin: 0;
    display: flex;
    align-items: center;
    gap: 0.5rem;
  }
</style>
