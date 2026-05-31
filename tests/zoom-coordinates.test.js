const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  computeZoomLevel,
  screenToWorld,
  worldToScreen
} = require('../src/fractal');

describe('缩放级别计算', () => {
  it('默认视图缩放级别应为1', () => {
    const zoom = computeZoomLevel(4, 0);
    assert.strictEqual(zoom, 1);
  });

  it('视图宽度减半，缩放级别加倍', () => {
    const zoom1 = computeZoomLevel(4, 0);
    const zoom2 = computeZoomLevel(2, 0);
    assert.strictEqual(zoom2, zoom1 * 2);
  });

  it('视图宽度加倍，缩放级别减半', () => {
    const zoom1 = computeZoomLevel(2, 0);
    const zoom2 = computeZoomLevel(4, 0);
    assert.strictEqual(zoom2, zoom1 * 0.5);
  });

  it('高缩放级别测试', () => {
    const zoom = computeZoomLevel(0.0001, 0);
    assert.strictEqual(zoom, 40000);
  });

  it('缩放级别应为正数', () => {
    for (let i = 1; i <= 1000; i *= 10) {
      const zoom = computeZoomLevel(i, 0);
      assert.ok(zoom > 0);
    }
  });
});

describe('屏幕坐标转世界坐标', () => {
  const width = 800;
  const height = 600;

  it('屏幕中心应映射到视图中心', () => {
    const result = screenToWorld(width / 2, height / 2, width, height, 1, 0, 0);
    assert.ok(Math.abs(result.x) < 0.001);
    assert.ok(Math.abs(result.y) < 0.001);
  });

  it('屏幕左上角应映射到(-2, -2)', () => {
    const result = screenToWorld(0, 0, width, height, 1, 0, 0);
    assert.strictEqual(result.x, -2);
    assert.strictEqual(result.y, -2);
  });

  it('屏幕右下角应映射到(2, 2)', () => {
    const result = screenToWorld(width, height, width, height, 1, 0, 0);
    assert.strictEqual(result.x, 2);
    assert.strictEqual(result.y, 2);
  });

  it('平移测试 - x轴向右平移', () => {
    const panX = 0.5;
    const result1 = screenToWorld(width / 2, height / 2, width, height, 1, 0, 0);
    const result2 = screenToWorld(width / 2, height / 2, width, height, 1, panX, 0);
    assert.strictEqual(result2.x, result1.x + panX);
  });

  it('平移测试 - y轴向上平移', () => {
    const panY = 0.5;
    const result1 = screenToWorld(width / 2, height / 2, width, height, 1, 0, 0);
    const result2 = screenToWorld(width / 2, height / 2, width, height, 1, 0, panY);
    assert.strictEqual(result2.y, result1.y + panY);
  });

  it('缩放测试 - 2倍缩放', () => {
    const result1 = screenToWorld(0, 0, width, height, 1, 0, 0);
    const result2 = screenToWorld(0, 0, width, height, 2, 0, 0);
    assert.strictEqual(result2.x, -1);
    assert.strictEqual(result2.y, -1);
  });

  it('高缩放测试 - 100倍', () => {
    const result = screenToWorld(width / 2 + 1, height / 2 + 1, width, height, 100, 0, 0);
    assert.ok(result.x > 0);
    assert.ok(result.x < 0.1);
  });

  it('坐标转换应为连续函数', () => {
    for (let i = 0; i < 10; i++) {
      const px1 = width / 2 + i;
      const px2 = width / 2 + i + 1;
      const result1 = screenToWorld(px1, height / 2, width, height, 1, 0, 0);
      const result2 = screenToWorld(px2, height / 2, width, height, 1, 0, 0);
      const diff = Math.abs(result2.x - result1.x);
      assert.ok(diff > 0 && diff < 0.01);
    }
  });

  it('不同画布尺寸测试 - 正方形', () => {
    const squareSize = 400;
    const result = screenToWorld(0, 0, squareSize, squareSize, 1, 0, 0);
    assert.strictEqual(result.x, -2);
    assert.strictEqual(result.y, -2);
  });

  it('负坐标测试', () => {
    const result = screenToWorld(-100, -100, width, height, 1, 0, 0);
    assert.ok(result.x < -2);
    assert.ok(result.y < -1.5);
  });
});

