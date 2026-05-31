const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  ESCAPE_RADIUS,
  ESCAPE_RADIUS_SQUARED,
  mandelbrot,
  julia,
  isValidComplex,
  isInMandelbrotView,
  getMandelbrotCardioidPoints
} = require('../src/fractal');

describe('ESCAPE_RADIUS验证', () => {
  it('逃逸半径应为2', () => {
    assert.strictEqual(ESCAPE_RADIUS, 2);
  });

  it('逃逸半径平方应为4', () => {
    assert.strictEqual(ESCAPE_RADIUS_SQUARED, 4);
  });

  it('逃逸半径定义正确', () => {
    assert.strictEqual(ESCAPE_RADIUS * ESCAPE_RADIUS, ESCAPE_RADIUS_SQUARED);
  });
});

describe('曼德勃罗集迭代测试', () => {
  it('原点(0,0)应在集合内', () => {
    const result = mandelbrot(0, 0, 100);
    assert.strictEqual(result, 100);
  });

  it('心形区域点(-0.75, 0)应在集合内', () => {
    const result = mandelbrot(-0.75, 0, 100);
    assert.strictEqual(result, 100);
  });

  it('明显逃逸点(2,0)应快速逃逸', () => {
    const result = mandelbrot(2, 0, 100);
    assert.ok(result < 100);
    assert.ok(result >= 1);
  });

  it('(1,0)应在第2次迭代逃逸', () => {
    const result = mandelbrot(1, 0, 100);
    assert.ok(result < 100);
    assert.ok(Math.floor(result) >= 2);
  });

  it('应返回平滑迭代值（非整数）', () => {
    const result = mandelbrot(0.36, 0.36, 100);
    assert.ok(!Number.isInteger(result));
    assert.ok(result > 0);
    assert.ok(result < 100);
  });

  it('maxIter=0应返回0', () => {
    const result = mandelbrot(0, 0, 0);
    assert.strictEqual(result, 0);
  });

  it('maxIter=1应正确处理', () => {
    const result = mandelbrot(0, 0, 1);
    assert.strictEqual(result, 1);
  });

  it('集合内点应返回maxIter', () => {
    const points = [
      { x: -0.2, y: 0 },
      { x: -0.5, y: 0 },
      { x: 0, y: 0.5 },
      { x: 0, y: -0.5 }
    ];
    
    points.forEach(p => {
      const result = mandelbrot(p.x, p.y, 1000);
      assert.strictEqual(result, 1000, `点(${p.x}, ${p.y})应在集合内`);
    });
  });

  it('集合外点应返回小于maxIter', () => {
    const points = [
      { x: 0.5, y: 0.5 },
      { x: -2, y: 1 },
      { x: 1, y: 0.5 }
    ];
    
    points.forEach(p => {
      const result = mandelbrot(p.x, p.y, 100);
      assert.ok(result < 100, `点(${p.x}, ${p.y})应在集合外`);
    });
  });

  it('迭代次数应为非负数', () => {
    for (let i = 0; i < 10; i++) {
      const x = (Math.random() - 0.5) * 4;
      const y = (Math.random() - 0.5) * 4;
      const result = mandelbrot(x, y, 100);
      assert.ok(result >= 0);
      assert.ok(result <= 100);
    }
  });
});

describe('Julia集迭代测试', () => {
  it('Julia集 - 集合内点测试', () => {
    const result = julia(0, 0, 0, 0, 100);
    assert.strictEqual(result, 100);
  });

  it('Julia集 - 逃逸点', () => {
    const result = julia(2, 2, -0.7, 0.27015, 100);
    assert.ok(result < 100);
  });

  it('Julia集 - 平滑迭代值', () => {
    const result = julia(0.3, 0.3, -0.7, 0.27015, 100);
    assert.ok(!Number.isInteger(result));
  });

  it('不同C参数产生不同结果', () => {
    const result1 = julia(0, 0, -0.7, 0.27015, 100);
    const result2 = julia(0, 0, 0.355, 0.355, 100);
    assert.notStrictEqual(result1, result2);
  });

  it('C=(0,0)时Julia集与单位圆一致', () => {
    const inside = julia(0.5, 0, 0, 0, 100);
    const outside = julia(1.5, 0, 0, 0, 100);
    assert.strictEqual(inside, 100);
    assert.ok(outside < 100);
  });
});

describe('复数有效性验证', () => {
  it('有效复数验证', () => {
    assert.ok(isValidComplex(0, 0));
    assert.ok(isValidComplex(-0.5, 0.5));
    assert.ok(isValidComplex(1.5, -2.5));
  });

  it('无效复数验证', () => {
    assert.ok(!isValidComplex(Infinity, 0));
    assert.ok(!isValidComplex(0, NaN));
    assert.ok(!isValidComplex(NaN, Infinity));
  });
});

describe('曼德勃罗集视图验证', () => {
  it('标准视图内的点', () => {
    assert.ok(isInMandelbrotView(-0.5, 0));
    assert.ok(isInMandelbrotView(-2, 0));
    assert.ok(isInMandelbrotView(0, 1));
    assert.ok(isInMandelbrotView(1, -1));
  });

  it('标准视图外的点', () => {
    assert.ok(!isInMandelbrotView(-3, 0));
    assert.ok(!isInMandelbrotView(2, 0));
    assert.ok(!isInMandelbrotView(0, 2));
  });
});

describe('心形线点生成', () => {
  it('生成指定数量的点', () => {
    const points = getMandelbrotCardioidPoints(10);
    assert.strictEqual(points.length, 10);
  });

  it('所有点都应在曼德勃罗集内', () => {
    const points = getMandelbrotCardioidPoints(50);
    points.forEach(p => {
      const result = mandelbrot(p.x, p.y, 1000);
      assert.strictEqual(result, 1000, `心形线上点(${p.x.toFixed(4)}, ${p.y.toFixed(4)})应在集合内`);
    });
  });

  it('默认生成100个点', () => {
    const points = getMandelbrotCardioidPoints();
    assert.strictEqual(points.length, 100);
  });

  it('点应形成闭合曲线', () => {
    const points = getMandelbrotCardioidPoints(100);
    const first = points[0];
    const last = points[points.length - 1];
    const distance = Math.sqrt((first.x - last.x) ** 2 + (first.y - last.y) ** 2);
    assert.ok(distance < 0.1, '首尾应接近闭合');
  });
});
