class CoordinateStore {
    constructor() {
        this.version = 1;
    }
    
    serializeFractalState(state) {
        const { zoom, panX, panY, iterations, fractalType, juliaCx, juliaCy, colorScheme, coloringAlgorithm } = state;
        
        const jsonData = {
            v: this.version,
            z: zoom,
            px: panX,
            py: panY,
            i: iterations,
            t: fractalType,
            jx: juliaCx,
            jy: juliaCy,
            cs: colorScheme,
            ca: coloringAlgorithm
        };
        
        return JSON.stringify(jsonData);
    }
    
    deserializeFractalState(jsonString) {
        const data = JSON.parse(jsonString);
        
        if (data.v !== this.version) {
            console.warn(`版本不匹配: 期望 ${this.version}, 实际 ${data.v}`);
        }
        
        return {
            zoom: data.z,
            panX: data.px,
            panY: data.py,
            iterations: data.i,
            fractalType: data.t,
            juliaCx: data.jx,
            juliaCy: data.jy,
            colorScheme: data.cs,
            coloringAlgorithm: data.ca
        };
    }
    
    serializeIterationData(iterationsData, width, height) {
        const buffer = new ArrayBuffer(16 + iterationsData.length * 4);
        const view = new DataView(buffer);
        const floats = new Float32Array(buffer, 16);
        
        view.setUint32(0, this.version, true);
        view.setUint32(4, width, true);
        view.setUint32(8, height, true);
        view.setUint32(12, iterationsData.length, true);
        
        for (let i = 0; i < iterationsData.length; i++) {
            floats[i] = iterationsData[i];
        }
        
        return buffer;
    }
    
    deserializeIterationData(buffer) {
        const view = new DataView(buffer);
        const version = view.getUint32(0, true);
        const width = view.getUint32(4, true);
        const height = view.getUint32(8, true);
        const length = view.getUint32(12, true);
        
        if (version !== this.version) {
            console.warn(`版本不匹配: 期望 ${this.version}, 实际 ${version}`);
        }
        
        const iterationsData = new Float32Array(buffer, 16, length);
        
        return {
            width,
            height,
            iterationsData
        };
    }
    
    serializeHistogram(histogram) {
        const buffer = new ArrayBuffer(8 + histogram.length * 4);
        const view = new DataView(buffer);
        const uints = new Uint32Array(buffer, 8);
        
        view.setUint32(0, this.version, true);
        view.setUint32(4, histogram.length, true);
        
        for (let i = 0; i < histogram.length; i++) {
            uints[i] = histogram[i];
        }
        
        return buffer;
    }
    
    deserializeHistogram(buffer) {
        const view = new DataView(buffer);
        const version = view.getUint32(0, true);
        const length = view.getUint32(4, true);
        
        return new Uint32Array(buffer, 8, length);
    }
    
    serializeAnimationKeyframes(keyframes) {
        const frameCount = keyframes.length;
        const headerSize = 12;
        const frameSize = 8 * 8;
        const totalSize = headerSize + frameCount * frameSize;
        
        const buffer = new ArrayBuffer(totalSize);
        const view = new DataView(buffer);
        
        view.setUint32(0, this.version, true);
        view.setUint32(4, frameCount, true);
        view.setUint32(8, frameSize, true);
        
        for (let i = 0; i < frameCount; i++) {
            const frame = keyframes[i];
            const offset = headerSize + i * frameSize;
            
            view.setFloat64(offset, frame.zoom, true);
            view.setFloat64(offset + 8, frame.panX, true);
            view.setFloat64(offset + 16, frame.panY, true);
            view.setFloat64(offset + 24, frame.juliaCx || 0, true);
            view.setFloat64(offset + 32, frame.juliaCy || 0, true);
            view.setFloat64(offset + 40, frame.duration || 0, true);
            view.setFloat64(offset + 48, frame.easing || 0, true);
            view.setUint32(offset + 56, frame.iterations || 0, true);
        }
        
        return buffer;
    }
    
    deserializeAnimationKeyframes(buffer) {
        const view = new DataView(buffer);
        const version = view.getUint32(0, true);
        const frameCount = view.getUint32(4, true);
        const frameSize = view.getUint32(8, true);
        
        const keyframes = [];
        const headerSize = 12;
        
        for (let i = 0; i < frameCount; i++) {
            const offset = headerSize + i * frameSize;
            keyframes.push({
                zoom: view.getFloat64(offset, true),
                panX: view.getFloat64(offset + 8, true),
                panY: view.getFloat64(offset + 16, true),
                juliaCx: view.getFloat64(offset + 24, true),
                juliaCy: view.getFloat64(offset + 32, true),
                duration: view.getFloat64(offset + 40, true),
                easing: view.getFloat64(offset + 48, true),
                iterations: view.getUint32(offset + 56, true)
            });
        }
        
        return keyframes;
    }
    
    createDeltaCompression(snapshots) {
        if (snapshots.length === 0) return null;
        
        const base = snapshots[0];
        const deltas = [base];
        
        for (let i = 1; i < snapshots.length; i++) {
            const current = snapshots[i];
            const delta = {
                t: i,
                dz: current.zoom - base.zoom,
                dpx: current.panX - base.panX,
                dpy: current.panY - base.panY
            };
            
            if (current.juliaCx !== undefined) {
                delta.djx = current.juliaCx - base.juliaCx;
                delta.djy = current.juliaCy - base.juliaCy;
            }
            
            deltas.push(delta);
        }
        
        return deltas;
    }
    
