/**
 * x402 通用支付服务器 - 支持多链多币配置
 * 
 * 配置模式：
 * 1. 简单模式：环境变量配置单链单币（默认）
 * 2. 高级模式：JSON 文件配置多链多币（推荐生产环境）
 */

import 'dotenv/config';
import express from 'express';
import { createPaymentMiddleware } from '@finai/server';
import { FacilitatorClient } from '@finai/facilitator';
import { PaymentConfigLoader } from './config-loader';

// ============================================================================
// Logging Utilities
// ============================================================================
function getTimestamp(): string {
  return new Date().toISOString();
}

function logRequest(req: any, message: string, extra?: any): void {
  const timestamp = getTimestamp();
  const method = req.method;
  const path = req.path;
  const ip = req.ip || req.connection.remoteAddress;
  const userAgent = req.get('User-Agent')?.substring(0, 50) || 'Unknown';

  console.log(`[${timestamp}] 📨 ${method} ${path} - ${message}`);
  console.log(`   └─ IP: ${ip} | UA: ${userAgent}`);

  if (extra) {
    console.log(`   └─ Extra:`, JSON.stringify(extra, null, 2));
  }
}

function logResponse(req: any, res: any, duration: number, statusCode?: number): void {
  const timestamp = getTimestamp();
  const method = req.method;
  const path = req.path;
  const status = statusCode || res.statusCode;
  const statusEmoji = status >= 200 && status < 300 ? '✅' : status === 402 ? '💰' : '❌';

  console.log(`[${timestamp}] ${statusEmoji} ${method} ${path} - ${status} (${duration}ms)`);
}

function logPayment(req: any, message: string, details?: any): void {
  const timestamp = getTimestamp();
  console.log(`[${timestamp}] 💳 PAYMENT: ${message}`);

  if (details) {
    console.log(`   └─ Details:`, JSON.stringify(details, null, 2));
  }
}

function logError(req: any, error: any, context?: string): void {
  const timestamp = getTimestamp();
  const method = req.method;
  const path = req.path;

  console.error(`[${timestamp}] ❌ ERROR: ${method} ${path} - ${error.message}`);
  console.error(`   └─ Code: ${error.code || 'UNKNOWN'}`);
  console.error(`   └─ Stack: ${error.stack?.split('\n')[1]?.trim() || 'No stack trace'}`);

  if (context) {
    console.error(`   └─ Context: ${context}`);
  }

  if (error.response) {
    console.error(`   └─ Response:`, JSON.stringify(error.response, null, 2));
  }
}

// ============================================================================
// Express App Setup
// ============================================================================
const app = express();
app.use(express.json());

// Request logging middleware
app.use((req: any, res: any, next: any) => {
  const startTime = Date.now();
  const originalSend = res.send;
  let responseSent = false;

  logRequest(req, 'Request started');

  // Override res.send to log response
  res.send = function(body: any) {
    if (!responseSent) {
      const duration = Date.now() - startTime;
      logResponse(req, res, duration);
      responseSent = true;
    }
    return originalSend.call(this, body);
  };

  // Handle response finish
  res.on('finish', () => {
    if (!responseSent) {
      const duration = Date.now() - startTime;
      logResponse(req, res, duration, res.statusCode);
    }
  });

  next();
});

// ============================================================================
// Load Payment Configuration
// ============================================================================
console.log(`[${getTimestamp()}] ⚙️ Loading payment configuration...`);
const paymentConfig = PaymentConfigLoader.load();
PaymentConfigLoader.printConfig(paymentConfig);
console.log(`[${getTimestamp()}] ✅ Payment configuration loaded successfully`);

// 获取第一个网络配置，用于默认设置
const firstNetwork = Array.from(paymentConfig.networks.values())[0];
if (!firstNetwork || firstNetwork.tokens.length === 0) {
  throw new Error('No network or token configured');
}
const firstToken = firstNetwork.tokens[0];
console.log(`[${getTimestamp()}] 📋 Default network: ${firstNetwork.id}, token: ${firstToken.symbol} (${firstToken.address})`);

