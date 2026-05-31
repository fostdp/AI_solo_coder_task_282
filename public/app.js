const canvas = document.getElementById('mandelbrotCanvas');
const ctx = canvas.getContext('2d');

let width, height;
let zoom = 1;
let panX = -0.5;
let panY = 0;
let iterations = 100;
let colorScheme = 'rainbow';
let coloringAlgorithm = 'smooth';
let isDragging = false;
let lastX, lastY;
let fractalType = 'mandelbrot';
let juliaCx = -0.7;
let juliaCy = 0.27015;
let animationFrameId = null;
let isAnimating = false;
let animationStartTime = 0;
let histogram = [];

const COLOR_PALETTES = {
    rainbow: { r: (t) => 9 * (1 - t) * t * t * t * 255, g: (t) => 15 * (1 - t) * (1 - t) * t * t * 255, b: (t) => 8.5 * (1 - t) * (1 - t) * (1 - t) * t * 255 },
    fire: { r: (t) => Math.min(255, t * 3 * 255), g: (t) => Math.max(0, (t - 0.33) * 3 * 255), b: (t) => Math.max(0, (t - 0.66) * 3 * 255) },
    ocean: { r: (t) => t * 100, g: (t) => t * 150 + 50, b: (t) => t * 155 + 100 },
    grayscale: { r: (t) => t * 255, g: (t) => t * 255, b: (t) => t * 255 },
    neon: { r: (t) => Math.sin(t * Math.PI * 2) * 127 + 128, g: (t) => Math.sin(t * Math.PI * 2 + 2) * 127 + 128, b: (t) => Math.sin(t * Math.PI * 2 + 4) * 127 + 128 },
    ultra: { r: (t) => Math.sin(t * Math.PI * 6) * 127 + 128, g: (t) => Math.sin(t * Math.PI * 6 + 2) * 127 + 128, b: (t) => Math.sin(t * Math.PI * 6 + 4) * 127 + 128 }
};

function initCanvas() {
    const container = document.querySelector('.canvas-container');
    width = container.clientWidth - 40;
    height = container.clientHeight - 40;
    canvas.width = width;
    canvas.height = height;
    renderFractal();
}

