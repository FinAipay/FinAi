import { EventEmitter } from 'events';
export class OptimizedCache extends EventEmitter {
    entries = new Map();
    accessOrder = new Set();
    cleanupInterval;
    stats;
    config;
    constructor(config = {}) {
        super();
        this.config = {
            maxSize: 1000,
            defaultTTL: 300,
            enableCompression: true,
            compressionThreshold: 1024,
            enableStats: true,
            ...config,
        };
        this.stats = {
            hits: 0,
            misses: 0,
            hitRate: 0,
            size: 0,
            maxSize: this.config.maxSize,
            memoryUsage: 0,
            averageEntrySize: 0,
            evictions: 0,
            sets: 0,
            deletes: 0,
        };
        this.startCleanup();
        if (this.config.warmer) {
            this.warmCache();
        }
    }
    async get(key) {
        const entry = this.entries.get(key);
        if (!entry) {
            this.recordMiss();
            return undefined;
        }
        if (Date.now() > entry.expiresAt) {
            await this.delete(key);
            this.recordMiss();
            return undefined;
        }
        entry.lastAccessedAt = Date.now();
        entry.accessCount++;
        this.accessOrder.delete(key);
        this.accessOrder.add(key);
        this.recordHit();
        this.emit('hit', { key, entry });
        return await this.decompress(entry.value);
    }
    async set(key, value, ttl) {
        const now = Date.now();
        const expiresAt = now + (ttl || this.config.defaultTTL) * 1000;
        const size = this.calculateSize(value);
        if (!this.entries.has(key)) {
            await this.evictIfNeeded(size);
        }
        let finalValue = value;
        let finalSize = size;
        if (this.config.enableCompression && size > this.config.compressionThreshold) {
            const compressed = await this.compress(value);
            if (compressed) {
                finalValue = compressed;
                finalSize = this.calculateSize(finalValue);
            }
        }
        const entry = {
            key,
            value: finalValue,
            expiresAt,
            createdAt: now,
            lastAccessedAt: now,
            accessCount: 0,
            size: finalSize,
        };
        const existingEntry = this.entries.get(key);
        if (existingEntry) {
            this.stats.memoryUsage -= existingEntry.size;
            this.accessOrder.delete(key);
        }
        this.entries.set(key, entry);
        this.accessOrder.add(key);
        this.stats.memoryUsage += finalSize;
        this.stats.sets++;
        this.stats.size = this.entries.size;
        this.updateAverageEntrySize();
        this.emit('set', { key, entry });
    }
    async delete(key) {
        const entry = this.entries.get(key);
        if (!entry) {
            return false;
        }
        this.entries.delete(key);
        this.accessOrder.delete(key);
        this.stats.memoryUsage -= entry.size;
        this.stats.size = this.entries.size;
        this.stats.deletes++;
        this.updateAverageEntrySize();
        this.emit('delete', { key, entry });
        return true;
    }
    async clear() {
        const entries = Array.from(this.entries.values());
        this.entries.clear();
        this.accessOrder.clear();
        this.stats.memoryUsage = 0;
        this.stats.size = 0;
        this.stats.evictions = 0;
        this.stats.sets = 0;
        this.stats.deletes = 0;
        this.stats.hits = 0;
        this.stats.misses = 0;
        this.stats.hitRate = 0;
        this.emit('clear', { entries });
    }
    async has(key) {
        const entry = this.entries.get(key);
        return entry ? Date.now() <= entry.expiresAt : false;
    }
    getStats() {
        return { ...this.stats };
    }
    getEntries() {
        return Array.from(this.entries.values());
    }
    getEntryMetadata(key) {
        const entry = this.entries.get(key);
        if (!entry)
            return undefined;
        const { value, ...metadata } = entry;
        return metadata;
    }
    async warmCache() {
        try {
            if (!this.config.warmer)
                return;
            const data = await this.config.warmer();
            for (const item of data) {
                await this.set(item.key, item.value, item.ttl);
            }
            this.emit('warmed', { entriesCount: data.length });
        }
        catch (error) {
            console.warn('Cache warming failed:', error);
            this.emit('warmError', { error });
        }
    }
    async evictIfNeeded(newEntrySize) {
        while (this.entries.size >= this.config.maxSize ||
            (this.stats.memoryUsage + newEntrySize) > this.config.maxSize * 1024 * 1024) {
            const lruKey = this.accessOrder.values().next().value;
            if (!lruKey)
                break;
            const entry = this.entries.get(lruKey);
            if (entry) {
                await this.delete(lruKey);
                this.stats.evictions++;
                this.emit('evict', { key: lruKey, entry });
            }
        }
    }
    startCleanup() {
        this.cleanupInterval = setInterval(async () => {
            const now = Date.now();
            const expiredKeys = [];
            for (const [key, entry] of this.entries) {
                if (now > entry.expiresAt) {
                    expiredKeys.push(key);
                }
            }
            for (const key of expiredKeys) {
                await this.delete(key);
            }
            if (expiredKeys.length > 0) {
                this.emit('cleanup', { expiredKeys: expiredKeys.length });
            }
        }, 60000);
    }
    calculateSize(value) {
        try {
            const str = JSON.stringify(value);
            return str.length * 2;
        }
        catch {
            return 1000;
        }
    }
    async compress(value) {
        try {
            const zlib = await import('zlib');
            const jsonString = JSON.stringify(value);
            const compressed = zlib.gzipSync(jsonString);
            return {
                _compressed: true,
                _originalType: typeof value,
                data: compressed.toString('base64'),
            };
        }
        catch (error) {
            console.warn('Cache compression failed:', error);
            return null;
        }
    }
    async decompress(value) {
        try {
            if (typeof value === 'object' && value !== null && value._compressed) {
                const compressedObj = value;
                const zlib = await import('zlib');
                const compressedBuffer = Buffer.from(compressedObj.data, 'base64');
                const decompressed = zlib.gunzipSync(compressedBuffer);
                const jsonString = decompressed.toString();
                return JSON.parse(jsonString);
            }
            return value;
        }
        catch (error) {
            console.warn('Cache decompression failed:', error);
            return value;
        }
    }
    recordHit() {
        if (!this.config.enableStats)
            return;
        this.stats.hits++;
        this.updateHitRate();
    }
    recordMiss() {
        if (!this.config.enableStats)
            return;
        this.stats.misses++;
        this.updateHitRate();
    }
    updateHitRate() {
        const total = this.stats.hits + this.stats.misses;
        this.stats.hitRate = total > 0 ? (this.stats.hits / total) * 100 : 0;
    }
    updateAverageEntrySize() {
        this.stats.averageEntrySize = this.stats.size > 0
            ? this.stats.memoryUsage / this.stats.size
            : 0;
    }
    async close() {
        if (this.cleanupInterval) {
            clearInterval(this.cleanupInterval);
        }
        await this.clear();
        this.emit('close');
    }
}
export class DistributedCache extends OptimizedCache {
    constructor(config = {}) {
        super(config);
        console.warn('Distributed cache not yet implemented, using in-memory cache');
    }
}
export class PaymentCache extends OptimizedCache {
    constructor(config = {}) {
        super({
            maxSize: 5000,
            defaultTTL: 600,
            enableCompression: true,
            enableStats: true,
            ...config,
        });
    }
    static createPaymentKey(payload, requirements) {
        const data = JSON.stringify({
            x402Version: payload.x402Version,
            scheme: payload.scheme,
            network: payload.network,
            amount: requirements.maxAmountRequired,
            asset: requirements.asset,
            payTo: requirements.payTo,
            timestamp: Math.floor(Date.now() / (5 * 60 * 1000)),
        });
        let hash = 0;
        for (let i = 0; i < data.length; i++) {
            const char = data.charCodeAt(i);
            hash = ((hash << 5) - hash) + char;
            hash = hash & hash;
        }
        return `payment:${Math.abs(hash)}`;
    }
    async cachePaymentResult(payload, requirements, result, isSuccessful) {
        const key = PaymentCache.createPaymentKey(payload, requirements);
        const ttl = isSuccessful ? 600 : 60;
        await this.set(key, result, ttl);
    }
    async getPaymentResult(payload, requirements) {
        const key = PaymentCache.createPaymentKey(payload, requirements);
        return this.get(key);
    }
}
//# sourceMappingURL=cache.js.map