// ============================================================================
// Free Endpoints
// ============================================================================
app.get('/api/free', (req: any, res: any) => {
  logRequest(req, 'Processing free endpoint');

  const freeData = { message: 'Free data', data: { weather: 'sunny' } };
  logRequest(req, 'Serving free data', { dataSize: JSON.stringify(freeData).length });

  res.json(freeData);
});

// ============================================================================
// Create Facilitator Client
// ============================================================================
console.log(`[${getTimestamp()}] 🔗 Creating Facilitator client...`);
const facilitatorUrl = process.env.FACILITATOR_URL || 'http://localhost:3000';
const facilitatorClient = new FacilitatorClient({
  baseUrl: facilitatorUrl,
  timeout: 30000,
  ...(process.env.FACILITATOR_API_KEY && { apiKey: process.env.FACILITATOR_API_KEY }),
}) as any;
console.log(`[${getTimestamp()}] ✅ Facilitator client created`);
console.log(`   └─ URL: ${facilitatorUrl}`);
console.log(`   └─ API Key: ${process.env.FACILITATOR_API_KEY ? 'Set' : 'Not set'}`);
console.log(`   └─ Timeout: 30000ms`);

// ============================================================================
// Create Payment Middleware
// ============================================================================
console.log(`[${getTimestamp()}] 🛡️ Creating payment middleware...`);
const middlewareConfig = {
  facilitatorUrl: process.env.FACILITATOR_URL || 'http://localhost:3000',
  localMode: false,
  supportedNetworks: Array.from(paymentConfig.networks.keys()),
  paymentTimeout: paymentConfig.defaults.paymentTimeout,
  cache: {
    enabled: process.env.CACHE_ENABLED !== 'false',
    ttl: parseInt(process.env.CACHE_TTL || '300'),
    maxSize: parseInt(process.env.CACHE_MAX_SIZE || '1000'),
  },
  rateLimit: {
    enabled: process.env.RATE_LIMIT_ENABLED !== 'false',
    windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || '900000'),
    maxRequests: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS || '100'),
  },
};

const paymentMiddleware = createPaymentMiddleware(middlewareConfig, facilitatorClient);
console.log(`[${getTimestamp()}] ✅ Payment middleware created`);
console.log(`   └─ Networks: ${middlewareConfig.supportedNetworks.join(', ')}`);
console.log(`   └─ Timeout: ${middlewareConfig.paymentTimeout}s`);
console.log(`   └─ Cache: ${middlewareConfig.cache.enabled ? 'Enabled' : 'Disabled'}`);
console.log(`   └─ Rate Limit: ${middlewareConfig.rateLimit.enabled ? 'Enabled' : 'Disabled'}`);



// ============================================================================
// Premium Endpoints (Protected by Payment)
// ============================================================================
console.log(`[${getTimestamp()}] 💰 Setting up premium endpoints...`);

// 为每个 premium 路由创建专门的中间件
const premiumWeatherMiddleware = paymentMiddleware.createMiddleware({
  networks: Array.from(paymentConfig.networks.keys()),
  asset: firstToken.address,
  amount: paymentConfig.defaults.amount,
  recipient: paymentConfig.defaults.recipient,
  description: 'Premium weather data access',
  mimeType: paymentConfig.defaults.mimeType,
  customRequirements: {
    name: firstToken.name,
    version: firstToken.version,
  },
} as any);

const weatherMiddleware = paymentMiddleware.createMiddleware({
  networks: Array.from(paymentConfig.networks.keys()),
  asset: firstToken.address,
  amount: paymentConfig.defaults.amount,
  recipient: paymentConfig.defaults.recipient,
  description: 'Premium weather data access',
  mimeType: paymentConfig.defaults.mimeType,
  customRequirements: {
    name: firstToken.name,
    version: firstToken.version,
  },
} as any);

