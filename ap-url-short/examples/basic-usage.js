const { UrlShortener, FileStorageAdapter } = require('../dist');

async function basicExample() {
  console.log('🔗 AP URL Shortener - Basic Example\n');

  // Create a URL shortener instance
  const shortener = new UrlShortener({
    domain: 'myapp.ly',
    codeLength: 6,
    analytics: true
  });

  try {
    // Create a short URL
    console.log('1. Creating short URLs...');
    const url1 = await shortener.create('https://www.github.com/Aditya-Prakash14', {
      title: 'My GitHub Profile',
      description: 'Check out my GitHub repositories',
      tags: ['github', 'profile', 'social']
    });
    
    console.log(`   ✅ Created: ${url1.shortUrl}`);
    console.log(`   📝 Title: ${url1.title}`);
    console.log(`   🏷️  Tags: ${url1.tags?.join(', ')}`);

    // Create another URL with custom code
    const url2 = await shortener.create('https://www.npmjs.com/package/ap-url-short', {
      customCode: 'npm-pkg',
      title: 'AP URL Short NPM Package',
      description: 'URL shortener package on NPM'
    });
    
    console.log(`   ✅ Created with custom code: ${url2.shortUrl}`);

    // Create URL with expiration
    const expiresAt = new Date(Date.now() + 24 * 60 * 60 * 1000); // 24 hours
    const url3 = await shortener.create('https://www.example.com/temp-link', {
      expiresAt,
      title: 'Temporary Link',
      tags: ['temporary']
    });
    
    console.log(`   ✅ Created with expiration: ${url3.shortUrl}`);
    console.log(`   ⏰ Expires: ${expiresAt.toLocaleString()}`);

    console.log('\n2. Testing redirections...');
    
    // Test redirections
    const redirect1 = await shortener.redirect(url1.shortCode, {
      ip: '192.168.1.100',
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36',
      referer: 'https://google.com',
      country: 'US'
    });
    
    console.log(`   🔄 Redirect 1: ${redirect1}`);

    // Multiple clicks for statistics
    await shortener.redirect(url1.shortCode, {
      ip: '192.168.1.101',
      userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      referer: 'https://twitter.com',
      country: 'UK'
    });

    await shortener.redirect(url1.shortCode, {
      ip: '192.168.1.102',
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 14_0 like Mac OS X)',
      referer: 'https://facebook.com',
      country: 'CA'
    });

    console.log('   ✅ Multiple clicks recorded');

    console.log('\n3. Generating statistics...');
    
    const stats = await shortener.getStats(url1.shortCode);
    if (stats) {
      console.log(`   📊 Total clicks: ${stats.totalClicks}`);
      console.log(`   👥 Unique clicks: ${stats.uniqueClicks}`);
      console.log(`   🌍 Countries: ${Object.keys(stats.clicksByCountry).join(', ')}`);
      console.log(`   🌐 Browsers: ${Object.keys(stats.topBrowsers).join(', ')}`);
      console.log(`   📱 Devices: ${Object.keys(stats.topDevices).join(', ')}`);
    }

    console.log('\n4. Generating QR Code...');
    const qrCode = await shortener.generateQR(url1.shortCode);
    console.log(`   📱 QR Code generated (length: ${qrCode.length} chars)`);
    console.log(`   💡 You can use this data URL in an <img> tag`);

    console.log('\n5. Listing all URLs...');
    const allUrls = await shortener.list();
    console.log(`   📋 Total URLs: ${allUrls.length}`);
    
    allUrls.forEach((url, index) => {
      console.log(`   ${index + 1}. ${url.shortUrl} → ${url.originalUrl}`);
      console.log(`      👆 Clicks: ${url.clicks} | Active: ${url.isActive ? '✅' : '❌'}`);
    });

    console.log('\n6. Searching URLs...');
    const searchResults = await shortener.search('github');
    console.log(`   🔍 Search results for "github": ${searchResults.length} found`);
    
    searchResults.forEach(url => {
      console.log(`      📎 ${url.title} - ${url.shortUrl}`);
    });

    console.log('\n7. Filtering by tags...');
    const socialUrls = await shortener.getByTag('social');
    console.log(`   🏷️  URLs tagged "social": ${socialUrls.length} found`);

    console.log('\n8. Updating URL...');
    const updated = await shortener.update(url2.shortCode, {
      description: 'Updated: Powerful URL shortener for Node.js',
      tags: ['npm', 'nodejs', 'url-shortener', 'analytics']
    });
    
    if (updated) {
      console.log(`   ✏️  Updated: ${updated.title}`);
      console.log(`   📝 New description: ${updated.description}`);
      console.log(`   🏷️  New tags: ${updated.tags?.join(', ')}`);
    }

    console.log('\n✨ Example completed successfully!');
    
  } catch (error) {
    console.error('❌ Error:', error.message);
  }
}

// Run the example
if (require.main === module) {
  basicExample().catch(console.error);
}

module.exports = basicExample;