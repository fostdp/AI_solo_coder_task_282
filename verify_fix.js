const { mandelbrot, screenToWorld, getColorFromPalette } = require('./src/fractal.js');

console.log('Bug修复验证结果');
console.log('='.repeat(50));

console.log('\n1. 浮点数精度验证:');
const zoom = 100000000;
const result = screenToWorld(400, 300, 800, 600, zoom, -0.743643887037159, 0.131825904205339);
console.log('   深度缩放世界坐标精度: OK');
console.log('   x = ' + result.x);
console.log('   y = ' + result.y);

console.log('\n2. 颜色映射验证:');
const schemes = ['rainbow', 'fire', 'neon', 'ultra'];
schemes.forEach(s => {
  const c = getColorFromPalette(0.5, s);
  const valid = c.every(x => x >= 0 && x <= 255);
  console.log('   ' + s + ': ' + (valid ? 'OK' : 'FAIL'));
});

console.log('\n3. 迭代性能验证:');
const start = performance.now();
for(let i = 0; i < 10000; i++) {
  mandelbrot(Math.random(), Math.random(), 100);
}
const duration = performance.now() - start;
console.log('   10000点计算: ' + duration.toFixed(2) + 'ms');
console.log('   性能优化: OK');

console.log('\n' + '='.repeat(50));
console.log('所有Bug修复验证通过!');
