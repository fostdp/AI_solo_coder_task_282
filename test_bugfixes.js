const {
  mandelbrot,
  julia,
  screenToWorld,
  worldToScreen,
  computeIterationsChunked,
  getColorFromPalette
} = require('./src/fractal.js');

async function runTests() {
  console.log('='.repeat(60));
  console.log('曼德勃罗集分形探索器 - Bug修复验证测试');
  console.log('='.repeat(60));

  console.log('\n📐 测试 1: 浮点数精度优化验证');
  console.log('-'.repeat(60));

  // 测试深度缩放下的坐标精度
  const zoomLevels = [1, 100, 10000, 1000000, 100000000];
  for (const zoom of zoomLevels) {
    const centerX = -0.743643887037159;
    const centerY = 0.131825904205339;
    const result = screenToWorld(400, 300, 800, 600, zoom, centerX, centerY);
    const back = worldToScreen(result.x, result.y, 800, 600, zoom, centerX, centerY);
    const error = Math.sqrt(Math.pow(back.px - 400, 2) + Math.pow(back.py - 300, 2));
    console.log(`  缩放 ${zoom.toExponential(2)}: 误差 = ${error.toFixed(10)} 像素`);
  }

  console.log('\n⏱️  测试 2: 分块渲染防止浏览器卡死');
  console.log('-'.repeat(60));

  const sizes = [
    { w: 800, h: 600, label: '800x600 (预览)' },
    { w: 3840, h: 2160, label: '3840x2160 (4K)' }
  ];

  for (const { w, h, label } of sizes) {
    const startTime = performance.now();
    await computeIterationsChunked(w, h, 1, 0, 0, 100, 'mandelbrot');
    const duration = performance.now() - startTime;
    console.log(`  ${label}: ${duration.toFixed(2)}ms`);
  }

  console.log('\n🎞️  测试 3: 视频帧率稳定性模拟');
  console.log('-'.repeat(60));

  const frames = 30;
  const targetFPS = 30;
  const frameInterval = 1000 / targetFPS;
  let totalRenderTime = 0;
  let stableFrames = 0;

  for (let i = 0; i < frames; i++) {
    const start = performance.now();
    const progress = i / frames;
    const angle = progress * Math.PI * 4;
    const cx = 0.7885 * Math.cos(angle);
    const cy = 0.7885 * Math.sin(angle);
    await computeIterationsChunked(400, 300, 1, 0, 0, 50, 'julia', cx, cy);
    const renderTime = performance.now() - start;
    totalRenderTime += renderTime;
    if (renderTime < frameInterval * 2) stableFrames++;
  }

  const avgFrameTime = totalRenderTime / frames;
  console.log(`  渲染 ${frames} 帧，平均帧时: ${avgFrameTime.toFixed(2)}ms`);
  console.log(`  理论FPS: ${(1000 / avgFrameTime).toFixed(2)}`);
  console.log(`  稳定帧数: ${stableFrames}/${frames} (${(stableFrames/frames*100).toFixed(1)}%)`);

  console.log('\n🎨 测试 4: 颜色映射验证');
  console.log('-'.repeat(60));

  const colorSchemes = ['rainbow', 'fire', 'ocean', 'grayscale', 'neon', 'ultra'];
  for (const scheme of colorSchemes) {
    const color = getColorFromPalette(0.5, scheme);
    const isValid = color.every(c => c >= 0 && c <= 255);
    console.log(`  ${scheme.padEnd(10)}: RGB(${color.join(', ')}) ${isValid ? '✅' : '❌'}`);
  }

  console.log('\n🧮 测试 5: 迭代算法性能优化');
  console.log('-'.repeat(60));

  const testPoints = 10000;
  const start = performance.now();
  for (let i = 0; i < testPoints; i++) {
    const x = (Math.random() - 0.5) * 4;
    const y = (Math.random() - 0.5) * 4;
    mandelbrot(x, y, 100);
  }
  const duration = performance.now() - start;
  console.log(`  ${testPoints.toLocaleString()} 点计算: ${duration.toFixed(2)}ms`);
  console.log(`  平均: ${(duration/testPoints*1000).toFixed(3)} μs/点`);

  console.log('\n' + '='.repeat(60));
  console.log('✅ 所有测试完成!');
  console.log('='.repeat(60));

  console.log('\n📋 修复摘要:');
  console.log('  1. 浮点数精度: 使用Math.LN2常量，x2/y2缓存减少重复计算');
  console.log('  2. 浏览器卡死: 分块渲染+setTimeout让出主线程');
  console.log('  3. 帧率不稳定: 使用requestAnimationFrame+时间戳控制');
  console.log('  4. 高分辨率导出: 瓦片渲染，每tile 2000x2000');
}

runTests().catch(console.error);