describe('世界坐标转屏幕坐标', () => {
  const width = 800;
  const height = 600;

  it('世界原点应映射到屏幕中心', () => {
    const result = worldToScreen(0, 0, width, height, 1, 0, 0);
    assert.strictEqual(result.px, width / 2);
    assert.strictEqual(result.py, height / 2);
  });

  it('(-2, -2)应映射到屏幕左上角', () => {
    const result = worldToScreen(-2, -2, width, height, 1, 0, 0);
    assert.strictEqual(result.px, 0);
    assert.strictEqual(result.py, 0);
  });

  it('(2, 2)应映射到屏幕右下角', () => {
    const result = worldToScreen(2, 2, width, height, 1, 0, 0);
    assert.strictEqual(result.px, width);
    assert.strictEqual(result.py, height);
  });

  it('与screenToWorld互逆', () => {
    const testPoints = [
      { px: 100, py: 100 },
      { px: 400, py: 300 },
      { px: 700, py: 500 },
      { px: 250, py: 450 }
    ];

    testPoints.forEach(({ px, py }) => {
      const world = screenToWorld(px, py, width, height, 1, 0, 0);
      const screen = worldToScreen(world.x, world.y, width, height, 1, 0, 0);
      assert.ok(Math.abs(screen.px - px) < 0.001);
      assert.ok(Math.abs(screen.py - py) < 0.001);
    });
  });

  it('平移后互逆性', () => {
    const panX = -0.5;
    const panY = 0.3;
    const world = screenToWorld(100, 100, width, height, 1, panX, panY);
    const screen = worldToScreen(world.x, world.y, width, height, 1, panX, panY);
    assert.ok(Math.abs(screen.px - 100) < 0.001);
    assert.ok(Math.abs(screen.py - 100) < 0.001);
  });

  it('缩放后互逆性', () => {
    const zoom = 100;
    const world = screenToWorld(400, 300, width, height, zoom, 0, 0);
    const screen = worldToScreen(world.x, world.y, width, height, zoom, 0, 0);
    assert.ok(Math.abs(screen.px - 400) < 0.001);
    assert.ok(Math.abs(screen.py - 300) < 0.001);
  });

  it('高缩放级别坐标转换', () => {
    const zoom = 1000000;
    const world = screenToWorld(401, 301, width, height, zoom, 0, 0);
    assert.ok(Number.isFinite(world.x));
    assert.ok(Number.isFinite(world.y));
  });
});

describe('坐标转换一致性', () => {
  const width = 800;
  const height = 600;

  it('连续缩放和平移后一致性', () => {
    let zoom = 1;
    let panX = 0;
    let panY = 0;

    for (let i = 0; i < 5; i++) {
      zoom *= 2;
      panX += 0.1;
      panY -= 0.1;

      const center = screenToWorld(width / 2, height / 2, width, height, zoom, panX, panY);
      const back = worldToScreen(center.x, center.y, width, height, zoom, panX, panY);
      
      assert.ok(Math.abs(back.px - width / 2) < 0.001);
      assert.ok(Math.abs(back.py - height / 2) < 0.001);
    }
  });

  it('不同缩放级别的视场验证', () => {
    const zooms = [1, 2, 5, 10, 100];
    
    zooms.forEach(zoom => {
      const topLeft = screenToWorld(0, 0, width, height, zoom, 0, 0);
      const bottomRight = screenToWorld(width, height, width, height, zoom, 0, 0);
      const viewWidth = bottomRight.x - topLeft.x;
      const expectedWidth = 4 / zoom;
      
      assert.ok(Math.abs(viewWidth - expectedWidth) < 0.001);
    });
  });
});
