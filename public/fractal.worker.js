self.importScripts('fractal-core.js');

let isCancelled = false;

self.onmessage = function(e) {
    const { type, taskId, data } = e.data;
    
    switch (type) {
        case 'render':
            isCancelled = false;
            renderFractal(taskId, data);
            break;
        case 'cancel':
            isCancelled = true;
            break;
        case 'ping':
            self.postMessage({ type: 'pong', taskId });
            break;
    }
};

function renderFractal(taskId, config) {
    const { width, height, zoom, panX, panY, iterations, fractalType, juliaCx, juliaCy, startY, endY } = config;
    const scale = 4 / width;
    
    const resultHeight = endY - startY;
    const iterationsData = new Float32Array(width * resultHeight);
    const histogram = new Uint32Array(iterations + 1);
    
    for (let py = startY; py < endY; py++) {
        if (isCancelled) {
            self.postMessage({ type: 'cancelled', taskId });
            return;
        }
        
        const y = (py - height / 2) * scale / zoom + panY;
        
        for (let px = 0; px < width; px++) {
            const x = (px - width / 2) * scale / zoom + panX;
            
            let iter;
            if (fractalType === 'julia') {
                iter = computeJulia(x, y, juliaCx, juliaCy, iterations);
            } else {
                iter = computeMandelbrot(x, y, iterations);
            }
            
            const idx = (py - startY) * width + px;
            iterationsData[idx] = iter;
            histogram[Math.min(Math.floor(iter), iterations)]++;
        }
    }
    
    self.postMessage({
        type: 'result',
        taskId,
        iterationsData: iterationsData.buffer,
        histogram: histogram.buffer,
        startY,
        endY
    }, [iterationsData.buffer, histogram.buffer]);
}

function computeMandelbrot(cx, cy, maxIter) {
    let x = 0, y = 0;
    let x2 = 0, y2 = 0;
    let iteration = 0;
    
    while (x2 + y2 <= 4 && iteration < maxIter) {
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

function computeJulia(zx, zy, cx, cy, maxIter) {
    let x = zx, y = zy;
    let x2 = x * x, y2 = y * y;
    let iteration = 0;
    
    while (x2 + y2 <= 4 && iteration < maxIter) {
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
