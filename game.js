// 🎈 泡泡纸模拟器 - 游戏逻辑
// 开发时间: 2026-02-14
// 技术栈: 原生JavaScript + Canvas + Web Audio API

// ========== 泡泡类 ==========
class Bubble {
  constructor(x, y, radius) {
    this.x = x;
    this.y = y;
    this.radius = radius;
    this.popped = false;
    this.animationProgress = 0; // 0-1 动画进度
  }

  // 泡泡破裂
  pop() {
    if (!this.popped) {
      this.popped = true;
      return true;
    }
    return false;
  }

  // 更新动画
  update(deltaTime) {
    if (this.popped && this.animationProgress < 1) {
      // 0.2秒完成动画
      this.animationProgress += deltaTime / 200;
      if (this.animationProgress > 1) {
        this.animationProgress = 1;
      }
    }
  }

  // 绘制泡泡
  draw(ctx) {
    if (this.animationProgress >= 1) return; // 完全消失不绘制

    ctx.save();

    // 动画效果：从鼓起→压扁→消失
    let scale = 1;
    let opacity = 1;

    if (this.popped) {
      const progress = this.animationProgress;
      // 0-0.3: 鼓起 (scale 1 -> 1.2)
      // 0.3-0.7: 压扁 (scale 1.2 -> 0.3)
      // 0.7-1: 消失 (opacity 1 -> 0)
      
      if (progress < 0.3) {
        scale = 1 + (progress / 0.3) * 0.2;
      } else if (progress < 0.7) {
        scale = 1.2 - ((progress - 0.3) / 0.4) * 0.9;
      } else {
        scale = 0.3;
        opacity = 1 - ((progress - 0.7) / 0.3);
      }
    }

    ctx.globalAlpha = opacity;
    ctx.translate(this.x, this.y);
    ctx.scale(scale, scale);

    // 绘制泡泡主体 - 半透明蓝色渐变
    const gradient = ctx.createRadialGradient(
      -this.radius * 0.3, -this.radius * 0.3, 0,
      0, 0, this.radius
    );
    
    if (this.popped) {
      gradient.addColorStop(0, 'rgba(135, 206, 250, 0.6)');
      gradient.addColorStop(1, 'rgba(70, 130, 180, 0.4)');
    } else {
      gradient.addColorStop(0, 'rgba(135, 206, 250, 0.8)');
      gradient.addColorStop(0.6, 'rgba(100, 149, 237, 0.6)');
      gradient.addColorStop(1, 'rgba(70, 130, 180, 0.5)');
    }

    ctx.fillStyle = gradient;
    ctx.beginPath();
    ctx.arc(0, 0, this.radius, 0, Math.PI * 2);
    ctx.fill();

    // 绘制边框
    if (!this.popped) {
      ctx.strokeStyle = 'rgba(70, 130, 180, 0.4)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    // 绘制高光
    if (!this.popped) {
      const highlightGradient = ctx.createRadialGradient(
        -this.radius * 0.4, -this.radius * 0.4, 0,
        -this.radius * 0.4, -this.radius * 0.4, this.radius * 0.5
      );
      highlightGradient.addColorStop(0, 'rgba(255, 255, 255, 0.8)');
      highlightGradient.addColorStop(1, 'rgba(255, 255, 255, 0)');

      ctx.fillStyle = highlightGradient;
      ctx.beginPath();
      ctx.arc(-this.radius * 0.3, -this.radius * 0.3, this.radius * 0.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // 检测点击
  isClicked(mouseX, mouseY) {
    const dx = mouseX - this.x;
    const dy = mouseY - this.y;
    return Math.sqrt(dx * dx + dy * dy) <= this.radius;
  }
}

// ========== 游戏主类 ==========
class Game {
  constructor() {
    this.canvas = document.getElementById('gameCanvas');
    this.ctx = this.canvas.getContext('2d');
    this.bubbles = [];
    this.rows = 10;
    this.cols = 15;
    this.totalBubbles = this.rows * this.cols;
    this.poppedCount = 0;
    this.combo = 0;
    this.lastClickTime = 0;
    this.comboTimeout = 2000; // 2秒连击超时
    this.soundEnabled = true;
    this.lastFrameTime = 0;

    // 初始化音频上下文
    this.audioContext = null;
    
    this.init();
    this.setupEventListeners();
    this.updateStats();
    this.animate(0);
  }

  // 初始化游戏
  init() {
    this.resizeCanvas();
    this.createBubbles();
  }

  // 响应式Canvas尺寸
  resizeCanvas() {
    const container = this.canvas.parentElement;
    const maxWidth = Math.min(window.innerWidth * 0.9, 800);
    const maxHeight = Math.min(window.innerHeight * 0.6, 600);
    
    // 根据泡泡网格比例计算Canvas尺寸
    const aspectRatio = this.cols / this.rows;
    
    let width = maxWidth;
    let height = width / aspectRatio;
    
    if (height > maxHeight) {
      height = maxHeight;
      width = height * aspectRatio;
    }
    
    this.canvas.width = width;
    this.canvas.height = height;
    
    // 重新创建泡泡（如果已存在）
    if (this.bubbles.length > 0) {
      this.createBubbles();
    }
  }

  // 创建泡泡网格
  createBubbles() {
    this.bubbles = [];
    
    const padding = 20;
    const availableWidth = this.canvas.width - padding * 2;
    const availableHeight = this.canvas.height - padding * 2;
    
    const cellWidth = availableWidth / this.cols;
    const cellHeight = availableHeight / this.rows;
    const bubbleRadius = Math.min(cellWidth, cellHeight) * 0.4;
    
    for (let row = 0; row < this.rows; row++) {
      for (let col = 0; col < this.cols; col++) {
        const x = padding + cellWidth * (col + 0.5);
        const y = padding + cellHeight * (row + 0.5);
        this.bubbles.push(new Bubble(x, y, bubbleRadius));
      }
    }
  }

  // 设置事件监听
  setupEventListeners() {
    // 鼠标点击
    this.canvas.addEventListener('click', (e) => this.handleClick(e));
    
    // 触摸事件
    this.canvas.addEventListener('touchstart', (e) => {
      e.preventDefault();
      const touch = e.touches[0];
      const rect = this.canvas.getBoundingClientRect();
      const mouseEvent = {
        clientX: touch.clientX,
        clientY: touch.clientY
      };
      this.handleClick(mouseEvent);
    });
    
    // 窗口大小调整
    window.addEventListener('resize', () => this.resizeCanvas());
  }

  // 处理点击事件
  handleClick(e) {
    const rect = this.canvas.getBoundingClientRect();
    const scaleX = this.canvas.width / rect.width;
    const scaleY = this.canvas.height / rect.height;
    const x = (e.clientX - rect.left) * scaleX;
    const y = (e.clientY - rect.top) * scaleY;

    // 检测点击的泡泡
    for (let bubble of this.bubbles) {
      if (!bubble.popped && bubble.isClicked(x, y)) {
        if (bubble.pop()) {
          this.poppedCount++;
          this.updateCombo();
          this.playPopSound();
          this.updateStats();
          break;
        }
      }
    }
  }

  // 更新连击
  updateCombo() {
    const now = Date.now();
    
    if (now - this.lastClickTime < this.comboTimeout) {
      this.combo++;
    } else {
      this.combo = 1;
    }
    
    this.lastClickTime = now;
    
    // 3连以上显示特效
    if (this.combo >= 3) {
      this.showComboEffect();
    }
  }

  // 显示连击特效
  showComboEffect() {
    const comboEl = document.getElementById('combo');
    const comboNumEl = document.getElementById('comboNum');
    
    comboNumEl.textContent = this.combo;
    comboEl.classList.add('show');
    
    setTimeout(() => {
      comboEl.classList.remove('show');
    }, 500);
  }

  // 播放爆破音效 - Web Audio API
  playPopSound() {
    if (!this.soundEnabled) return;
    
    try {
      // 延迟初始化AudioContext（用户交互后）
      if (!this.audioContext) {
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
      }
      
      const ctx = this.audioContext;
      const now = ctx.currentTime;
      
      // 创建振荡器（生成"啵"声）
      const oscillator = ctx.createOscillator();
      const gainNode = ctx.createGain();
      
      oscillator.connect(gainNode);
      gainNode.connect(ctx.destination);
      
      // 音调随机变化（增加趣味性）
      const baseFreq = 200 + Math.random() * 100;
      oscillator.frequency.setValueAtTime(baseFreq, now);
      oscillator.frequency.exponentialRampToValueAtTime(baseFreq * 0.5, now + 0.1);
      
      // 音量包络（快速衰减）
      gainNode.gain.setValueAtTime(0.3, now);
      gainNode.gain.exponentialRampToValueAtTime(0.01, now + 0.1);
      
      // 波形类型（正弦波产生柔和的"啵"声）
      oscillator.type = 'sine';
      
      oscillator.start(now);
      oscillator.stop(now + 0.1);
      
    } catch (error) {
      console.warn('音频播放失败:', error);
    }
  }

  // 更新统计数据
  updateStats() {
    document.getElementById('popped').textContent = this.poppedCount;
    document.getElementById('total').textContent = this.totalBubbles;
    document.getElementById('comboCount').textContent = this.combo;
  }

  // 重置游戏
  reset() {
    this.poppedCount = 0;
    this.combo = 0;
    this.lastClickTime = 0;
    this.createBubbles();
    this.updateStats();
  }

  // 更新游戏状态
  update(deltaTime) {
    // 检查连击超时
    if (Date.now() - this.lastClickTime > this.comboTimeout && this.combo > 0) {
      this.combo = 0;
      this.updateStats();
    }
    
    // 更新所有泡泡动画
    for (let bubble of this.bubbles) {
      bubble.update(deltaTime);
    }
  }

  // 渲染游戏画面
  render() {
    // 清空画布
    this.ctx.clearRect(0, 0, this.canvas.width, this.canvas.height);
    
    // 绘制所有泡泡
    for (let bubble of this.bubbles) {
      bubble.draw(this.ctx);
    }
  }

  // 游戏主循环
  animate(timestamp) {
    const deltaTime = timestamp - this.lastFrameTime;
    this.lastFrameTime = timestamp;
    
    this.update(deltaTime);
    this.render();
    
    requestAnimationFrame((t) => this.animate(t));
  }
}

// ========== 全局函数 ==========

// 切换音效
function toggleSound() {
  game.soundEnabled = !game.soundEnabled;
  document.getElementById('soundStatus').textContent = game.soundEnabled ? '开' : '关';
}

// ========== 启动游戏 ==========
let game;

window.addEventListener('DOMContentLoaded', () => {
  game = new Game();
  console.log('🎈 泡泡纸模拟器已启动！');
  console.log(`📊 泡泡总数: ${game.totalBubbles}`);
});