console.log(`[${getTimestamp()}] ✅ Premium payment middlewares created`);

// 使用中间件保护路由
app.get('/api/premium/weather', premiumWeatherMiddleware, (req: any, res: any) => {
  logRequest(req, 'Processing premium weather endpoint');

  const premiumData = {
    message: 'Premium weather data',
    data: {
      temperature: 22,
      forecast: ['sunny', 'cloudy', 'rainy'],
      premium: true
    }
  };

  logRequest(req, 'Serving premium weather data', {
    temperature: premiumData.data.temperature,
    forecastCount: premiumData.data.forecast.length
  });

  res.json(premiumData);
});

app.get('/weather', weatherMiddleware, (req: any, res: any) => {
  logRequest(req, 'Processing premium weather endpoint');

  const premiumData = {
    message: 'Premium weather data',
    data: {
      temperature: 22,
      forecast: ['sunny', 'cloudy', 'rainy'],
      premium: true
    }
  };

  logRequest(req, 'Serving premium weather data', {
    temperature: premiumData.data.temperature,
    forecastCount: premiumData.data.forecast.length
  });

  res.json(premiumData);
});

console.log(`[${getTimestamp()}] ✅ Premium endpoints configured`);

// ============================================================================
// Error Handling
// ============================================================================
console.log(`[${getTimestamp()}] 🚨 Setting up error handling...`);

app.use((error: any, req: any, res: any, _next: any) => {
  logError(req, error, 'Global error handler');

  if (error.code === 'PAYMENT_INSUFFICIENT_FUNDS') {
    logPayment(req, 'Payment insufficient funds - returning 402', {
      response: error.response
    });
    return res.status(402).json(error.response);
  }

  const errorResponse = {
    success: false,
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_ERROR',
  };

  logRequest(req, `Error response: ${errorResponse.code}`, {
    statusCode: error.status || 500,
    errorCode: errorResponse.code
  });

  res.status(error.status || 500).json(errorResponse);
});

console.log(`[${getTimestamp()}] ✅ Error handling configured`);

// ============================================================================
// Additional Routes (Optional)
// ============================================================================
console.log(`[${getTimestamp()}] 📊 Setting up additional routes...`);

// 添加一个查询支持的支付方式的端点
app.get('/api/payment-info', (req: any, res: any) => {
  logRequest(req, 'Processing payment info request');

  const kinds = PaymentConfigLoader.getSupportedKinds(paymentConfig);
  const paymentInfo = {
    success: true,
    data: {
      networks: Array.from(paymentConfig.networks.keys()),
      supportedKinds: kinds,
      defaults: paymentConfig.defaults,
    },
  };

  logRequest(req, 'Serving payment configuration info', {
    networksCount: paymentInfo.data.networks.length,
    supportedKindsCount: paymentInfo.data.supportedKinds.length
  });

  res.json(paymentInfo);
});

console.log(`[${getTimestamp()}] ✅ Additional routes configured`);

// ============================================================================
// Start Server
// ============================================================================
const PORT = parseInt(process.env.PORT || '3001');
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log('\n🚀 x402 Payment Server Started');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  console.log(`📍 Address: http://${HOST}:${PORT}`);
  console.log(`🔗 Facilitator: ${process.env.FACILITATOR_URL || 'http://localhost:3000'}`);
  console.log(`📮 Default Recipient: ${paymentConfig.defaults.recipient}`);
  console.log(`💰 Default Amount: ${paymentConfig.defaults.amount} (atomic units)`);
  console.log('\n💡 Endpoints:');
  console.log('  ├─ GET  /api/free           (免费)');
  console.log('  ├─ GET  /api/premium/*      (需要支付)');
  console.log('  └─ GET  /api/payment-info   (支付配置)');
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
});
