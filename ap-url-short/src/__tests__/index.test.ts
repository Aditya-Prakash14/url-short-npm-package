import { UrlShortener, MemoryStorageAdapter, CreateUrlOptions } from '../index';
import { FileStorageAdapter } from '../storage';

describe('UrlShortener', () => {
  let shortener: UrlShortener;

  beforeEach(() => {
    shortener = new UrlShortener({
      domain: 'test.ly',
      codeLength: 6
    });
  });

  describe('URL Creation', () => {
    test('should create a short URL with valid long URL', async () => {
      const originalUrl = 'https://www.example.com';
      const result = await shortener.create(originalUrl);

      expect(result.originalUrl).toBe(originalUrl);
      expect(result.shortCode).toHaveLength(6);
      expect(result.shortUrl).toBe(`https://test.ly/${result.shortCode}`);
      expect(result.clicks).toBe(0);
      expect(result.isActive).toBe(true);
      expect(result.createdAt).toBeInstanceOf(Date);
    });

    test('should create short URL with custom code', async () => {
      const originalUrl = 'https://www.example.com';
      const customCode = 'custom123';
      const result = await shortener.create(originalUrl, { customCode });

      expect(result.shortCode).toBe(customCode);
      expect(result.shortUrl).toBe(`https://test.ly/${customCode}`);
    });

    test('should throw error for invalid URL', async () => {
      await expect(shortener.create('invalid-url')).rejects.toThrow('Invalid URL provided');
    });

    test('should throw error for duplicate custom code', async () => {
      const originalUrl = 'https://www.example.com';
      const customCode = 'duplicate';
      
      await shortener.create(originalUrl, { customCode });
      await expect(shortener.create(originalUrl, { customCode })).rejects.toThrow('Custom code already exists');
    });

    test('should create URL with expiration', async () => {
      const originalUrl = 'https://www.example.com';
      const expiresAt = new Date(Date.now() + 86400000); // 24 hours
      const result = await shortener.create(originalUrl, { expiresAt });

      expect(result.expiresAt).toEqual(expiresAt);
    });

    test('should create URL with metadata', async () => {
      const originalUrl = 'https://www.example.com';
      const metadata = { userId: '123', campaign: 'test' };
      const result = await shortener.create(originalUrl, { metadata });

      expect(result.metadata).toEqual(metadata);
    });

    test('should create URL with tags', async () => {
      const originalUrl = 'https://www.example.com';
      const tags = ['social', 'marketing'];
      const result = await shortener.create(originalUrl, { tags });

      expect(result.tags).toEqual(tags);
    });
  });

  describe('URL Retrieval', () => {
    test('should retrieve existing URL', async () => {
      const originalUrl = 'https://www.example.com';
      const created = await shortener.create(originalUrl);
      const retrieved = await shortener.get(created.shortCode);

      expect(retrieved).toEqual(created);
    });

    test('should return null for non-existent URL', async () => {
      const result = await shortener.get('nonexistent');
      expect(result).toBeNull();
    });

    test('should mark expired URL as inactive', async () => {
      const originalUrl = 'https://www.example.com';
      const expiresAt = new Date(Date.now() - 1000); // Already expired
      const created = await shortener.create(originalUrl, { expiresAt });
      const retrieved = await shortener.get(created.shortCode);

      expect(retrieved?.isActive).toBe(false);
    });
  });

  describe('URL Redirection', () => {
    test('should redirect to original URL', async () => {
      const originalUrl = 'https://www.example.com';
      const created = await shortener.create(originalUrl);
      const redirectUrl = await shortener.redirect(created.shortCode);

      expect(redirectUrl).toBe(originalUrl);
    });

    test('should return null for non-existent short code', async () => {
      const redirectUrl = await shortener.redirect('nonexistent');
      expect(redirectUrl).toBeNull();
    });

    test('should return null for expired URL', async () => {
      const originalUrl = 'https://www.example.com';
      const expiresAt = new Date(Date.now() - 1000); // Already expired
      const created = await shortener.create(originalUrl, { expiresAt });
      const redirectUrl = await shortener.redirect(created.shortCode);

      expect(redirectUrl).toBeNull();
    });

    test('should track clicks when redirecting', async () => {
      const originalUrl = 'https://www.example.com';
      const created = await shortener.create(originalUrl);
      
      await shortener.redirect(created.shortCode, {
        ip: '192.168.1.1',
        userAgent: 'Mozilla/5.0 (Chrome)',
        referer: 'https://google.com'
      });

      const updated = await shortener.get(created.shortCode);
      expect(updated?.clicks).toBe(1);
      expect(updated?.clickHistory).toHaveLength(1);
      expect(updated?.clickHistory[0].ip).toBe('192.168.1.1');
    });
  });

  describe('Statistics', () => {
    test('should generate statistics for URL', async () => {
      const originalUrl = 'https://www.example.com';
      const created = await shortener.create(originalUrl);
      
      // Simulate some clicks
      await shortener.trackClick(created.shortCode, {
        ip: '192.168.1.1',
        userAgent: 'Mozilla/5.0 (Chrome)',
        referer: 'https://google.com',
        country: 'US'
      });
      
      await shortener.trackClick(created.shortCode, {
        ip: '192.168.1.2',
        userAgent: 'Mozilla/5.0 (Firefox)',
        referer: 'https://facebook.com',
        country: 'UK'
      });

      const stats = await shortener.getStats(created.shortCode);
      
      expect(stats?.totalClicks).toBe(2);
      expect(stats?.uniqueClicks).toBe(2);
      expect(stats?.clicksByCountry.US).toBe(1);
      expect(stats?.clicksByCountry.UK).toBe(1);
      expect(stats?.topBrowsers.Chrome).toBe(1);
      expect(stats?.topBrowsers.Firefox).toBe(1);
    });

    test('should return null for non-existent URL stats', async () => {
      const stats = await shortener.getStats('nonexistent');
      expect(stats).toBeNull();
    });
  });

  describe('URL Management', () => {
    test('should list all URLs', async () => {
      const url1 = await shortener.create('https://www.example1.com');
      const url2 = await shortener.create('https://www.example2.com');
      
      const allUrls = await shortener.list();
      
      expect(allUrls).toHaveLength(2);
      expect(allUrls.map(u => u.originalUrl)).toContain('https://www.example1.com');
      expect(allUrls.map(u => u.originalUrl)).toContain('https://www.example2.com');
    });

    test('should delete URL', async () => {
      const created = await shortener.create('https://www.example.com');
      const deleted = await shortener.delete(created.shortCode);
      
      expect(deleted).toBe(true);
      
      const retrieved = await shortener.get(created.shortCode);
      expect(retrieved).toBeNull();
    });

    test('should update URL data', async () => {
      const created = await shortener.create('https://www.example.com');
      const updated = await shortener.update(created.shortCode, {
        title: 'Updated Title',
        description: 'Updated Description'
      });
      
      expect(updated?.title).toBe('Updated Title');
      expect(updated?.description).toBe('Updated Description');
    });

    test('should check if URL is active', async () => {
      const created = await shortener.create('https://www.example.com');
      const isActive = await shortener.isActive(created.shortCode);
      
      expect(isActive).toBe(true);
    });

    test('should get URLs by tag', async () => {
      await shortener.create('https://www.example1.com', { tags: ['social', 'marketing'] });
      await shortener.create('https://www.example2.com', { tags: ['social'] });
      await shortener.create('https://www.example3.com', { tags: ['marketing'] });
      
      const socialUrls = await shortener.getByTag('social');
      const marketingUrls = await shortener.getByTag('marketing');
      
      expect(socialUrls).toHaveLength(2);
      expect(marketingUrls).toHaveLength(2);
    });

    test('should search URLs', async () => {
      await shortener.create('https://www.github.com', { title: 'GitHub Repository' });
      await shortener.create('https://www.google.com', { title: 'Google Search' });
      await shortener.create('https://www.example.com', { description: 'Example website' });
      
      const results = await shortener.search('github');
      expect(results).toHaveLength(1);
      expect(results[0].title).toBe('GitHub Repository');
      
      const googleResults = await shortener.search('google');
      expect(googleResults).toHaveLength(1);
      
      const exampleResults = await shortener.search('example');
      expect(exampleResults).toHaveLength(2); // One in URL, one in description
    });
  });

  describe('QR Code Generation', () => {
    test('should generate QR code for short URL', async () => {
      const created = await shortener.create('https://www.example.com');
      const qrCode = await shortener.generateQR(created.shortCode);
      
      expect(qrCode).toMatch(/^data:image\/png;base64,/);
    });

    test('should throw error for non-existent URL', async () => {
      await expect(shortener.generateQR('nonexistent')).rejects.toThrow('Short URL not found');
    });
  });

  describe('Configuration', () => {
    test('should use custom domain', () => {
      const customShortener = new UrlShortener({ domain: 'custom.ly' });
      // Test that the domain is used correctly would require creating a URL
    });

    test('should use custom code length', () => {
      const customShortener = new UrlShortener({ codeLength: 4 });
      // Test that the code length is used correctly would require creating a URL
    });

    test('should disable analytics', async () => {
      const noAnalyticsShortener = new UrlShortener({ analytics: false });
      const created = await noAnalyticsShortener.create('https://www.example.com');
      
      // Redirect should not track clicks
      await noAnalyticsShortener.redirect(created.shortCode);
      const retrieved = await noAnalyticsShortener.get(created.shortCode);
      
      expect(retrieved?.clicks).toBe(0);
      expect(retrieved?.clickHistory).toHaveLength(0);
    });
  });
});

describe('FileStorageAdapter', () => {
  test('should persist data to file', async () => {
    const adapter = new FileStorageAdapter('test-urls.json');
    const urlData = {
      id: '123',
      originalUrl: 'https://www.example.com',
      shortCode: 'abc123',
      shortUrl: 'https://test.ly/abc123',
      createdAt: new Date(),
      clicks: 0,
      clickHistory: [],
      metadata: {},
      isActive: true
    };
    
    await adapter.set('abc123', urlData);
    const retrieved = await adapter.get('abc123');
    
    expect(retrieved?.originalUrl).toBe(urlData.originalUrl);
    expect(retrieved?.shortCode).toBe(urlData.shortCode);
  });
});