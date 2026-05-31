const ESCAPE_RADIUS = 2;
const ESCAPE_RADIUS_SQUARED = ESCAPE_RADIUS * ESCAPE_RADIUS;

function mandelbrot(cx, cy, maxIter) {
  let x = 0, y = 0;
  let x2 = 0, y2 = 0;
  let iteration = 0;

  while (x2 + y2 <= ESCAPE_RADIUS_SQUARED && iteration < maxIter) {
    y = 2 * x * y + cy;
    x = x2 - y2 + cx;
    x2 = x * x;
    y2 = y * y;
    iteration++;
  }

  if (iteration === maxIter) return maxIter;

  const logZn = Math.log(x2 + y2) / 2;
  const nu = Math.log(logZn / Math.LN2) / Math.LN2;
  return iteration + 1 - nu;
}

function julia(zx, zy, cx, cy, maxIter) {
  let x = zx, y = zy;
  let x2 = x * x, y2 = y * y;
  let iteration = 0;

  while (x2 + y2 <= ESCAPE_RADIUS_SQUARED && iteration < maxIter) {
    y = 2 * x * y + cy;
    x = x2 - y2 + cx;
    x2 = x * x;
    y2 = y * y;
    iteration++;
  }

  if (iteration === maxIter) return maxIter;

  const logZn = Math.log(x2 + y2) / 2;
  const nu = Math.log(logZn / Math.LN2) / Math.LN2;
  return iteration + 1 - nu;
}

function computeZoomLevel(viewWidth) {
  const defaultView = 4;
  return defaultView / viewWidth;
}

function screenToWorld(px, py, width, height, zoom, panX, panY) {
  const scale = 4 / width;
  return {
    x: (px - width / 2) * scale / zoom + panX,
    y: (py - height / 2) * scale / zoom + panY
  };
}

function worldToScreen(wx, wy, width, height, zoom, panX, panY) {
  const scale = 4 / width;
  return {
    px: (wx - panX) * zoom / scale + width / 2,
    py: (wy - panY) * zoom / scale + height / 2
  };
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function getColorFromPalette(t, colorScheme) {
  if (t < 0 || t > 1) {
    throw new Error('Color mapping value must be between 0 and 1');
  }

  switch (colorScheme) {
    case 'rainbow':
      return [
        clamp(Math.floor(9 * (1 - t) * t * t * t * 255), 0, 255),
        clamp(Math.floor(15 * (1 - t) * (1 - t) * t * t * 255), 0, 255),
        clamp(Math.floor(8.5 * (1 - t) * (1 - t) * (1 - t) * t * 255), 0, 255)
      ];

    case 'fire':
      return [
        clamp(Math.floor(t * 3 * 255), 0, 255),
        clamp(Math.floor((t - 0.33) * 3 * 255), 0, 255),
        clamp(Math.floor((t - 0.66) * 3 * 255), 0, 255)
      ];

    case 'ocean':
      return [
        clamp(Math.floor(t * 100), 0, 255),
        clamp(Math.floor(t * 150 + 50), 0, 255),
        clamp(Math.floor(t * 155 + 100), 0, 255)
      ];

    case 'grayscale':
      const gray = clamp(Math.floor(t * 255), 0, 255);
      return [gray, gray, gray];

    case 'neon':
      return [
        clamp(Math.floor(Math.sin(t * Math.PI * 2) * 127 + 128), 0, 255),
        clamp(Math.floor(Math.sin(t * Math.PI * 2 + 2) * 127 + 128), 0, 255),
        clamp(Math.floor(Math.sin(t * Math.PI * 2 + 4) * 127 + 128), 0, 255)
      ];

    case 'ultra':
      return [
        clamp(Math.floor(Math.sin(t * Math.PI * 6) * 127 + 128), 0, 255),
        clamp(Math.floor(Math.sin(t * Math.PI * 6 + 2) * 127 + 128), 0, 255),
        clamp(Math.floor(Math.sin(t * Math.PI * 6 + 4) * 127 + 128), 0, 255)
      ];

    default:
      const defaultGray = clamp(Math.floor(t * 255), 0, 255);
      return [defaultGray, defaultGray, defaultGray];
  }
}

function computeHistogram(iterationsData, maxIter) {
  const histogram = new Uint32Array(maxIter + 1);
  for (let i = 0; i < iterationsData.length; i++) {
    const iter = Math.min(Math.floor(iterationsData[i]), maxIter);
    histogram[iter]++;
  }
  return histogram;
}

function computeHistogramDistribution(histogram, maxIter, totalPixels) {
  const distribution = new Float32Array(maxIter + 1);
  let sum = 0;
  const totalEscaped = totalPixels - histogram[maxIter];

  if (totalEscaped === 0) return distribution.fill(0);

  for (let i = 0; i < maxIter; i++) {
    sum += histogram[i];
    distribution[i] = sum / totalEscaped;
  }
  distribution[maxIter] = 1;
  return distribution;
}

function isValidComplex(x, y) {
  return Number.isFinite(x) && Number.isFinite(y);
}

function isInMandelbrotView(x, y) {
  return x >= -2.5 && x <= 1 && y >= -1 && y <= 1;
}

function getMandelbrotCardioidPoints(numPoints = 100) {
  const points = [];
  for (let i = 0; i < numPoints; i++) {
    const t = (i / numPoints) * Math.PI * 2;
    const x = 0.5 * Math.cos(t) - 0.25 * Math.cos(2 * t);
    const y = 0.5 * Math.sin(t) - 0.25 * Math.sin(2 * t);
    points.push({ x, y });
  }
  return points;
}

function computeIterationsChunked(width, height, zoom, panX, panY, maxIter, fractalType = 'mandelbrot', juliaCx = 0, juliaCy = 0, chunkSize = 10000) {
  return new Promise((resolve) => {
    const iterationsData = new Float32Array(width * height);
    const histogram = new Uint32Array(maxIter + 1);
    const scale = 4 / width;

    let processed = 0;
    const total = width * height;

    function processChunk() {
      const end = Math.min(processed + chunkSize, total);

      for (let i = processed; i < end; i++) {
        const px = i % width;
        const py = Math.floor(i / width);

        const x0 = (px - width / 2) * scale / zoom + panX;
        const y0 = (py - height / 2) * scale / zoom + panY;

        let iter;
        if (fractalType === 'julia') {
          iter = julia(x0, y0, juliaCx, juliaCy, maxIter);
        } else {
          iter = mandelbrot(x0, y0, maxIter);
        }

        iterationsData[i] = iter;
        histogram[Math.min(Math.floor(iter), maxIter)]++;
      }

      processed = end;

      if (processed < total) {
        setTimeout(processChunk, 0);
      } else {
        resolve({ iterationsData, histogram });
      }
    }

    processChunk();
  });
}

module.exports = {
  ESCAPE_RADIUS,
  ESCAPE_RADIUS_SQUARED,
  mandelbrot,
  julia,
  computeZoomLevel,
  screenToWorld,
  worldToScreen,
  getColorFromPalette,
  computeHistogram,
  computeHistogramDistribution,
  isValidComplex,
  isInMandelbrotView,
  getMandelbrotCardioidPoints,
  computeIterationsChunked
};
