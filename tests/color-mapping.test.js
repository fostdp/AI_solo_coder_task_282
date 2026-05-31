const { describe, it } = require('node:test');
const assert = require('node:assert');
const {
  getColorFromPalette,
  computeHistogram,
  computeHistogramDistribution
} = require('../src/fractal');

describe('颜色映射边界测试', () => {
  it('t=0应返回黑色或起始色', () => {
    const color = getColorFromPalette(0, 'grayscale');
    assert.deepStrictEqual(color, [0, 0, 0]);
  });

  it('t=1应返回白色或终止色', () => {
    const color = getColorFromPalette(1, 'grayscale');
    assert.deepStrictEqual(color, [255, 255, 255]);
  });

  it('t<0应抛出错误', () => {
    assert.throws(() => {
      getColorFromPalette(-0.1, 'grayscale');
    }, Error);
  });

  it('t>1应抛出错误', () => {
    assert.throws(() => {
      getColorFromPalette(1.1, 'grayscale');
    }, Error);
  });

  it('RGB值应在0-255范围内', () => {
    const schemes = ['rainbow', 'fire', 'ocean', 'grayscale', 'neon', 'ultra'];
    
    schemes.forEach(scheme => {
      for (let t = 0; t <= 1; t += 0.01) {
        const color = getColorFromPalette(t, scheme);
        assert.ok(color[0] >= 0 && color[0] <= 255, `R值 ${color[0]} 超出范围`);
        assert.ok(color[1] >= 0 && color[1] <= 255, `G值 ${color[1]} 超出范围`);
        assert.ok(color[2] >= 0 && color[2] <= 255, `B值 ${color[2]} 超出范围`);
      }
    });
  });

  it('RGB值应为整数', () => {
    const schemes = ['rainbow', 'fire', 'ocean', 'grayscale', 'neon', 'ultra'];
    
    schemes.forEach(scheme => {
      for (let t = 0; t <= 1; t += 0.1) {
        const color = getColorFromPalette(t, scheme);
        assert.ok(Number.isInteger(color[0]), 'R值应为整数');
        assert.ok(Number.isInteger(color[1]), 'G值应为整数');
        assert.ok(Number.isInteger(color[2]), 'B值应为整数');
      }
    });
  });
});

describe('灰度颜色方案测试', () => {
  it('灰度方案R=G=B', () => {
    for (let t = 0; t <= 1; t += 0.1) {
      const color = getColorFromPalette(t, 'grayscale');
      assert.strictEqual(color[0], color[1]);
      assert.strictEqual(color[1], color[2]);
    }
  });

  it('灰度值应随t线性增加', () => {
    const previous = getColorFromPalette(0, 'grayscale');
    for (let t = 0.1; t <= 1; t += 0.1) {
      const current = getColorFromPalette(t, 'grayscale');
      assert.ok(current[0] >= previous[0]);
    }
  });
});

describe('火焰颜色方案测试', () => {
  it('t<0.33时只有红色分量', () => {
    const color = getColorFromPalette(0.2, 'fire');
    assert.ok(color[0] > 0);
    assert.strictEqual(color[1], 0);
    assert.strictEqual(color[2], 0);
  });

  it('0.33<t<0.66时有红色和绿色分量', () => {
    const color = getColorFromPalette(0.5, 'fire');
    assert.ok(color[0] > 0);
    assert.ok(color[1] > 0);
    assert.strictEqual(color[2], 0);
  });

  it('t>0.66时有RGB三分量', () => {
    const color = getColorFromPalette(0.8, 'fire');
    assert.ok(color[0] > 0);
    assert.ok(color[1] > 0);
    assert.ok(color[2] > 0);
  });
});

describe('海洋颜色方案测试', () => {
  it('蓝色分量应始终存在', () => {
    for (let t = 0; t <= 1; t += 0.1) {
      const color = getColorFromPalette(t, 'ocean');
      assert.ok(color[2] >= 100);
    }
  });

  it('蓝色分量应最大', () => {
    for (let t = 0; t <= 1; t += 0.1) {
      const color = getColorFromPalette(t, 'ocean');
      assert.ok(color[2] >= color[0]);
      assert.ok(color[2] >= color[1]);
    }
  });
});

describe('霓虹颜色方案测试', () => {
  it('霓虹方案应使用正弦函数', () => {
    const colors = [];
    for (let t = 0; t <= 1; t += 0.2) {
      colors.push(getColorFromPalette(t, 'neon'));
    }
    
    const hasVariation = colors.some((c, i) => {
      if (i === 0) return false;
      return c[0] !== colors[i - 1][0] || c[1] !== colors[i - 1][1] || c[2] !== colors[i - 1][2];
    });
    assert.ok(hasVariation, '颜色应随t变化');
  });

  it('霓虹分量应在0-255范围内', () => {
    for (let t = 0; t <= 1; t += 0.05) {
      const color = getColorFromPalette(t, 'neon');
      assert.ok(color[0] >= 0 && color[0] <= 255);
      assert.ok(color[1] >= 0 && color[1] <= 255);
      assert.ok(color[2] >= 0 && color[2] <= 255);
    }
  });
});

describe('超炫彩颜色方案测试', () => {
  it('应有更高的频率变化', () => {
    const neonColor = getColorFromPalette(0.3, 'neon');
    const ultraColor = getColorFromPalette(0.3, 'ultra');
    assert.notDeepStrictEqual(neonColor, ultraColor);
  });

  it('应产生丰富的颜色变化', () => {
    const colorSet = new Set();
    for (let t = 0; t <= 1; t += 0.05) {
      const color = getColorFromPalette(t, 'ultra');
      colorSet.add(color.join(','));
    }
    assert.ok(colorSet.size > 10, '应产生至少10种不同颜色');
  });
});