function mandelbrot(cx, cy, maxIter) {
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

function julia(zx, zy, maxIter) {
    let x = zx, y = zy;
    let x2 = x * x, y2 = y * y;
    let iteration = 0;
    
    while (x2 + y2 <= 4 && iteration < maxIter) {
        y = 2 * x * y + juliaCx;
        x = x2 - y2 + juliaCy;
        x2 = x * x;
        y2 = y * y;
        iteration++;
    }
    
    if (iteration === maxIter) return maxIter;
    
    const logZn = Math.log(x2 + y2) / 2;
    const nu = Math.log(logZn / Math.LN2) / Math.LN2;
    return iteration + 1 - nu;
}

function screenToWorld(px, py, w, h, z, pxn, pyn) {
    const scale = 4 / w;
    return {
        x: (px - w / 2) * scale / z + pxn,
        y: (py - h / 2) * scale / z + pyn
    };
}

function computeIterations(w, h, z, pxn, pyn, targetIter, progressCb) {
    return new Promise((resolve) => {
        const iterationsData = new Float32Array(w * h);
        const hist = new Array(targetIter + 1).fill(0);
        const scale = 4 / w;
        
        let processed = 0;
        const total = w * h;
        
        function processChunk() {
            const chunkSize = Math.min(10000, total - processed);
            
            for (let i = 0; i < chunkSize; i++) {
                const idx = processed + i;
                const px = idx % w;
                const py = Math.floor(idx / w);
                
                const x0 = (px - w / 2) * scale / z + pxn;
                const y0 = (py - h / 2) * scale / z + pyn;
                
                let iter;
                if (fractalType === 'julia') {
                    iter = julia(x0, y0, targetIter);
                } else {
                    iter = mandelbrot(x0, y0, targetIter);
                }
                
                iterationsData[idx] = iter;
                hist[Math.min(Math.floor(iter), targetIter)]++;
            }
            
            processed += chunkSize;
            
            if (progressCb) {
                progressCb(processed / total);
            }
            
            if (processed < total) {
                setTimeout(processChunk, 0);
            } else {
                resolve({ iterationsData, histogram: hist });
            }
        }
        
        processChunk();
    });
}

function computeHistogramDistribution(hist, maxIter, totalPixels) {
    const distribution = new Float32Array(maxIter + 1);
    let sum = 0;
    const totalEscaped = totalPixels - hist[maxIter];
    
    if (totalEscaped === 0) return distribution.fill(0);
    
    for (let i = 0; i < maxIter; i++) {
        sum += hist[i];
        distribution[i] = sum / totalEscaped;
    }
    distribution[maxIter] = 1;
    
    return distribution;
}

function getColorFromPalette(t) {
    const palette = COLOR_PALETTES[colorScheme] || COLOR_PALETTES.rainbow;
    const r = Math.max(0, Math.min(255, Math.floor(palette.r(t))));
    const g = Math.max(0, Math.min(255, Math.floor(palette.g(t))));
    const b = Math.max(0, Math.min(255, Math.floor(palette.b(t))));
    return [r, g, b];
}

function renderPixel(iter, distribution, maxIter) {
    if (iter >= maxIter) return [0, 0, 0];
    
    let t;
    switch (coloringAlgorithm) {
        case 'histogram':
            t = distribution[Math.min(Math.floor(iter), maxIter - 1)];
            break;
        case 'smooth':
        default:
            t = iter / maxIter;
    }
    
    return getColorFromPalette(t);
}

async function renderFractal(w = width, h = height, targetCtx = ctx, targetZoom = zoom, targetPanX = panX, targetPanY = panY, progressCb) {
    const startTime = performance.now();
    document.getElementById('loading').classList.add('active');
    
    try {
        const { iterationsData, histogram: hist } = await computeIterations(w, h, targetZoom, targetPanX, targetPanY, iterations, progressCb);
        histogram = hist;
        
        const imageData = targetCtx.createImageData(w, h);
        const data = imageData.data;
        
        let distribution = null;
        if (coloringAlgorithm === 'histogram') {
            distribution = computeHistogramDistribution(histogram, iterations, w * h);
        }
        
        for (let i = 0; i < w * h; i++) {
            const iter = iterationsData[i];
            const color = renderPixel(iter, distribution, iterations);
            const pixelIdx = i * 4;
            data[pixelIdx] = color[0];
            data[pixelIdx + 1] = color[1];
            data[pixelIdx + 2] = color[2];
            data[pixelIdx + 3] = 255;
        }
        
        targetCtx.putImageData(imageData, 0, 0);
        
        const endTime = performance.now();
        const renderTime = ((endTime - startTime) / 1000).toFixed(2);
        document.getElementById('renderTime').textContent = `渲染时间: ${renderTime}s`;
        
        updateInfo();
    } catch (error) {
        console.error('渲染错误:', error);
    } finally {
        document.getElementById('loading').classList.remove('active');
    }
}

function updateInfo() {
    document.getElementById('zoomLevel').textContent = zoom.toFixed(2);
    document.getElementById('centerX').textContent = panX.toFixed(10);
    document.getElementById('centerY').textContent = panY.toFixed(10);
    document.getElementById('iterationsValue').textContent = iterations;
    
    if (fractalType === 'julia') {
        document.getElementById('juliaInfo').style.display = 'block';
        document.getElementById('juliaC').textContent = `${juliaCx.toFixed(7)} + ${juliaCy.toFixed(7)}i`;
    } else {
        document.getElementById('juliaInfo').style.display = 'none';
    }
}

canvas.addEventListener('mousedown', (e) => {
    isDragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
});

canvas.addEventListener('mousemove', (e) => {
    if (!isDragging) return;
    
    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    
    const scale = 4 / width;
    panX -= dx * scale / zoom;
    panY -= dy * scale / zoom;
    
    lastX = e.clientX;
    lastY = e.clientY;
    
    renderFractal();
});

canvas.addEventListener('mouseup', () => {
    isDragging = false;
});

canvas.addEventListener('mouseleave', () => {
    isDragging = false;
});

canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const world = screenToWorld(mouseX, mouseY, width, height, zoom, panX, panY);
    
    const zoomFactor = e.deltaY > 0 ? 0.8 : 1.25;
    zoom *= zoomFactor;
    
    const scale = 4 / width;
    panX = world.x - (mouseX - width / 2) * scale / zoom;
    panY = world.y - (mouseY - height / 2) * scale / zoom;
    
    renderFractal();
});

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    const world = screenToWorld(mouseX, mouseY, width, height, zoom, panX, panY);
    
    if (e.shiftKey && fractalType === 'julia') {
        juliaCx = world.x;
        juliaCy = world.y;
        document.getElementById('juliaCx').value = juliaCx;
        document.getElementById('juliaCy').value = juliaCy;
        showToast('Julia参数已更新');
    }
    
    zoom *= 2;
    panX = world.x;
    panY = world.y;
    
    renderFractal();
});

document.getElementById('iterations').addEventListener('input', (e) => {
    iterations = parseInt(e.target.value);
    renderFractal();
});

document.getElementById('colorScheme').addEventListener('change', (e) => {
    colorScheme = e.target.value;
    renderFractal();
});

document.getElementById('coloringAlgorithm').addEventListener('change', (e) => {
    coloringAlgorithm = e.target.value;
    renderFractal();
});

