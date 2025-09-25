const express = require('express');
const { UrlShortener, FileStorageAdapter } = require('../dist');
const path = require('path');

// Create Express app
const app = express();
app.use(express.json());
app.use(express.static('public'));

// Create URL shortener with file storage
const shortener = new UrlShortener({
  domain: 'localhost:3000',
  codeLength: 6,
  analytics: true,
  storage: new FileStorageAdapter(path.join(__dirname, 'urls.json'))
});

// Rate limiting (simple implementation)
const rateLimiter = new Map();
const RATE_LIMIT = 100; // requests per hour
const RATE_WINDOW = 60 * 60 * 1000; // 1 hour in ms

function checkRateLimit(req, res, next) {
  const clientId = req.ip || 'unknown';
  const now = Date.now();
  
  if (!rateLimiter.has(clientId)) {
    rateLimiter.set(clientId, []);
  }
  
  const requests = rateLimiter.get(clientId);
  const validRequests = requests.filter(time => now - time < RATE_WINDOW);
  
  if (validRequests.length >= RATE_LIMIT) {
    return res.status(429).json({
      error: 'Rate limit exceeded',
      message: `Maximum ${RATE_LIMIT} requests per hour allowed`
    });
  }
  
  validRequests.push(now);
  rateLimiter.set(clientId, validRequests);
  
  next();
}

// Middleware to extract click data
function extractClickData(req) {
  return {
    ip: req.ip || req.connection.remoteAddress,
    userAgent: req.get('User-Agent'),
    referer: req.get('Referer')
  };
}

// API Routes

// Create short URL
app.post('/api/shorten', checkRateLimit, async (req, res) => {
  try {
    const { url, customCode, title, description, tags, expiresIn } = req.body;
    
    if (!url) {
      return res.status(400).json({
        error: 'Missing URL',
        message: 'URL is required'
      });
    }

    const options = {};
    
    if (customCode) options.customCode = customCode;
    if (title) options.title = title;
    if (description) options.description = description;
    if (tags) options.tags = Array.isArray(tags) ? tags : [tags];
    
    // Handle expiration
    if (expiresIn) {
      const expirationMs = parseInt(expiresIn) * 1000; // Convert seconds to ms
      options.expiresAt = new Date(Date.now() + expirationMs);
    }

    const result = await shortener.create(url, options);
    
    res.json({
      success: true,
      data: {
        id: result.id,
        shortUrl: result.shortUrl,
        shortCode: result.shortCode,
        originalUrl: result.originalUrl,
        title: result.title,
        description: result.description,
        tags: result.tags,
        createdAt: result.createdAt,
        expiresAt: result.expiresAt,
        qrCode: await shortener.generateQR(result.shortCode)
      }
    });
    
  } catch (error) {
    res.status(400).json({
      error: 'Creation failed',
      message: error.message
    });
  }
});