describe('彩虹颜色方案测试', () => {
  it('彩虹方案各分量应平滑变化', () => {
    let prevColor = getColorFromPalette(0, 'rainbow');
    for (let t = 0.01; t <= 1; t += 0.01) {
      const color = getColorFromPalette(t, 'rainbow');
      const diffR = Math.abs(color[0] - prevColor[0]);
      const diffG = Math.abs(color[1] - prevColor[1]);
      const diffB = Math.abs(color[2] - prevColor[2]);
      assert.ok(diffR < 50, '红色分量不应突变');
      assert.ok(diffG < 50, '绿色分量不应突变');
      assert.ok(diffB < 50, '蓝色分量不应突变');
      prevColor = color;
    }
  });
});

describe('默认颜色方案', () => {
  it('未知方案应返回默认灰度', () => {
    const color = getColorFromPalette(0.5, 'unknown_scheme');
    assert.strictEqual(color[0], color[1]);
    assert.strictEqual(color[1], color[2]);
  });
});

describe('直方图计算测试', () => {
  it('应正确统计各迭代次数的像素数', () => {
    const iterationsData = new Float32Array([1, 2, 2, 3, 3, 3]);
    const histogram = computeHistogram(iterationsData, 3, 2, 3);
    
    assert.strictEqual(histogram[0], 0);
    assert.strictEqual(histogram[1], 1);
    assert.strictEqual(histogram[2], 2);
    assert.strictEqual(histogram[3], 3);
  });

  it('直方图长度应为maxIter+1', () => {
    const iterationsData = new Float32Array(100);
    const maxIter = 50;
    const histogram = computeHistogram(iterationsData, maxIter, 10, 10);
    assert.strictEqual(histogram.length, maxIter + 1);
  });

  it('像素总数应等于width*height', () => {
    const width = 10;
    const height = 10;
    const iterationsData = new Float32Array(width * height);
    for (let i = 0; i < width * height; i++) {
      iterationsData[i] = Math.random() * 100;
    }
    
    const histogram = computeHistogram(iterationsData, 100, width, height);
    const total = histogram.reduce((a, b) => a + b, 0);
    assert.strictEqual(total, width * height);
  });

  it('空数据应返回全零直方图', () => {
    const iterationsData = new Float32Array(0);
    const histogram = computeHistogram(iterationsData, 10, 0, 0);
    assert.ok(histogram.every(v => v === 0));
  });

  it('超出maxIter的值应被截断', () => {
    const iterationsData = new Float32Array([100, 200, 150]);
    const histogram = computeHistogram(iterationsData, 100, 1, 3);
    assert.strictEqual(histogram[100], 3);
  });
});

describe('直方图分布计算测试', () => {
  it('分布最后值应为1', () => {
    const histogram = [5, 10, 15, 20];
    const distribution = computeHistogramDistribution(histogram, 3, 50);
    assert.strictEqual(distribution[3], 1);
  });

  it('分布应为非递减序列', () => {
    const histogram = [5, 10, 15, 20];
    const distribution = computeHistogramDistribution(histogram, 3, 50);
    
    for (let i = 1; i < distribution.length; i++) {
      assert.ok(distribution[i] >= distribution[i - 1]);
    }
  });

  it('分布值应在0-1范围内', () => {
    const histogram = new Array(101).fill(0);
    for (let i = 0; i < 100; i++) {
      histogram[i] = Math.floor(Math.random() * 100);
    }
    const distribution = computeHistogramDistribution(histogram, 100, 10000);
    
    distribution.forEach(v => {
      assert.ok(v >= 0 && v <= 1);
    });
  });

  it('均匀直方图应产生线性分布', () => {
    const histogram = new Array(10).fill(10);
    const distribution = computeHistogramDistribution(histogram, 9, 100);
    
    for (let i = 0; i < 9; i++) {
      const expected = (i + 1) / 10;
      assert.ok(Math.abs(distribution[i] - expected) < 0.001);
    }
  });

  it('分布长度应为maxIter+1', () => {
    const histogram = new Array(51).fill(0);
    const distribution = computeHistogramDistribution(histogram, 50, 1000);
    assert.strictEqual(distribution.length, 51);
  });
});

describe('颜色映射综合测试', () => {
  it('所有配色方案应产生不同效果', () => {
    const schemes = ['rainbow', 'fire', 'ocean', 'grayscale', 'neon', 'ultra'];
    const colors = schemes.map(s => getColorFromPalette(0.5, s));
    
    const uniqueColors = new Set(colors.map(c => c.join(',')));
    assert.ok(uniqueColors.size >= 4, '至少应有4种明显不同的配色');
  });

  it('颜色变化应平滑', () => {
    const schemes = ['rainbow', 'neon', 'ultra'];
    
    schemes.forEach(scheme => {
      let prevColor = getColorFromPalette(0, scheme);
      for (let t = 0.01; t <= 1; t += 0.01) {
        const color = getColorFromPalette(t, scheme);
        const distance = Math.sqrt(
          (color[0] - prevColor[0]) ** 2 +
          (color[1] - prevColor[1]) ** 2 +
          (color[2] - prevColor[2]) ** 2
        );
        assert.ok(distance < 100, `${scheme}配色不应有突变`);
        prevColor = color;
      }
    });
  });
});
