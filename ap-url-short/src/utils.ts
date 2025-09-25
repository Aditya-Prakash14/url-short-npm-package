import { UrlData } from './index';

/**
 * Utility functions for URL shortener
 */

/**
 * Validate URL format
 */
export function isValidUrl(url: string): boolean {
  try {
    const urlObj = new (global as any).URL(url);
    return urlObj.protocol === 'http:' || urlObj.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * Extract domain from URL
 */
export function extractDomain(url: string): string {
  try {
    return new (global as any).URL(url).hostname;
  } catch {
    return 'unknown';
  }
}

/**
 * Generate custom alphabet for short codes
 */
export function generateAlphabet(options: {
  includeNumbers?: boolean;
  includeLowercase?: boolean;
  includeUppercase?: boolean;
  includeSymbols?: boolean;
  customChars?: string;
}): string {
  let alphabet = '';
  
  if (options.includeNumbers !== false) {
    alphabet += '0123456789';
  }
  
  if (options.includeLowercase !== false) {
    alphabet += 'abcdefghijklmnopqrstuvwxyz';
  }
  
  if (options.includeUppercase !== false) {
    alphabet += 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
  }
  
  if (options.includeSymbols) {
    alphabet += '-_';
  }
  
  if (options.customChars) {
    alphabet += options.customChars;
  }
  
  return alphabet;
}

/**
 * Parse user agent string
 */
export function parseUserAgent(userAgent: string): {
  browser: string;
  device: string;
  os: string;
} {
  const browser = extractBrowser(userAgent);
  const device = extractDevice(userAgent);
  const os = extractOS(userAgent);
  
  return { browser, device, os };
}

/**
 * Extract browser from user agent
 */
export function extractBrowser(userAgent: string): string {
  if (userAgent.includes('Edg/')) return 'Microsoft Edge';
  if (userAgent.includes('Chrome/')) return 'Google Chrome';
  if (userAgent.includes('Firefox/')) return 'Mozilla Firefox';
  if (userAgent.includes('Safari/') && !userAgent.includes('Chrome/')) return 'Safari';
  if (userAgent.includes('Opera/') || userAgent.includes('OPR/')) return 'Opera';
  return 'Unknown Browser';
}

/**
 * Extract device type from user agent
 */
export function extractDevice(userAgent: string): string {
  if (/Mobile|Android|iPhone/.test(userAgent)) return 'Mobile';
  if (/iPad|Tablet/.test(userAgent)) return 'Tablet';
  return 'Desktop';
}

/**
 * Extract OS from user agent
 */
export function extractOS(userAgent: string): string {
  if (userAgent.includes('Windows NT')) return 'Windows';
  if (userAgent.includes('Mac OS X')) return 'macOS';
  if (userAgent.includes('Linux')) return 'Linux';
  if (userAgent.includes('Android')) return 'Android';
  if (userAgent.includes('iPhone OS') || userAgent.includes('iOS')) return 'iOS';
  return 'Unknown OS';
}

/**
 * Format click statistics for display
 */
export function formatStats(stats: {
  totalClicks: number;
  uniqueClicks: number;
  clicksByDate: Record<string, number>;
  clicksByCountry: Record<string, number>;
  clicksByReferer: Record<string, number>;
  topBrowsers: Record<string, number>;
  topDevices: Record<string, number>;
}) {
  return {
    summary: {
      totalClicks: stats.totalClicks,
      uniqueClicks: stats.uniqueClicks,
      clickThroughRate: stats.uniqueClicks > 0 ? (stats.totalClicks / stats.uniqueClicks).toFixed(2) : '0.00'
    },
    topCountries: Object.entries(stats.clicksByCountry)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10),
    topReferers: Object.entries(stats.clicksByReferer)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 10),
    topBrowsers: Object.entries(stats.topBrowsers)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5),
    topDevices: Object.entries(stats.topDevices)
      .sort(([, a], [, b]) => b - a)
      .slice(0, 5),
    dailyClicks: Object.entries(stats.clicksByDate)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-30) // Last 30 days
  };
}

/**
 * Generate slug from title
 */
export function generateSlug(title: string): string {
  return title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .substring(0, 50);
}

/**
 * Check if URL has expired
 */
export function isExpired(urlData: UrlData): boolean {
  return urlData.expiresAt ? urlData.expiresAt < new Date() : false;
}

/**
 * Get time until expiration
 */
export function getTimeUntilExpiration(urlData: UrlData): number | null {
  if (!urlData.expiresAt) return null;
  
  const now = new Date().getTime();
  const expiration = urlData.expiresAt.getTime();
  
  return Math.max(0, expiration - now);
}

/**
 * Format expiration time for display
 */
export function formatExpiration(urlData: UrlData): string {
  const timeLeft = getTimeUntilExpiration(urlData);
  
  if (timeLeft === null) {
    return 'Never expires';
  }
  
  if (timeLeft === 0) {
    return 'Expired';
  }
  
  const days = Math.floor(timeLeft / (1000 * 60 * 60 * 24));
  const hours = Math.floor((timeLeft % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
  const minutes = Math.floor((timeLeft % (1000 * 60 * 60)) / (1000 * 60));
  
  if (days > 0) {
    return `${days} day${days > 1 ? 's' : ''} left`;
  } else if (hours > 0) {
    return `${hours} hour${hours > 1 ? 's' : ''} left`;
  } else {
    return `${minutes} minute${minutes > 1 ? 's' : ''} left`;
  }
}

/**
 * Batch operations utility
 */
export class BatchProcessor {
  private batchSize: number;
  
  constructor(batchSize: number = 100) {
    this.batchSize = batchSize;
  }
  
  async processBatch<T, R>(
    items: T[],
    processor: (batch: T[]) => Promise<R[]>
  ): Promise<R[]> {
    const results: R[] = [];
    
    for (let i = 0; i < items.length; i += this.batchSize) {
      const batch = items.slice(i, i + this.batchSize);
      const batchResults = await processor(batch);
      results.push(...batchResults);
    }
    
    return results;
  }
}

/**
 * Rate limiting utility
 */
export class RateLimiter {
  private requests = new Map<string, number[]>();
  private maxRequests: number;
  private windowMs: number;
  
  constructor(maxRequests: number = 100, windowMs: number = 60000) {
    this.maxRequests = maxRequests;
    this.windowMs = windowMs;
  }
  
  isAllowed(identifier: string): boolean {
    const now = Date.now();
    const requests = this.requests.get(identifier) || [];
    
    // Remove old requests outside the window
    const validRequests = requests.filter(time => now - time < this.windowMs);
    
    if (validRequests.length >= this.maxRequests) {
      return false;
    }
    
    validRequests.push(now);
    this.requests.set(identifier, validRequests);
    
    return true;
  }
  
  getRemainingRequests(identifier: string): number {
    const now = Date.now();
    const requests = this.requests.get(identifier) || [];
    const validRequests = requests.filter(time => now - time < this.windowMs);
    
    return Math.max(0, this.maxRequests - validRequests.length);
  }
  
  getResetTime(identifier: string): number {
    const requests = this.requests.get(identifier) || [];
    if (requests.length === 0) return 0;
    
    const oldestRequest = Math.min(...requests);
    return oldestRequest + this.windowMs;
  }
}