// Get URL information
app.get('/api/url/:code', async (req, res) => {
  try {
    const urlData = await shortener.get(req.params.code);
    
    if (!urlData) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Short URL not found'
      });
    }

    res.json({
      success: true,
      data: urlData
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// Get URL statistics
app.get('/api/stats/:code', async (req, res) => {
  try {
    const stats = await shortener.getStats(req.params.code);
    
    if (!stats) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Short URL not found'
      });
    }

    res.json({
      success: true,
      data: stats
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// List all URLs (with pagination)
app.get('/api/urls', async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 10;
    const tag = req.query.tag;
    const search = req.query.search;
    
    let urls;
    
    if (tag) {
      urls = await shortener.getByTag(tag);
    } else if (search) {
      urls = await shortener.search(search);
    } else {
      urls = await shortener.list();
    }
    
    // Simple pagination
    const startIndex = (page - 1) * limit;
    const endIndex = startIndex + limit;
    const paginatedUrls = urls.slice(startIndex, endIndex);
    
    res.json({
      success: true,
      data: paginatedUrls,
      pagination: {
        page,
        limit,
        total: urls.length,
        totalPages: Math.ceil(urls.length / limit)
      }
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// Update URL
app.put('/api/url/:code', async (req, res) => {
  try {
    const { title, description, tags } = req.body;
    
    const updates = {};
    if (title !== undefined) updates.title = title;
    if (description !== undefined) updates.description = description;
    if (tags !== undefined) updates.tags = Array.isArray(tags) ? tags : [tags];
    
    const result = await shortener.update(req.params.code, updates);
    
    if (!result) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Short URL not found'
      });
    }

    res.json({
      success: true,
      data: result
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// Delete URL
app.delete('/api/url/:code', async (req, res) => {
  try {
    const deleted = await shortener.delete(req.params.code);
    
    if (!deleted) {
      return res.status(404).json({
        error: 'Not found',
        message: 'Short URL not found'
      });
    }

    res.json({
      success: true,
      message: 'URL deleted successfully'
    });
    
  } catch (error) {
    res.status(500).json({
      error: 'Server error',
      message: error.message
    });
  }
});

// Redirect route (must be after API routes)
app.get('/:code', async (req, res) => {
  try {
    const clickData = extractClickData(req);
    const originalUrl = await shortener.redirect(req.params.code, clickData);
    
    if (!originalUrl) {
      return res.status(404).send(`
        <html>
          <head><title>Link Not Found</title></head>
          <body>
            <h1>🔗 Link Not Found</h1>
            <p>The short link you're looking for doesn't exist or has expired.</p>
            <p><a href="/">← Go Home</a></p>
          </body>
        </html>
      `);
    }

    // Redirect to original URL
    res.redirect(302, originalUrl);
    
  } catch (error) {
    res.status(500).send(`
      <html>
        <head><title>Error</title></head>
        <body>
          <h1>❌ Error</h1>
          <p>Something went wrong: ${error.message}</p>
          <p><a href="/">← Go Home</a></p>
        </body>
      </html>
    `);
  }
});

// Home page
app.get('/', (req, res) => {
  res.send(`
    <html>
      <head>
        <title>AP URL Shortener</title>
        <style>
          body { font-family: Arial, sans-serif; max-width: 800px; margin: 0 auto; padding: 20px; }
          .container { background: #f5f5f5; padding: 20px; border-radius: 8px; margin: 20px 0; }
          input, button { padding: 10px; margin: 5px; }
          button { background: #007bff; color: white; border: none; border-radius: 4px; cursor: pointer; }
          .result { background: #d4edda; padding: 15px; border-radius: 4px; margin: 10px 0; }
          .error { background: #f8d7da; padding: 15px; border-radius: 4px; margin: 10px 0; }
        </style>
      </head>
      <body>
        <h1>🔗 AP URL Shortener</h1>
        <p>A powerful URL shortener with analytics, custom domains, and more!</p>
        
        <div class="container">
          <h2>Create Short URL</h2>
          <form id="shortenForm">
            <input type="url" id="url" placeholder="Enter URL to shorten" required style="width: 300px;">
            <input type="text" id="customCode" placeholder="Custom code (optional)" style="width: 150px;">
            <br>
            <input type="text" id="title" placeholder="Title (optional)" style="width: 200px;">
            <input type="text" id="description" placeholder="Description (optional)" style="width: 250px;">
            <br>
            <input type="text" id="tags" placeholder="Tags (comma-separated)" style="width: 200px;">
            <input type="number" id="expiresIn" placeholder="Expires in (seconds)" style="width: 150px;">
            <br>
            <button type="submit">Shorten URL</button>
          </form>
          <div id="result"></div>
        </div>

        <div class="container">
          <h2>API Documentation</h2>
          <h3>Endpoints:</h3>
          <ul>
            <li><strong>POST /api/shorten</strong> - Create short URL</li>
            <li><strong>GET /api/url/:code</strong> - Get URL information</li>
            <li><strong>GET /api/stats/:code</strong> - Get URL statistics</li>
            <li><strong>GET /api/urls</strong> - List all URLs (with pagination)</li>
            <li><strong>PUT /api/url/:code</strong> - Update URL</li>
            <li><strong>DELETE /api/url/:code</strong> - Delete URL</li>
            <li><strong>GET /:code</strong> - Redirect to original URL</li>
          </ul>
        </div>

        <script>
          document.getElementById('shortenForm').addEventListener('submit', async (e) => {
            e.preventDefault();
            
            const formData = {
              url: document.getElementById('url').value,
              customCode: document.getElementById('customCode').value,
              title: document.getElementById('title').value,
              description: document.getElementById('description').value,
              tags: document.getElementById('tags').value.split(',').filter(t => t.trim()),
              expiresIn: document.getElementById('expiresIn').value
            };
            
            try {
              const response = await fetch('/api/shorten', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(formData)
              });
              
              const result = await response.json();
              
              if (result.success) {
                document.getElementById('result').innerHTML = \`
                  <div class="result">
                    <h3>✅ Short URL Created!</h3>
                    <p><strong>Short URL:</strong> <a href="\${result.data.shortUrl}" target="_blank">\${result.data.shortUrl}</a></p>
                    <p><strong>Original URL:</strong> \${result.data.originalUrl}</p>
                    \${result.data.title ? \`<p><strong>Title:</strong> \${result.data.title}</p>\` : ''}
                    \${result.data.description ? \`<p><strong>Description:</strong> \${result.data.description}</p>\` : ''}
                    \${result.data.tags && result.data.tags.length ? \`<p><strong>Tags:</strong> \${result.data.tags.join(', ')}</p>\` : ''}
                    <p><strong>QR Code:</strong> <img src="\${result.data.qrCode}" alt="QR Code" style="width: 100px; height: 100px;"></p>
                  </div>
                \`;
              } else {
                document.getElementById('result').innerHTML = \`
                  <div class="error">
                    <h3>❌ Error</h3>
                    <p>\${result.message}</p>
                  </div>
                \`;
              }
            } catch (error) {
              document.getElementById('result').innerHTML = \`
                <div class="error">
                  <h3>❌ Error</h3>
                  <p>Failed to create short URL: \${error.message}</p>
                </div>
              \`;
            }
          });
        </script>
      </body>
    </html>
  `);
});

// Error handling middleware
app.use((error, req, res, next) => {
  console.error('Unhandled error:', error);
  res.status(500).json({
    error: 'Internal server error',
    message: process.env.NODE_ENV === 'development' ? error.message : 'Something went wrong'
  });
});

// Start server
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀 AP URL Shortener server running on http://localhost:${PORT}`);
  console.log(`📝 API Documentation: http://localhost:${PORT}`);
  console.log(`🔗 Create short URLs: http://localhost:${PORT}`);
});

module.exports = app;