# AP URL Short 🔗

A powerful and flexible URL shortener library for Node.js with analytics, custom domains, expiration, QR codes, and multiple storage options.

[![npm version](https://badge.fury.io/js/ap-url-short.svg)](https://badge.fury.io/js/ap-url-short)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![TypeScript](https://img.shields.io/badge/TypeScript-Ready-blue.svg)](https://www.typescriptlang.org/)

## ✨ Features

- 🔗 **URL Shortening** - Create short, memorable URLs
- 📊 **Analytics & Tracking** - Detailed click analytics with geolocation, device, and browser tracking
- 🎨 **Custom Codes** - Use custom short codes for branded links
- ⏰ **Expiration** - Set expiration dates for temporary links
- 📱 **QR Codes** - Generate QR codes for easy sharing
- 🏷️ **Tags & Metadata** - Organize URLs with tags and custom metadata
- 🔍 **Search & Filter** - Find URLs by title, description, or tags
- 💾 **Multiple Storage Options** - Memory, File, Redis, MongoDB support
- 🛡️ **Rate Limiting** - Built-in rate limiting for API protection
- 🎯 **Custom Domains** - Use your own domain for short URLs
- 📈 **Statistics** - Comprehensive click statistics and reports
- 🔒 **TypeScript** - Full TypeScript support with type definitions

## 🚀 Installation

```bash
npm install ap-url-short
```

## 📖 Quick Start

### Basic Usage

```javascript
const { UrlShortener } = require('ap-url-short');

// Create a shortener instance
const shortener = new UrlShortener({
  domain: 'myapp.ly',
  codeLength: 6,
  analytics: true
});

async function example() {
  // Create a short URL
  const result = await shortener.create('https://www.example.com', {
    title: 'Example Website',
    description: 'A demo website',
    tags: ['demo', 'website']
  });
  
  console.log('Short URL:', result.shortUrl);
  console.log('Short Code:', result.shortCode);
  
  // Redirect and track clicks
  const originalUrl = await shortener.redirect(result.shortCode, {
    ip: '192.168.1.1',
    userAgent: req.headers['user-agent'],
    referer: req.headers.referer
  });
  
  // Get statistics
  const stats = await shortener.getStats(result.shortCode);
  console.log('Total clicks:', stats.totalClicks);
  console.log('Unique clicks:', stats.uniqueClicks);
  
  // Generate QR code
  const qrCode = await shortener.generateQR(result.shortCode);
  console.log('QR Code:', qrCode); // Data URL
}

example().catch(console.error);
```

### With Express.js

```javascript
const express = require('express');
const { UrlShortener, FileStorageAdapter } = require('ap-url-short');

const app = express();
app.use(express.json());

const shortener = new UrlShortener({
  domain: 'localhost:3000',
  storage: new FileStorageAdapter('urls.json')
});

// Create short URL
app.post('/api/shorten', async (req, res) => {
  try {
    const { url, customCode, title } = req.body;
    const result = await shortener.create(url, { customCode, title });
    res.json({ success: true, data: result });
  } catch (error) {
    res.status(400).json({ error: error.message });
  }
});

// Redirect
app.get('/:code', async (req, res) => {
  const originalUrl = await shortener.redirect(req.params.code, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    referer: req.get('Referer')
  });
  
  if (originalUrl) {
    res.redirect(originalUrl);
  } else {
    res.status(404).send('URL not found');
  }
});

app.listen(3000, () => {
  console.log('Server running on http://localhost:3000');
});
```

## 🛠️ Configuration

```javascript
const shortener = new UrlShortener({
  domain: 'short.ly',           // Custom domain
  codeLength: 7,                // Length of generated codes
  alphabet: 'ABC123...',        // Custom alphabet for codes
  analytics: true,              // Enable click tracking
  defaultExpiration: 0,         // Default expiration (0 = never)
  storage: storageAdapter       // Storage adapter
});
```

## 💾 Storage Adapters

### Memory Storage (Default)
```javascript
const { MemoryStorageAdapter } = require('ap-url-short');
const storage = new MemoryStorageAdapter();
```

### File Storage
```javascript
const { FileStorageAdapter } = require('ap-url-short/storage');
const storage = new FileStorageAdapter('urls.json');
```

### Redis Storage
```javascript
const { RedisStorageAdapter } = require('ap-url-short/storage');
const redis = require('redis').createClient();
const storage = new RedisStorageAdapter(redis, 'url:');
```

### MongoDB Storage
```javascript
const { MongoStorageAdapter } = require('ap-url-short/storage');
const { MongoClient } = require('mongodb');

const client = new MongoClient('mongodb://localhost:27017');
const db = client.db('urlshortener');
const collection = db.collection('urls');
const storage = new MongoStorageAdapter(collection);
```

## 📚 API Reference

### UrlShortener Class

#### `create(url, options?)`
Create a short URL.

```javascript
const result = await shortener.create('https://example.com', {
  customCode: 'my-link',        // Custom short code
  title: 'My Website',          // Title for the URL
  description: 'Description',   // Description
  tags: ['tag1', 'tag2'],      // Tags for organization
  expiresAt: new Date('2024-12-31'), // Expiration date
  metadata: { userId: '123' }   // Custom metadata
});
```

#### `get(shortCode)`
Get URL data by short code.

```javascript
const urlData = await shortener.get('abc123');
```

#### `redirect(shortCode, clickData?)`
Redirect to original URL and track click.

```javascript
const originalUrl = await shortener.redirect('abc123', {
  ip: '192.168.1.1',
  userAgent: 'Mozilla/5.0...',
  referer: 'https://google.com',
  country: 'US',
  city: 'New York'
});
```

#### `getStats(shortCode)`
Get click statistics.

```javascript
const stats = await shortener.getStats('abc123');
// Returns: { totalClicks, uniqueClicks, clicksByDate, clicksByCountry, ... }
```

#### `list()`
List all URLs.

```javascript
const allUrls = await shortener.list();
```

#### `search(query)`
Search URLs by title, description, or URL.

```javascript
const results = await shortener.search('github');
```

#### `getByTag(tag)`
Get URLs by tag.

```javascript
const taggedUrls = await shortener.getByTag('social');
```

#### `update(shortCode, updates)`
Update URL data.

```javascript
const updated = await shortener.update('abc123', {
  title: 'New Title',
  tags: ['updated', 'new']
});
```

#### `delete(shortCode)`
Delete a URL.

```javascript
const deleted = await shortener.delete('abc123');
```

#### `generateQR(shortCode, options?)`
Generate QR code for short URL.

```javascript
const qrCodeDataUrl = await shortener.generateQR('abc123', {
  width: 200,
  margin: 2,
  color: { dark: '#000000', light: '#FFFFFF' }
});
```

#### `isActive(shortCode)`
Check if URL is active.

```javascript
const isActive = await shortener.isActive('abc123');
```

## 📊 Analytics & Statistics

The library provides comprehensive analytics:

```javascript
const stats = await shortener.getStats('abc123');

console.log('Analytics:', {
  totalClicks: stats.totalClicks,
  uniqueClicks: stats.uniqueClicks,
  clicksByDate: stats.clicksByDate,      // { '2023-12-01': 5, '2023-12-02': 3 }
  clicksByCountry: stats.clicksByCountry, // { 'US': 10, 'UK': 5, 'CA': 3 }
  clicksByReferer: stats.clicksByReferer, // { 'google.com': 8, 'twitter.com': 5 }
  topBrowsers: stats.topBrowsers,        // { 'Chrome': 12, 'Firefox': 6 }
  topDevices: stats.topDevices           // { 'Desktop': 15, 'Mobile': 8 }
});
```

## 🔧 Utilities

### URL Validation
```javascript
const { isValidUrl } = require('ap-url-short/utils');
console.log(isValidUrl('https://example.com')); // true
```

### User Agent Parsing
```javascript
const { parseUserAgent } = require('ap-url-short/utils');
const info = parseUserAgent(req.headers['user-agent']);
// Returns: { browser: 'Chrome', device: 'Desktop', os: 'Windows' }
```

### Rate Limiting
```javascript
const { RateLimiter } = require('ap-url-short/utils');
const limiter = new RateLimiter(100, 60000); // 100 requests per minute

if (limiter.isAllowed(clientId)) {
  // Process request
} else {
  // Reject request
}
```

## 🔍 Examples

Check out the `/examples` directory for complete examples:

- **Basic Usage** (`examples/basic-usage.js`) - Simple URL shortening
- **Express Server** (`examples/express-server.js`) - Full web application with API

### Running Examples

```bash
# Install dependencies
npm install

# Build the package
npm run build

# Run basic example
npm run example

# Run Express server example
npm run example:express
```

## 🧪 Testing

```bash
# Run tests
npm test

# Run tests with coverage
npm run test:coverage

# Run tests in watch mode
npm run test:watch
```

## 📦 Custom Storage Adapter

Create your own storage adapter by implementing the `StorageAdapter` interface:

```javascript
class CustomStorageAdapter {
  async set(key, value) { /* Store URL data */ }
  async get(key) { /* Retrieve URL data */ }
  async delete(key) { /* Delete URL data */ }
  async exists(key) { /* Check if URL exists */ }
  async list() { /* List all URLs */ }
  async incrementClicks(key) { /* Increment click count */ }
}
```

## 🔒 TypeScript Support

Full TypeScript support with comprehensive type definitions:

```typescript
import { UrlShortener, UrlData, CreateUrlOptions, UrlStats } from 'ap-url-short';

const shortener = new UrlShortener({
  domain: 'myapp.ly',
  codeLength: 6
});

const options: CreateUrlOptions = {
  title: 'My Link',
  tags: ['social', 'marketing']
};

const result: UrlData = await shortener.create('https://example.com', options);
const stats: UrlStats | null = await shortener.getStats(result.shortCode);
```

## 🤝 Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙋‍♂️ Support

- 📫 Create an issue on GitHub
- 💬 Start a discussion in the repository
- ⭐ Star the repository if you find it useful!

## 🚀 Roadmap

- [ ] Bulk URL operations
- [ ] URL preview generation
- [ ] A/B testing for URLs
- [ ] Advanced geo-targeting
- [ ] Webhook notifications
- [ ] URL categorization
- [ ] Advanced security features
- [ ] URL performance monitoring

---

Made with ❤️ by [Aditya Prakash](https://github.com/Aditya-Prakash14)