import { StorageAdapter, UrlData } from './index';
const fs = require('fs/promises');
const path = require('path');

/**
 * File system storage adapter
 */
export class FileStorageAdapter implements StorageAdapter {
  private filePath: string;
  private cache = new Map<string, UrlData>();
  private loaded = false;

  constructor(filePath: string = 'urls.json') {
    this.filePath = path.resolve(filePath);
  }

  private async ensureLoaded(): Promise<void> {
    if (this.loaded) return;

    try {
      const data = await fs.readFile(this.filePath, 'utf-8');
      const urls = JSON.parse(data);
      
      for (const [key, value] of Object.entries(urls)) {
        this.cache.set(key, {
          ...value as any,
          createdAt: new Date((value as any).createdAt),
          expiresAt: (value as any).expiresAt ? new Date((value as any).expiresAt) : undefined,
          clickHistory: ((value as any).clickHistory || []).map((click: any) => ({
            ...click,
            timestamp: new Date(click.timestamp)
          }))
        });
      }
    } catch (error) {
      // File doesn't exist yet, that's ok
    }

    this.loaded = true;
  }

  private async save(): Promise<void> {
    const data: Record<string, any> = {};
    
    for (const [key, value] of this.cache) {
      data[key] = {
        ...value,
        createdAt: value.createdAt.toISOString(),
        expiresAt: value.expiresAt?.toISOString(),
        clickHistory: value.clickHistory.map(click => ({
          ...click,
          timestamp: click.timestamp.toISOString()
        }))
      };
    }

    await fs.writeFile(this.filePath, JSON.stringify(data, null, 2));
  }

  async set(key: string, value: UrlData): Promise<void> {
    await this.ensureLoaded();
    this.cache.set(key, { ...value });
    await this.save();
  }

  async get(key: string): Promise<UrlData | null> {
    await this.ensureLoaded();
    return this.cache.get(key) || null;
  }

  async delete(key: string): Promise<boolean> {
    await this.ensureLoaded();
    const deleted = this.cache.delete(key);
    if (deleted) {
      await this.save();
    }
    return deleted;
  }

  async exists(key: string): Promise<boolean> {
    await this.ensureLoaded();
    return this.cache.has(key);
  }

  async list(): Promise<UrlData[]> {
    await this.ensureLoaded();
    return Array.from(this.cache.values());
  }

  async incrementClicks(key: string): Promise<void> {
    await this.ensureLoaded();
    const data = this.cache.get(key);
    if (data) {
      data.clicks++;
      this.cache.set(key, data);
      await this.save();
    }
  }
}

/**
 * Redis-compatible storage adapter (requires redis client)
 */
export class RedisStorageAdapter implements StorageAdapter {
  private client: any;
  private keyPrefix: string;

  constructor(redisClient: any, keyPrefix: string = 'url:') {
    this.client = redisClient;
    this.keyPrefix = keyPrefix;
  }

  async set(key: string, value: UrlData): Promise<void> {
    const data = {
      ...value,
      createdAt: value.createdAt.toISOString(),
      expiresAt: value.expiresAt?.toISOString(),
      clickHistory: value.clickHistory.map(click => ({
        ...click,
        timestamp: click.timestamp.toISOString()
      }))
    };

    await this.client.set(`${this.keyPrefix}${key}`, JSON.stringify(data));
    
    // Set expiration if specified
    if (value.expiresAt) {
      const ttl = Math.floor((value.expiresAt.getTime() - Date.now()) / 1000);
      if (ttl > 0) {
        await this.client.expire(`${this.keyPrefix}${key}`, ttl);
      }
    }
  }

  async get(key: string): Promise<UrlData | null> {
    const data = await this.client.get(`${this.keyPrefix}${key}`);
    
    if (!data) {
      return null;
    }

    const parsed = JSON.parse(data);
    return {
      ...parsed,
      createdAt: new Date(parsed.createdAt),
      expiresAt: parsed.expiresAt ? new Date(parsed.expiresAt) : undefined,
      clickHistory: (parsed.clickHistory || []).map((click: any) => ({
        ...click,
        timestamp: new Date(click.timestamp)
      }))
    };
  }

  async delete(key: string): Promise<boolean> {
    const result = await this.client.del(`${this.keyPrefix}${key}`);
    return result > 0;
  }

  async exists(key: string): Promise<boolean> {
    const result = await this.client.exists(`${this.keyPrefix}${key}`);
    return result > 0;
  }

  async list(): Promise<UrlData[]> {
    const keys = await this.client.keys(`${this.keyPrefix}*`);
    const urls: UrlData[] = [];

    for (const key of keys) {
      const data = await this.get(key.replace(this.keyPrefix, ''));
      if (data) {
        urls.push(data);
      }
    }

    return urls;
  }

  async incrementClicks(key: string): Promise<void> {
    await this.client.hincrby(`${this.keyPrefix}${key}:stats`, 'clicks', 1);
    
    // Also update the main record
    const data = await this.get(key);
    if (data) {
      data.clicks++;
      await this.set(key, data);
    }
  }
}

/**
 * MongoDB-compatible storage adapter
 */
export class MongoStorageAdapter implements StorageAdapter {
  private collection: any;

  constructor(mongoCollection: any) {
    this.collection = mongoCollection;
  }

  async set(key: string, value: UrlData): Promise<void> {
    await this.collection.replaceOne(
      { shortCode: key },
      { ...value, shortCode: key },
      { upsert: true }
    );
  }

  async get(key: string): Promise<UrlData | null> {
    const doc = await this.collection.findOne({ shortCode: key });
    return doc || null;
  }

  async delete(key: string): Promise<boolean> {
    const result = await this.collection.deleteOne({ shortCode: key });
    return result.deletedCount > 0;
  }

  async exists(key: string): Promise<boolean> {
    const count = await this.collection.countDocuments({ shortCode: key });
    return count > 0;
  }

  async list(): Promise<UrlData[]> {
    return await this.collection.find({}).toArray();
  }

  async incrementClicks(key: string): Promise<void> {
    await this.collection.updateOne(
      { shortCode: key },
      { $inc: { clicks: 1 } }
    );
  }
}