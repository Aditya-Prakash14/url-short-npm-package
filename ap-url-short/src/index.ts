const { nanoid } = require('nanoid');
const { isURL } = require('validator');
const QRCode = require('qrcode');

/**
 * Configuration options for URL shortener
 */
export interface UrlShortenerConfig {
  /** Custom domain for short URLs */
  domain?: string;
  /** Default length of generated short codes */
  codeLength?: number;
  /** Custom alphabet for generating codes */
  alphabet?: string;
  /** Enable analytics tracking */
  analytics?: boolean;
  /** Default expiration time in milliseconds */
  defaultExpiration?: number;
  /** Storage adapter for persisting URLs */
  storage?: StorageAdapter;
}

/**
 * Storage adapter interface for persisting URL data
 */
export interface StorageAdapter {
  set(key: string, value: UrlData): Promise<void> | void;
  get(key: string): Promise<UrlData | null> | UrlData | null;
  delete(key: string): Promise<boolean> | boolean;
  exists(key: string): Promise<boolean> | boolean;
  list(): Promise<UrlData[]> | UrlData[];
  incrementClicks(key: string): Promise<void> | void;
}

/**
 * URL data structure
 */
export interface UrlData {
  id: string;
  originalUrl: string;
  shortCode: string;
  shortUrl: string;
  createdAt: Date;
  expiresAt?: Date;
  clicks: number;
  clickHistory: ClickData[];
  metadata?: Record<string, any>;
  isActive: boolean;
  tags?: string[];
  title?: string;
  description?: string;
}

/**
 * Click tracking data
 */
export interface ClickData {
  timestamp: Date;
  ip?: string;
  userAgent?: string;
  referer?: string;
  country?: string;
  city?: string;
}

/**
 * URL creation options
 */
export interface CreateUrlOptions {
  customCode?: string;
  expiresAt?: Date;
  metadata?: Record<string, any>;
  tags?: string[];
  title?: string;
  description?: string;
}

/**
 * URL statistics
 */
export interface UrlStats {
  totalClicks: number;
  uniqueClicks: number;
  clicksByDate: Record<string, number>;
  clicksByCountry: Record<string, number>;
  clicksByReferer: Record<string, number>;
  topBrowsers: Record<string, number>;
  topDevices: Record<string, number>;
}

/**
 * In-memory storage adapter (default)
 */
export class MemoryStorageAdapter implements StorageAdapter {
  private storage = new Map<string, UrlData>();

  async set(key: string, value: UrlData): Promise<void> {
    this.storage.set(key, { ...value });
  }

  async get(key: string): Promise<UrlData | null> {
    return this.storage.get(key) || null;
  }

  async delete(key: string): Promise<boolean> {
    return this.storage.delete(key);
  }

  async exists(key: string): Promise<boolean> {
    return this.storage.has(key);
  }

  async list(): Promise<UrlData[]> {
    return Array.from(this.storage.values());
  }

  async incrementClicks(key: string): Promise<void> {
    const data = this.storage.get(key);
    if (data) {
      data.clicks++;
      this.storage.set(key, data);
    }
  }
}

/**
 * Main URL Shortener class
 */
export class UrlShortener {
  private config: Required<UrlShortenerConfig>;
  private storage: StorageAdapter;

  constructor(config: UrlShortenerConfig = {}) {
    this.config = {
      domain: config.domain || 'short.ly',
      codeLength: config.codeLength || 7,
      alphabet: config.alphabet || 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789',
      analytics: config.analytics !== false,
      defaultExpiration: config.defaultExpiration || 0, // 0 means no expiration
      storage: config.storage || new MemoryStorageAdapter()
    };
    
    this.storage = this.config.storage;
  }

  /**
   * Create a short URL
   */
  async create(originalUrl: string, options: CreateUrlOptions = {}): Promise<UrlData> {
    // Validate URL
    if (!isURL(originalUrl)) {
      throw new Error('Invalid URL provided');
    }

    // Generate or use custom short code
    const shortCode = options.customCode || await this.generateUniqueCode();
    
    // Check if custom code already exists
    if (options.customCode && await this.storage.exists(shortCode)) {
      throw new Error('Custom code already exists');
    }

    // Create URL data
    const urlData: UrlData = {
      id: nanoid(),
      originalUrl,
      shortCode,
      shortUrl: `https://${this.config.domain}/${shortCode}`,
      createdAt: new Date(),
      expiresAt: options.expiresAt || (this.config.defaultExpiration > 0 
        ? new Date(Date.now() + this.config.defaultExpiration) 
        : undefined),
      clicks: 0,
      clickHistory: [],
      metadata: options.metadata || {},
      isActive: true,
      tags: options.tags || [],
      title: options.title,
      description: options.description
    };

    // Store the URL data
    await this.storage.set(shortCode, urlData);

    return urlData;
  }

  /**
   * Retrieve URL data by short code
   */
  async get(shortCode: string): Promise<UrlData | null> {
    const urlData = await this.storage.get(shortCode);
    
    if (!urlData) {
      return null;
    }

    // Check if URL has expired
    if (urlData.expiresAt && urlData.expiresAt < new Date()) {
      urlData.isActive = false;
    }

    return urlData;
  }

  /**
   * Redirect to original URL and track click
   */
  async redirect(shortCode: string, clickData?: Partial<ClickData>): Promise<string | null> {
    const urlData = await this.get(shortCode);
    
    if (!urlData || !urlData.isActive) {
      return null;
    }

    // Track click if analytics is enabled
    if (this.config.analytics) {
      await this.trackClick(shortCode, clickData);
    }

    return urlData.originalUrl;
  }