document.getElementById('fractalType').addEventListener('change', (e) => {
    fractalType = e.target.value;
    document.getElementById('juliaParams').style.display = fractalType === 'julia' ? 'block' : 'none';
    renderFractal();
});

document.getElementById('juliaCx').addEventListener('change', (e) => {
    juliaCx = parseFloat(e.target.value);
    renderFractal();
});

document.getElementById('juliaCy').addEventListener('change', (e) => {
    juliaCy = parseFloat(e.target.value);
    renderFractal();
});

document.getElementById('animationFrames').addEventListener('input', (e) => {
    document.getElementById('framesValue').textContent = e.target.value;
});

function zoomIn() {
    zoom *= 2;
    renderFractal();
}

function zoomOut() {
    zoom /= 2;
    renderFractal();
}

function resetView() {
    zoom = 1;
    panX = -0.5;
    panY = 0;
    renderFractal();
    showToast('视图已重置');
}

function captureJuliaFromMandelbrot() {
    fractalType = 'mandelbrot';
    document.getElementById('fractalType').value = 'mandelbrot';
    document.getElementById('juliaParams').style.display = 'none';
    showToast('切换到曼德勃罗集，Shift+点击选择Julia参数');
}

function toggleSection(id) {
    const header = document.querySelector(`#${id}`).previousElementSibling;
    const content = document.getElementById(id);
    header.classList.toggle('collapsed');
    content.classList.toggle('collapsed');
}

let currentAnimationFrame = null;

function startAnimation() {
    if (isAnimating) return;
    
    isAnimating = true;
    const animationType = document.getElementById('animationType').value;
    const totalFrames = parseInt(document.getElementById('animationFrames').value);
    const speed = parseInt(document.getElementById('animationSpeed').value);
    let frameCount = 0;
    let lastFrameTime = performance.now();
    const frameInterval = 1000 / Math.min(60, speed * 10);
    
    showToast(`动画开始: ${animationType}`);
    
    function animate(currentTime) {
        if (!isAnimating) return;
        
        const deltaTime = currentTime - lastFrameTime;
        if (deltaTime < frameInterval) {
            currentAnimationFrame = requestAnimationFrame(animate);
            return;
        }
        
        lastFrameTime = currentTime;
        const progress = frameCount / totalFrames;
        document.getElementById('animationProgress').style.width = `${progress * 100}%`;
        
        switch (animationType) {
            case 'zoom':
                zoom *= 1 + 0.02 * speed / 5;
                break;
            
            case 'julia':
                const angle = progress * Math.PI * 4;
                juliaCx = 0.7885 * Math.cos(angle);
                juliaCy = 0.7885 * Math.sin(angle);
                document.getElementById('juliaCx').value = juliaCx;
                document.getElementById('juliaCy').value = juliaCy;
                break;
            
            case 'color':
                const schemes = ['rainbow', 'fire', 'ocean', 'neon', 'ultra'];
                const schemeIndex = Math.floor(progress * schemes.length) % schemes.length;
                colorScheme = schemes[schemeIndex];
                document.getElementById('colorScheme').value = colorScheme;
                break;
        }
        
        renderFractal();
        frameCount++;
        
        if (frameCount < totalFrames) {
            currentAnimationFrame = requestAnimationFrame(animate);
        } else {
            stopAnimation();
            showToast('动画完成!');
        }
    }
    
    currentAnimationFrame = requestAnimationFrame(animate);
}

function stopAnimation() {
    isAnimating = false;
    if (currentAnimationFrame) {
        cancelAnimationFrame(currentAnimationFrame);
        currentAnimationFrame = null;
    }
    document.getElementById('animationProgress').style.width = '0%';
}

