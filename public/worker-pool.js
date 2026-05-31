class WorkerPool {
    constructor(workerPath, poolSize = navigator.hardwareConcurrency || 4) {
        this.workerPath = workerPath;
        this.poolSize = poolSize;
        this.workers = [];
        this.taskQueue = [];
        this.activeTasks = new Map();
        this.taskIdCounter = 0;
        this.init();
    }
    
    init() {
        for (let i = 0; i < this.poolSize; i++) {
            const worker = new Worker(this.workerPath);
            worker.onmessage = (e) => this.handleWorkerMessage(worker, e);
            worker.onerror = (e) => this.handleWorkerError(worker, e);
            this.workers.push(worker);
        }
        console.log(`Worker池初始化: ${this.poolSize}个Worker`);
    }
    
    submitTask(type, data, transfer = []) {
        return new Promise((resolve, reject) => {
            const taskId = ++this.taskIdCounter;
            const task = {
                id: taskId,
                type,
                data,
                transfer,
                resolve,
                reject,
                startTime: performance.now()
            };
            
            this.taskQueue.push(task);
            this.processQueue();
        });
    }
    
    processQueue() {
        const idleWorkers = this.workers.filter(w => !w.busy);
        
        while (this.taskQueue.length > 0 && idleWorkers.length > 0) {
            const task = this.taskQueue.shift();
            const worker = idleWorkers.shift();
            
            worker.busy = true;
            worker.currentTaskId = task.id;
            this.activeTasks.set(task.id, { task, worker });
            
            worker.postMessage({
                type: task.type,
                taskId: task.id,
                data: task.data
            }, task.transfer);
        }
    }
    
    handleWorkerMessage(worker, e) {
        const { type, taskId } = e.data;
        const taskInfo = this.activeTasks.get(taskId);
        
        if (!taskInfo) return;
        
        worker.busy = false;
        this.activeTasks.delete(taskId);
        
        const duration = performance.now() - taskInfo.task.startTime;
        console.log(`任务 ${taskId} 完成, 耗时: ${duration.toFixed(2)}ms`);
        
        if (type === 'result') {
            taskInfo.task.resolve(e.data);
        } else if (type === 'cancelled') {
            taskInfo.task.resolve({ cancelled: true });
        } else {
            taskInfo.task.resolve(e.data);
        }
        
        this.processQueue();
    }
    
    handleWorkerError(worker, error) {
        console.error('Worker错误:', error);
        worker.busy = false;
        this.processQueue();
    }
    
    cancelAll() {
        this.taskQueue = [];
        this.activeTasks.forEach(({ worker }) => {
            worker.postMessage({ type: 'cancel' });
        });
    }
    
    terminate() {
        this.cancelAll();
        this.workers.forEach(w => w.terminate());
        this.workers = [];
    }
}

class ParallelFractalRenderer {
    constructor(canvas, poolSize) {
        this.canvas = canvas;
        this.ctx = canvas.getContext('2d');
        this.pool = new WorkerPool('fractal.worker.js', poolSize);
        this.currentRenderId = null;
    }
    
