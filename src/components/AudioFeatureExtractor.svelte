<script>
  let isInitialized = $state(false);
  let isRunning = $state(false);
  let useMicrophone = $state(false);
  let audioContext = $state(null);
  let analyser = $state(null);
  let microphoneSource = $state(null);
  let oscillatorSource = $state(null);
  let gainNode = $state(null);
  
  // 音频特征数据
  let features = $state({
    timeDomain: {
      rms: 0,
      peak: 0,
      zeroCrossingRate: 0,
      crestFactor: 0
    },
    frequencyDomain: {
      spectralCentroid: 0,
      spectralBandwidth: 0,
      spectralFlatness: 0,
      spectralRolloff: 0,
      dominantFrequency: 0
    },
    mfcc: []
  });

  let featureHistory = $state({
    rms: [],
    peak: [],
    spectralCentroid: [],
    dominantFrequency: []
  });

  let canvas = $state(null);
  let ctx = $state(null);
  let animationId = $state(null);

  // 配置参数
  const config = {
    fftSize: 2048,
    smoothingTimeConstant: 0.8,
    historyLength: 100,
    mfccCoeffs: 13,
    updateInterval: 50
  };

  // 初始化音频上下文
  async function initAudio() {
    try {
      // 创建音频上下文
      audioContext = new (window.AudioContext || window.webkitAudioContext)();
      
      // 创建分析器节点
      analyser = audioContext.createAnalyser();
      analyser.fftSize = config.fftSize;
      analyser.smoothingTimeConstant = config.smoothingTimeConstant;
      
      // 创建增益节点
      gainNode = audioContext.createGain();
      gainNode.gain.value = 0; // 静音，避免回放
      
      // 连接节点
      analyser.connect(gainNode);
      gainNode.connect(audioContext.destination);
      
      isInitialized = true;
      return true;
    } catch (error) {
      console.error('初始化音频上下文失败:', error);
      return false;
    }
  }

  // 请求麦克风权限
  async function requestMicrophone() {
    try {
      if (!audioContext) {
        await initAudio();
      }
      
      if (audioContext.state === 'suspended') {
        await audioContext.resume();
      }
      
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false
        }
      });
      
      microphoneSource = audioContext.createMediaStreamSource(stream);
      microphoneSource.connect(analyser);
      
      useMicrophone = true;
      isRunning = true;
      startFeatureExtraction();
      
      return true;
    } catch (error) {
      console.error('获取麦克风权限失败:', error);
      return false;
    }
  }

  // 启动模拟信号源
  function startSimulatedSource() {
    if (!audioContext) {
      initAudio();
    }
    
    if (oscillatorSource) {
      oscillatorSource.stop();
      oscillatorSource.disconnect();
    }
    
    // 创建多个振荡器模拟复杂振动
    oscillatorSource = audioContext.createOscillator();
    oscillatorSource.type = 'sine';
    oscillatorSource.frequency.setValueAtTime(60, audioContext.currentTime);
    
    // 频率调制
    const lfo = audioContext.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.setValueAtTime(2, audioContext.currentTime);
    
    const lfoGain = audioContext.createGain();
    lfoGain.gain.setValueAtTime(20, audioContext.currentTime);
    
    lfo.connect(lfoGain);
    lfoGain.connect(oscillatorSource.frequency);
    
    // 添加噪声
    const bufferSize = 2 * audioContext.sampleRate;
    const noiseBuffer = audioContext.createBuffer(1, bufferSize, audioContext.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    
    for (let i = 0; i < bufferSize; i++) {
      output[i] = (Math.random() * 2 - 1) * 0.1;
    }
    
    const noiseSource = audioContext.createBufferSource();
    noiseSource.buffer = noiseBuffer;
    noiseSource.loop = true;
    
    const noiseGain = audioContext.createGain();
    noiseGain.gain.setValueAtTime(0.3, audioContext.currentTime);
    
    // 创建混合节点
    const mixer = audioContext.createGain();
    mixer.gain.setValueAtTime(0.5, audioContext.currentTime);
    
    oscillatorSource.connect(mixer);
    noiseSource.connect(noiseGain);
    noiseGain.connect(mixer);
    mixer.connect(analyser);
    
    oscillatorSource.start();
    lfo.start();
    noiseSource.start();
    
    useMicrophone = false;
    isRunning = true;
    startFeatureExtraction();
  }

  // 停止所有源
  function stopAllSources() {
    if (oscillatorSource) {
      oscillatorSource.stop();
      oscillatorSource.disconnect();
      oscillatorSource = null;
    }
    
    if (microphoneSource) {
      microphoneSource.disconnect();
      microphoneSource = null;
      useMicrophone = false;
    }
    
    isRunning = false;
    if (animationId) {
      cancelAnimationFrame(animationId);
      animationId = null;
    }
  }

  // 提取音频特征
  function extractFeatures() {
    if (!analyser) return;
    
    const bufferLength = analyser.frequencyBinCount;
    const timeDomainData = new Float32Array(bufferLength);
    const frequencyData = new Float32Array(bufferLength);
    
    analyser.getFloatTimeDomainData(timeDomainData);
    analyser.getFloatFrequencyData(frequencyData);
    
    // 转换频率数据为线性幅度
    const linearFrequencyData = new Float32Array(bufferLength);
    for (let i = 0; i < bufferLength; i++) {
      linearFrequencyData[i] = Math.pow(10, frequencyData[i] / 20);
    }
    
    // 计算时域特征
    const rms = calculateRMS(timeDomainData);
    const peak = calculatePeak(timeDomainData);
    const zeroCrossingRate = calculateZeroCrossingRate(timeDomainData);
    const crestFactor = peak > 0 ? rms / peak : 0;
    
    // 计算频域特征
    const sampleRate = audioContext ? audioContext.sampleRate : 44100;
    const spectralCentroid = calculateSpectralCentroid(linearFrequencyData, sampleRate);
    const spectralBandwidth = calculateSpectralBandwidth(linearFrequencyData, spectralCentroid, sampleRate);
    const spectralFlatness = calculateSpectralFlatness(linearFrequencyData);
    const spectralRolloff = calculateSpectralRolloff(linearFrequencyData, 0.85);
    const dominantFrequency = calculateDominantFrequency(linearFrequencyData, sampleRate);
    
    // 计算 MFCC
    const mfcc = calculateMFCC(linearFrequencyData, sampleRate, config.mfccCoeffs);
    
    // 更新特征状态
    features = {
      timeDomain: {
        rms,
        peak,
        zeroCrossingRate,
        crestFactor
      },
      frequencyDomain: {
        spectralCentroid,
        spectralBandwidth,
        spectralFlatness,
        spectralRolloff,
        dominantFrequency
      },
      mfcc
    };
    
    // 更新历史数据
    featureHistory.rms.push(rms);
    featureHistory.peak.push(peak);
    featureHistory.spectralCentroid.push(spectralCentroid);
    featureHistory.dominantFrequency.push(dominantFrequency);
    
    if (featureHistory.rms.length > config.historyLength) {
      featureHistory.rms.shift();
      featureHistory.peak.shift();
      featureHistory.spectralCentroid.shift();
      featureHistory.dominantFrequency.shift();
    }
  }

  // RMS (均方根) - 表示信号能量
  function calculateRMS(data) {
    let sum = 0;
    for (let i = 0; i < data.length; i++) {
      sum += data[i] * data[i];
    }
    return Math.sqrt(sum / data.length);
  }

  // 峰值幅度
  function calculatePeak(data) {
    let max = 0;
    for (let i = 0; i < data.length; i++) {
      const absValue = Math.abs(data[i]);
      if (absValue > max) {
        max = absValue;
      }
    }
    return max;
  }

  // 过零率
  function calculateZeroCrossingRate(data) {
    let crossings = 0;
    for (let i = 1; i < data.length; i++) {
      if ((data[i] >= 0 && data[i - 1] < 0) || (data[i] < 0 && data[i - 1] >= 0)) {
        crossings++;
      }
    }
    return crossings / data.length;
  }

  // 频谱质心 - 表示音色的"亮度"
  function calculateSpectralCentroid(freqData, sampleRate) {
    let numerator = 0;
    let denominator = 0;
    const nyquist = sampleRate / 2;
    
    for (let i = 0; i < freqData.length; i++) {
      const freq = (i / freqData.length) * nyquist;
      numerator += freq * freqData[i];
      denominator += freqData[i];
    }
    
    return denominator > 0 ? numerator / denominator : 0;
  }

  // 频谱带宽
  function calculateSpectralBandwidth(freqData, centroid, sampleRate) {
    let sum = 0;
    let totalWeight = 0;
    const nyquist = sampleRate / 2;
    
    for (let i = 0; i < freqData.length; i++) {
      const freq = (i / freqData.length) * nyquist;
      const deviation = Math.pow(freq - centroid, 2);
      sum += deviation * freqData[i];
      totalWeight += freqData[i];
    }
    
    return totalWeight > 0 ? Math.sqrt(sum / totalWeight) : 0;
  }

  // 频谱平坦度 - 表示频谱的平坦程度
  function calculateSpectralFlatness(freqData) {
    let geometricMean = 1;
    let arithmeticMean = 0;
    let count = 0;
    
    for (let i = 0; i < freqData.length; i++) {
      if (freqData[i] > 0.0001) {
        geometricMean *= freqData[i];
        arithmeticMean += freqData[i];
        count++;
      }
    }
    
    if (count === 0 || arithmeticMean === 0) return 0;
    
    geometricMean = Math.pow(geometricMean, 1 / count);
    arithmeticMean = arithmeticMean / count;
    
    return geometricMean / arithmeticMean;
  }

  // 频谱滚降点 - 85%能量所在的频率
  function calculateSpectralRolloff(freqData, percentile) {
    let totalEnergy = 0;
    for (let i = 0; i < freqData.length; i++) {
      totalEnergy += freqData[i];
    }
    
    if (totalEnergy === 0) return 0;
    
    const targetEnergy = totalEnergy * percentile;
    let cumulativeEnergy = 0;
    
    for (let i = 0; i < freqData.length; i++) {
      cumulativeEnergy += freqData[i];
      if (cumulativeEnergy >= targetEnergy) {
        return i / freqData.length;
      }
    }
    
    return 1;
  }

  // 主导频率
  function calculateDominantFrequency(freqData, sampleRate) {
    let maxIndex = 0;
    let maxValue = 0;
    
    for (let i = 1; i < freqData.length - 1; i++) {
      if (freqData[i] > freqData[i - 1] && freqData[i] > freqData[i + 1]) {
        if (freqData[i] > maxValue) {
          maxValue = freqData[i];
          maxIndex = i;
        }
      }
    }
    
    const nyquist = sampleRate / 2;
    return (maxIndex / freqData.length) * nyquist;
  }

  // 简单的 MFCC 计算
  function calculateMFCC(freqData, sampleRate, numCoeffs) {
    const mfcc = [];
    const nyquist = sampleRate / 2;
    
    // 创建梅尔滤波器组
    const numFilters = 26;
    const melFilters = createMelFilterBank(numFilters, freqData.length, nyquist);
    
    // 应用滤波器
    const filterEnergies = [];
    for (let f = 0; f < numFilters; f++) {
      let energy = 0;
      for (let i = 0; i < freqData.length; i++) {
        energy += freqData[i] * melFilters[f][i];
      }
      filterEnergies.push(Math.max(energy, 0.0001));
    }
    
    // 取对数
    const logEnergies = filterEnergies.map(e => Math.log(e));
    
    // 离散余弦变换 (简化版)
    for (let m = 0; m < numCoeffs; m++) {
      let sum = 0;
      for (let k = 0; k < numFilters; k++) {
        sum += logEnergies[k] * Math.cos((Math.PI * m * (2 * k + 1)) / (2 * numFilters));
      }
      mfcc.push(sum);
    }
    
    return mfcc;
  }

  function createMelFilterBank(numFilters, fftSize, nyquist) {
    const filters = [];
    const melPoints = [];
    
    // 频率转梅尔
    const freqToMel = f => 2595 * Math.log10(1 + f / 700);
    const melToFreq = m => 700 * (Math.pow(10, m / 2595) - 1);
    
    const minMel = 0;
    const maxMel = freqToMel(nyquist);
    
    // 生成等间隔的梅尔点
    for (let i = 0; i <= numFilters + 1; i++) {
      const mel = minMel + (maxMel - minMel) * (i / (numFilters + 1));
      const freq = melToFreq(mel);
      melPoints.push(Math.floor((freq / nyquist) * fftSize));
    }
    
    // 创建滤波器
    for (let f = 0; f < numFilters; f++) {
      filters[f] = new Float32Array(fftSize);
      
      for (let i = melPoints[f]; i < melPoints[f + 1]; i++) {
        filters[f][i] = (i - melPoints[f]) / (melPoints[f + 1] - melPoints[f]);
      }
      
      for (let i = melPoints[f + 1]; i < melPoints[f + 2]; i++) {
        filters[f][i] = (melPoints[f + 2] - i) / (melPoints[f + 2] - melPoints[f + 1]);
      }
    }
    
    return filters;
  }

  // 初始化 Canvas
  function initCanvas(node) {
    canvas = node;
    ctx = canvas.getContext('2d');
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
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
    canvas.height = 150;
  }

  // 绘制特征波形
  function drawFeatures() {
    if (!ctx || !canvas) return;
    
    const width = canvas.width;
    const height = canvas.height;
    
    // 清空画布
    ctx.fillStyle = '#0a1628';
    ctx.fillRect(0, 0, width, height);
    
    // 绘制 RMS 历史
    drawHistoryGraph(featureHistory.rms, width, height, 0, height * 0.25, '#00ff88', 'RMS');
    
    // 绘制频谱质心历史
    drawHistoryGraph(featureHistory.spectralCentroid, width, height, 0, height * 0.5, '#00d4ff', '质心(Hz)');
    
    // 绘制主导频率历史
    drawHistoryGraph(featureHistory.dominantFrequency, width, height, 0, height * 0.75, '#ffaa00', '主导(Hz)');
  }

  function drawHistoryGraph(data, width, height, y, h, color, label) {
    if (data.length < 2) return;
    
    const padding = 40;
    const graphWidth = width - padding;
    const graphHeight = h * 0.8;
    const startY = y + h * 0.1;
    
    // 背景
    ctx.fillStyle = 'rgba(0, 212, 255, 0.03)';
    ctx.fillRect(padding, startY, graphWidth, graphHeight);
    
    // 边框
    ctx.strokeStyle = 'rgba(0, 212, 255, 0.2)';
    ctx.lineWidth = 1;
    ctx.strokeRect(padding, startY, graphWidth, graphHeight);
    
    // 计算归一化
    const maxVal = Math.max(...data, 0.001);
    const minVal = Math.min(...data);
    
    // 绘制波形
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    
    for (let i = 0; i < data.length; i++) {
      const x = padding + (i / (config.historyLength - 1)) * graphWidth;
      const normalizedVal = (data[i] - minVal) / (maxVal - minVal);
      const yPos = startY + graphHeight - normalizedVal * graphHeight;
      
      if (i === 0) {
        ctx.moveTo(x, yPos);
      } else {
        ctx.lineTo(x, yPos);
      }
    }
    ctx.stroke();
    
    // 标签
    ctx.fillStyle = 'rgba(224, 224, 224, 0.7)';
    ctx.font = '10px sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(label, 5, startY + graphHeight / 2 + 3);
    
    // 当前值
    if (data.length > 0) {
      const currentVal = data[data.length - 1];
      ctx.fillStyle = color;
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(currentVal > 100 ? Math.round(currentVal).toString() : currentVal.toFixed(3), width - 5, startY + 12);
    }
  }

  function startFeatureExtraction() {
    let lastUpdate = 0;
    
    function animate(timestamp) {
      if (!isRunning) return;
      
      if (timestamp - lastUpdate >= config.updateInterval) {
        extractFeatures();
        drawFeatures();
        lastUpdate = timestamp;
      }
      
      animationId = requestAnimationFrame(animate);
    }
    
    animate(0);
  }
</script>

<div class="audio-panel">
  <h3>传感器音频特征提取</h3>
  
  <div class="controls">
    {#if !isRunning}
      <button class="control-btn primary" on:click={requestMicrophone}>
        🎤 使用麦克风
      </button>
      <button class="control-btn" on:click={startSimulatedSource}>
        📡 模拟传感器
      </button>
    {:else}
      <button class="control-btn danger" on:click={stopAllSources}>
        ⏹ 停止采集
      </button>
    {/if}
  </div>
  
  {#if isRunning}
    <div class="status-bar">
      <span class="status-indicator normal"></span>
      <span class="status-text">
        {useMicrophone ? '麦克风实时采集中' : '模拟传感器信号生成中'}
      </span>
      <span class="sample-rate">采样率: {audioContext?.sampleRate || 44100} Hz</span>
    </div>
  {/if}
  
  <div class="features-grid">
    <div class="feature-section">
      <h4>时域特征</h4>
      <div class="feature-item">
        <span class="feature-label">RMS (能量):</span>
        <span class="feature-value">{features.timeDomain.rms.toFixed(4)}</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">峰值幅度:</span>
        <span class="feature-value">{features.timeDomain.peak.toFixed(4)}</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">过零率:</span>
        <span class="feature-value">{features.timeDomain.zeroCrossingRate.toFixed(4)}</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">波峰因数:</span>
        <span class="feature-value">{features.timeDomain.crestFactor.toFixed(4)}</span>
      </div>
    </div>
    
    <div class="feature-section">
      <h4>频域特征</h4>
      <div class="feature-item">
        <span class="feature-label">频谱质心:</span>
        <span class="feature-value">{features.frequencyDomain.spectralCentroid.toFixed(1)} Hz</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">频谱带宽:</span>
        <span class="feature-value">{features.frequencyDomain.spectralBandwidth.toFixed(1)} Hz</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">频谱平坦度:</span>
        <span class="feature-value">{features.frequencyDomain.spectralFlatness.toFixed(4)}</span>
      </div>
      <div class="feature-item">
        <span class="feature-label">主导频率:</span>
        <span class="feature-value">{features.frequencyDomain.dominantFrequency.toFixed(1)} Hz</span>
      </div>
    </div>
  </div>
  
  <div class="feature-section">
    <h4>MFCC 系数</h4>
    <div class="mfcc-grid">
      {#each features.mfcc as coeff, index}
        <div class="mfcc-item" title="MFCC_{index + 1}">
          <span class="mfcc-label">{index + 1}</span>
          <span class="mfcc-value">{coeff.toFixed(2)}</span>
        </div>
      {/each}
    </div>
  </div>
  
  <div class="canvas-container">
    <canvas use:initCanvas></canvas>
  </div>
  
  <div class="info-text">
    <p>💡 音频特征提取说明: RMS 表示信号能量，频谱质心表示音色"亮度"，MFCC 用于声音识别和分类</p>
  </div>
</div>

<style>
  .audio-panel {
    height: 100%;
    display: flex;
    flex-direction: column;
  }

  h3 {
    margin-bottom: 1rem;
    font-size: 1.2rem;
  }

  .controls {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .control-btn {
    background: rgba(0, 212, 255, 0.1);
    border: 1px solid rgba(0, 212, 255, 0.3);
    color: #00d4ff;
    padding: 0.6rem 1rem;
    border-radius: 4px;
    cursor: pointer;
    font-size: 0.9rem;
    transition: all 0.2s;
  }

  .control-btn:hover {
    background: rgba(0, 212, 255, 0.2);
  }

  .control-btn.primary {
    background: rgba(0, 212, 255, 0.2);
  }

  .control-btn.primary:hover {
    background: rgba(0, 212, 255, 0.3);
  }

  .control-btn.danger {
    background: rgba(255, 68, 68, 0.1);
    border-color: rgba(255, 68, 68, 0.3);
    color: #ff4444;
  }

  .control-btn.danger:hover {
    background: rgba(255, 68, 68, 0.2);
  }

  .status-bar {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    padding: 0.5rem 1rem;
    background: rgba(0, 255, 136, 0.1);
    border: 1px solid rgba(0, 255, 136, 0.3);
    border-radius: 4px;
    margin-bottom: 1rem;
  }

  .status-text {
    flex: 1;
    font-size: 0.9rem;
  }

  .sample-rate {
    font-size: 0.8rem;
    color: rgba(224, 224, 224, 0.7);
  }

  .features-grid {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 1rem;
    margin-bottom: 1rem;
  }

  @media (max-width: 600px) {
    .features-grid {
      grid-template-columns: 1fr;
    }
  }

  .feature-section {
    background: rgba(0, 212, 255, 0.05);
    border: 1px solid rgba(0, 212, 255, 0.2);
    border-radius: 4px;
    padding: 1rem;
  }

  h4 {
    margin: 0 0 0.8rem 0;
    font-size: 0.95rem;
    color: #66ffff;
  }

  .feature-item {
    display: flex;
    justify-content: space-between;
    align-items: center;
    padding: 0.3rem 0;
    border-bottom: 1px solid rgba(0, 212, 255, 0.1);
  }

  .feature-item:last-child {
    border-bottom: none;
  }

  .feature-label {
    font-size: 0.85rem;
    color: rgba(224, 224, 224, 0.8);
  }

  .feature-value {
    font-size: 0.85rem;
    font-family: 'Courier New', monospace;
    color: #00ff88;
  }

  .mfcc-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(60px, 1fr));
    gap: 0.5rem;
  }

  .mfcc-item {
    background: rgba(0, 212, 255, 0.05);
    border: 1px solid rgba(0, 212, 255, 0.2);
    border-radius: 4px;
    padding: 0.4rem;
    text-align: center;
    cursor: help;
  }

  .mfcc-label {
    display: block;
    font-size: 0.7rem;
    color: rgba(224, 224, 224, 0.6);
    margin-bottom: 0.2rem;
  }

  .mfcc-value {
    display: block;
    font-size: 0.75rem;
    font-family: 'Courier New', monospace;
    color: #66ffff;
  }

  .canvas-container {
    margin-top: 1rem;
    border: 1px solid rgba(0, 212, 255, 0.3);
    border-radius: 4px;
    overflow: hidden;
    min-height: 150px;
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