    applyDeltaCompression(deltas) {
        if (deltas.length === 0) return [];
        
        const base = deltas[0];
        const snapshots = [{ ...base }];
        
        for (let i = 1; i < deltas.length; i++) {
            const delta = deltas[i];
            snapshots.push({
                zoom: base.zoom + delta.dz,
                panX: base.panX + delta.dpx,
                panY: base.panY + delta.dpy,
                juliaCx: delta.djx !== undefined ? base.juliaCx + delta.djx : undefined,
                juliaCy: delta.djy !== undefined ? base.juliaCy + delta.djy : undefined
            });
        }
        
        return snapshots;
    }
}

class ChunkedFileWriter {
    constructor(chunkSize = 1024 * 1024) {
        this.chunkSize = chunkSize;
        this.chunks = [];
        this.currentChunk = null;
        this.position = 0;
    }
    
    write(buffer) {
        let remaining = buffer.byteLength;
        let srcOffset = 0;
        
        while (remaining > 0) {
            if (!this.currentChunk) {
                this.currentChunk = {
                    buffer: new ArrayBuffer(this.chunkSize),
                    used: 0
                };
                this.chunks.push(this.currentChunk);
            }
            
            const writeSize = Math.min(remaining, this.chunkSize - this.currentChunk.used);
            
            const srcView = new Uint8Array(buffer, srcOffset, writeSize);
            const dstView = new Uint8Array(this.currentChunk.buffer, this.currentChunk.used, writeSize);
            dstView.set(srcView);
            
            this.currentChunk.used += writeSize;
            srcOffset += writeSize;
            remaining -= writeSize;
            this.position += writeSize;
            
            if (this.currentChunk.used >= this.chunkSize) {
                this.currentChunk = null;
            }
        }
    }
    
    finish() {
        const totalSize = this.chunks.reduce((sum, c) => sum + c.used, 0);
        const result = new ArrayBuffer(totalSize);
        const resultView = new Uint8Array(result);
        
        let offset = 0;
        for (const chunk of this.chunks) {
            const chunkView = new Uint8Array(chunk.buffer, 0, chunk.used);
            resultView.set(chunkView, offset);
            offset += chunk.used;
        }
        
        return result;
    }
    
    writeString(str) {
        const encoder = new TextEncoder();
        const encoded = encoder.encode(str);
        this.writeUint32(encoded.length);
        this.write(encoded.buffer);
    }
    
    writeUint32(value) {
        const buffer = new ArrayBuffer(4);
        new DataView(buffer).setUint32(0, value, true);
        this.write(buffer);
    }
    
    writeFloat64(value) {
        const buffer = new ArrayBuffer(8);
        new DataView(buffer).setFloat64(0, value, true);
        this.write(buffer);
    }
}

class ChunkedFileReader {
    constructor(buffer) {
        this.view = new DataView(buffer);
        this.position = 0;
    }
    
    read(bytes) {
        const result = this.view.buffer.slice(this.position, this.position + bytes);
        this.position += bytes;
        return result;
    }
    
    readUint32() {
        const value = this.view.getUint32(this.position, true);
        this.position += 4;
        return value;
    }
    
    readFloat64() {
        const value = this.view.getFloat64(this.position, true);
        this.position += 8;
        return value;
    }
    
    readString() {
        const length = this.readUint32();
        const bytes = this.read(length);
        const decoder = new TextDecoder();
        return decoder.decode(bytes);
    }
    
    seek(position) {
        this.position = position;
    }
    
    skip(bytes) {
        this.position += bytes;
    }
    
    eof() {
        return this.position >= this.view.buffer.byteLength;
    }
}

class FractalVideoFormat {
    constructor() {
        this.magic = 0x46524143;
        this.version = 1;
    }
    
    createVideoFile(frames, metadata) {
        const writer = new ChunkedFileWriter();
        
        writer.writeUint32(this.magic);
        writer.writeUint32(this.version);
        writer.writeUint32(frames.length);
        writer.writeUint32(frames[0]?.width || 0);
        writer.writeUint32(frames[0]?.height || 0);
        writer.writeString(JSON.stringify(metadata));
        
        const headerSize = writer.position;
        
        for (let i = 0; i < frames.length; i++) {
            const frame = frames[i];
            writer.writeUint32(frame.width);
            writer.writeUint32(frame.height);
            writer.writeUint32(frame.data.byteLength);
            writer.write(frame.data);
        }
        
        return writer.finish();
    }
    
    readVideoFile(buffer) {
        const reader = new ChunkedFileReader(buffer);
        
        const magic = reader.readUint32();
        if (magic !== this.magic) {
            throw new Error('无效的分形视频文件');
        }
        
        const version = reader.readUint32();
        const frameCount = reader.readUint32();
        const width = reader.readUint32();
        const height = reader.readUint32();
        const metadata = JSON.parse(reader.readString());
        
        const frames = [];
        
        for (let i = 0; i < frameCount; i++) {
            const fWidth = reader.readUint32();
            const fHeight = reader.readUint32();
            const dataLength = reader.readUint32();
            const data = reader.read(dataLength);
            
            frames.push({
                width: fWidth,
                height: fHeight,
                data
            });
        }
        
        return {
            version,
            width,
            height,
            metadata,
            frames
        };
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        CoordinateStore,
        ChunkedFileWriter,
        ChunkedFileReader,
        FractalVideoFormat
    };
}