    async render(config) {
        const { width, height, iterations, coloringAlgorithm, colorScheme } = config;
        
        if (this.currentRenderId) {
            this.pool.cancelAll();
        }
        
        this.currentRenderId = {};
        
        const tileHeight = Math.ceil(height / this.pool.poolSize);
        const tasks = [];
        
        for (let i = 0; i < this.pool.poolSize; i++) {
            const startY = i * tileHeight;
            const endY = Math.min(startY + tileHeight, height);
            
            if (startY >= endY) continue;
            
            tasks.push(
                this.pool.submitTask('render', {
                    ...config,
                    startY,
                    endY
                })
            );
        }
        
        const startTime = performance.now();
        const results = await Promise.all(tasks);
        const renderTime = performance.now() - startTime;
        
        const combinedData = new Float32Array(width * height);
        const combinedHistogram = new Uint32Array(iterations + 1);
        
        results.forEach(result => {
            if (result.cancelled) return;
            
            const { iterationsData, histogram, startY } = result;
            const data = new Float32Array(iterationsData);
            const hist = new Uint32Array(histogram);
            
            const tileHeight = data.length / width;
            for (let py = 0; py < tileHeight; py++) {
                for (let px = 0; px < width; px++) {
                    const srcIdx = py * width + px;
                    const dstIdx = (startY + py) * width + px;
                    combinedData[dstIdx] = data[srcIdx];
                }
            }
            
            for (let i = 0; i < hist.length; i++) {
                combinedHistogram[i] += hist[i];
            }
        });
        
        let distribution = null;
        if (coloringAlgorithm === 'histogram') {
            distribution = this.computeDistribution(combinedHistogram, iterations, width * height);
        }
        
        const imageData = this.ctx.createImageData(width, height);
        this.applyColors(combinedData, distribution, iterations, colorScheme, imageData.data);
        
        this.ctx.putImageData(imageData, 0, 0);
        
        return { renderTime, pixelCount: width * height };
    }
    
    computeDistribution(histogram, maxIter, totalPixels) {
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
    
    applyColors(iterationsData, distribution, maxIter, colorScheme, output) {
        const palette = this.getColorPalette(colorScheme);
        
        for (let i = 0; i < iterationsData.length; i++) {
            const iter = iterationsData[i];
            const pixelIdx = i * 4;
            
            if (iter >= maxIter) {
                output[pixelIdx] = 0;
                output[pixelIdx + 1] = 0;
                output[pixelIdx + 2] = 0;
            } else {
                let t;
                if (distribution) {
                    t = distribution[Math.min(Math.floor(iter), maxIter - 1)];
                } else {
                    t = iter / maxIter;
                }
                
                const color = palette(t);
                output[pixelIdx] = color[0];
                output[pixelIdx + 1] = color[1];
                output[pixelIdx + 2] = color[2];
            }
            output[pixelIdx + 3] = 255;
        }
    }
    
    getColorPalette(scheme) {
        switch (scheme) {
            case 'rainbow':
                return t => [
                    Math.floor(9 * (1 - t) * t * t * t * 255),
                    Math.floor(15 * (1 - t) * (1 - t) * t * t * 255),
                    Math.floor(8.5 * (1 - t) * (1 - t) * (1 - t) * t * 255)
                ];
            case 'fire':
                return t => [
                    Math.floor(Math.min(255, t * 3 * 255)),
                    Math.floor(Math.max(0, (t - 0.33) * 3 * 255)),
                    Math.floor(Math.max(0, (t - 0.66) * 3 * 255))
                ];
            case 'ocean':
                return t => [
                    Math.floor(t * 100),
                    Math.floor(t * 150 + 50),
                    Math.floor(t * 155 + 100)
                ];
            case 'grayscale':
                const gray = Math.floor(t * 255);
                return () => [gray, gray, gray];
            case 'neon':
                return t => [
                    Math.floor(Math.sin(t * Math.PI * 2) * 127 + 128),
                    Math.floor(Math.sin(t * Math.PI * 2 + 2) * 127 + 128),
                    Math.floor(Math.sin(t * Math.PI * 2 + 4) * 127 + 128)
                ];
            case 'ultra':
                return t => [
                    Math.floor(Math.sin(t * Math.PI * 6) * 127 + 128),
                    Math.floor(Math.sin(t * Math.PI * 6 + 2) * 127 + 128),
                    Math.floor(Math.sin(t * Math.PI * 6 + 4) * 127 + 128)
                ];
            default:
                return t => [Math.floor(t * 255), Math.floor(t * 255), Math.floor(t * 255)];
        }
    }
    
    destroy() {
        this.pool.terminate();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = { WorkerPool, ParallelFractalRenderer };
}