async function exportHighRes() {
    const exportWidth = parseInt(document.getElementById('exportWidth').value);
    const exportHeight = parseInt(document.getElementById('exportHeight').value);
    
    if (exportWidth > 16000 || exportHeight > 16000) {
        showToast('分辨率过高，最大16000x16000', true);
        return;
    }
    
    showToast(`正在生成 ${exportWidth}x${exportHeight} 图像...`);
    document.getElementById('loading').classList.add('active');
    
    try {
        const tempCanvas = document.createElement('canvas');
        tempCanvas.width = exportWidth;
        tempCanvas.height = exportHeight;
        const tempCtx = tempCanvas.getContext('2d');
        
        const tileSize = 2000;
        const cols = Math.ceil(exportWidth / tileSize);
        const rows = Math.ceil(exportHeight / tileSize);
        let renderedTiles = 0;
        const totalTiles = cols * rows;
        
        for (let row = 0; row < rows; row++) {
            for (let col = 0; col < cols; col++) {
                const tileX = col * tileSize;
                const tileY = row * tileSize;
                const tileW = Math.min(tileSize, exportWidth - tileX);
                const tileH = Math.min(tileSize, exportHeight - tileY);
                
                const tileCanvas = document.createElement('canvas');
                tileCanvas.width = tileW;
                tileCanvas.height = tileH;
                const tileCtx = tileCanvas.getContext('2d');
                
                await new Promise((resolve) => setTimeout(resolve, 0));
                
                const tilePanX = panX - tileX / (exportWidth / 4) / zoom;
                const tilePanY = panY - tileY / (exportHeight / 4) / zoom;
                
                const { iterationsData, histogram: tileHist } = await computeIterations(
                    tileW, tileH, zoom, tilePanX, tilePanY, iterations
                );
                
                const tileDistribution = computeHistogramDistribution(tileHist, iterations, tileW * tileH);
                
                const tileImageData = tileCtx.createImageData(tileW, tileH);
                const tileData = tileImageData.data;
                
                for (let i = 0; i < tileW * tileH; i++) {
                    const iter = iterationsData[i];
                    const color = renderPixel(iter, tileDistribution, iterations);
                    const pixelIdx = i * 4;
                    tileData[pixelIdx] = color[0];
                    tileData[pixelIdx + 1] = color[1];
                    tileData[pixelIdx + 2] = color[2];
                    tileData[pixelIdx + 3] = 255;
                }
                
                tileCtx.putImageData(tileImageData, 0, 0);
                tempCtx.drawImage(tileCanvas, tileX, tileY);
                
                renderedTiles++;
                document.getElementById('animationProgress').style.width = `${(renderedTiles / totalTiles) * 100}%`;
            }
        }
        
        const link = document.createElement('a');
        link.download = `fractal_${exportWidth}x${exportHeight}_${Date.now()}.png`;
        link.href = tempCanvas.toDataURL('image/png');
        link.click();
        
        showToast('高清图像已导出!');
    } catch (error) {
        console.error('导出失败:', error);
        showToast('导出失败: ' + error.message, true);
    } finally {
        document.getElementById('loading').classList.remove('active');
        document.getElementById('animationProgress').style.width = '0%';
    }
}

async function generateVideo() {
    const totalFrames = parseInt(document.getElementById('animationFrames').value);
    const fps = 30;
    const frameInterval = 1000 / fps;
    
    showToast(`开始生成 ${totalFrames} 帧视频...`);
    document.getElementById('loading').classList.add('active');
    
    try {
        const frames = [];
        let lastTime = performance.now();
        
        for (let i = 0; i < totalFrames; i++) {
            const now = performance.now();
            const elapsed = now - lastTime;
            if (elapsed < frameInterval) {
                await new Promise(r => setTimeout(r, frameInterval - elapsed));
            }
            lastTime = performance.now();
            
            const progress = i / totalFrames;
            document.getElementById('animationProgress').style.width = `${progress * 100}%`;
            
            const angle = progress * Math.PI * 4;
            juliaCx = 0.7885 * Math.cos(angle);
            juliaCy = 0.7885 * Math.sin(angle);
            document.getElementById('juliaCx').value = juliaCx;
            document.getElementById('juliaCy').value = juliaCy;
            
            await renderFractal();
            frames.push(canvas.toDataURL('image/jpeg', 0.8));
        }
        
        document.getElementById('animationProgress').style.width = '0%';
        showToast(`已生成 ${frames.length} 帧! 请查看控制台`);
        console.log('视频帧数据:', frames.length, 'frames');
    } catch (error) {
        console.error('视频生成失败:', error);
        showToast('视频生成失败: ' + error.message, true);
    } finally {
        document.getElementById('loading').classList.remove('active');
    }
}

async function saveScreenshot() {
    try {
        const image = canvas.toDataURL('image/png');
        const timestamp = Date.now();
        
        const saveData = {
            image,
            coordinates: { x: panX, y: panY },
            iterations,
            zoom,
            panX,
            panY,
            fractalType,
            juliaCx,
            juliaCy,
            colorScheme,
            coloringAlgorithm,
            timestamp
        };
        
        const response = await fetch('/api/save', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(saveData)
        });
        
        const result = await response.json();
        
        if (result.success) {
            showToast(`截图已保存: ${result.fileName}`);
        } else {
            showToast('保存失败', true);
        }
    } catch (error) {
        console.error('保存失败:', error);
        showToast('保存失败: ' + error.message, true);
    }
}

function showToast(message, isError = false) {
    const toast = document.getElementById('toast');
    toast.textContent = message;
    toast.className = 'toast show' + (isError ? ' error' : '');
    
    setTimeout(() => {
        toast.classList.remove('show');
    }, 3000);
}

window.addEventListener('resize', () => {
    initCanvas();
});

window.addEventListener('load', () => {
    initCanvas();
});

window.addEventListener('beforeunload', () => {
    stopAnimation();
});