  /**
   * Track a click on a short URL
   */
  async trackClick(shortCode: string, clickData?: Partial<ClickData>): Promise<void> {
    const urlData = await this.storage.get(shortCode);
    
    if (!urlData) {
      return;
    }

    // Add click data
    const click: ClickData = {
      timestamp: new Date(),
      ip: clickData?.ip,
      userAgent: clickData?.userAgent,
      referer: clickData?.referer,
      country: clickData?.country,
      city: clickData?.city
    };

    urlData.clickHistory.push(click);
    await this.storage.incrementClicks(shortCode);
    await this.storage.set(shortCode, urlData);
  }

  /**
   * Get URL statistics
   */
  async getStats(shortCode: string): Promise<UrlStats | null> {
    const urlData = await this.storage.get(shortCode);
    
    if (!urlData) {
      return null;
    }

    const clicksByDate: Record<string, number> = {};
    const clicksByCountry: Record<string, number> = {};
    const clicksByReferer: Record<string, number> = {};
    const topBrowsers: Record<string, number> = {};
    const topDevices: Record<string, number> = {};
    const uniqueIps = new Set<string>();

    urlData.clickHistory.forEach(click => {
      // Group by date
      const date = click.timestamp.toISOString().split('T')[0];
      clicksByDate[date] = (clicksByDate[date] || 0) + 1;

      // Group by country
      if (click.country) {
        clicksByCountry[click.country] = (clicksByCountry[click.country] || 0) + 1;
      }

      // Group by referer
      if (click.referer) {
        const domain = this.extractDomain(click.referer);
        clicksByReferer[domain] = (clicksByReferer[domain] || 0) + 1;
      }

      // Extract browser from user agent
      if (click.userAgent) {
        const browser = this.extractBrowser(click.userAgent);
        topBrowsers[browser] = (topBrowsers[browser] || 0) + 1;

        const device = this.extractDevice(click.userAgent);
        topDevices[device] = (topDevices[device] || 0) + 1;
      }

      // Track unique IPs
      if (click.ip) {
        uniqueIps.add(click.ip);
      }
    });

    return {
      totalClicks: urlData.clicks,
      uniqueClicks: uniqueIps.size,
      clicksByDate,
      clicksByCountry,
      clicksByReferer,
      topBrowsers,
      topDevices
    };
  }

  /**
   * List all URLs
   */
  async list(): Promise<UrlData[]> {
    return await this.storage.list();
  }

  /**
   * Delete a short URL
   */
  async delete(shortCode: string): Promise<boolean> {
    return await this.storage.delete(shortCode);
  }

  /**
   * Update URL data
   */
  async update(shortCode: string, updates: Partial<UrlData>): Promise<UrlData | null> {
    const urlData = await this.storage.get(shortCode);
    
    if (!urlData) {
      return null;
    }

    const updatedData = { ...urlData, ...updates };
    await this.storage.set(shortCode, updatedData);
    return updatedData;
  }

  /**
   * Generate QR code for short URL
   */
  async generateQR(shortCode: string, options?: any): Promise<string> {
    const urlData = await this.storage.get(shortCode);
    
    if (!urlData) {
      throw new Error('Short URL not found');
    }

    return await QRCode.toDataURL(urlData.shortUrl, options);
  }

  /**
   * Validate if URL is still active
   */
  async isActive(shortCode: string): Promise<boolean> {
    const urlData = await this.get(shortCode);
    return urlData?.isActive || false;
  }

  /**
   * Get URLs by tag
   */
  async getByTag(tag: string): Promise<UrlData[]> {
    const allUrls = await this.storage.list();
    return allUrls.filter(url => url.tags?.includes(tag));
  }

  /**
   * Search URLs by title or description
   */
  async search(query: string): Promise<UrlData[]> {
    const allUrls = await this.storage.list();
    const lowerQuery = query.toLowerCase();
    
    return allUrls.filter(url => 
      url.title?.toLowerCase().includes(lowerQuery) ||
      url.description?.toLowerCase().includes(lowerQuery) ||
      url.originalUrl.toLowerCase().includes(lowerQuery)
    );
  }

  /**
   * Generate a unique short code
   */
  private async generateUniqueCode(): Promise<string> {
    let attempts = 0;
    const maxAttempts = 10;

    while (attempts < maxAttempts) {
      const code = nanoid(this.config.codeLength);
      
      if (!(await this.storage.exists(code))) {
        return code;
      }
      
      attempts++;
    }

    throw new Error('Unable to generate unique short code');
  }

  /**
   * Extract domain from URL
   */
  private extractDomain(url: string): string {
    try {
      const urlObj = new (global as any).URL(url);
      return urlObj.hostname;
    } catch {
      return 'unknown';
    }
  }

  /**
   * Extract browser from user agent
   */
  private extractBrowser(userAgent: string): string {
    if (userAgent.includes('Chrome')) return 'Chrome';
    if (userAgent.includes('Firefox')) return 'Firefox';
    if (userAgent.includes('Safari')) return 'Safari';
    if (userAgent.includes('Edge')) return 'Edge';
    if (userAgent.includes('Opera')) return 'Opera';
    return 'Other';
  }

  /**
   * Extract device type from user agent
   */
  private extractDevice(userAgent: string): string {
    if (/Mobile|Android|iPhone|iPad/.test(userAgent)) return 'Mobile';
    if (/Tablet|iPad/.test(userAgent)) return 'Tablet';
    return 'Desktop';
  }
}

// Export default instance
export default UrlShortener;