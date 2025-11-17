/**
 * x402 Simple Server - 参考原始 x402 的实现方式
 *
 * 模仿原始 x402-express 的配置方式和行为
 */

import 'dotenv/config';
import express from 'express';
import { createPaymentMiddleware } from '@finai/server';
import { FacilitatorClient } from '@finai/facilitator';

const app = express();
app.use(express.json());

// ============================================================================
// 配置 - 参考原始 x402 的方式
// ============================================================================
const FACILITATOR_URL = process.env.FACILITATOR_URL || 'http://localhost:3000';
const RECIPIENT_ADDRESS = process.env.RECIPIENT_ADDRESS;
const TOKEN_ADDRESS = process.env.TOKEN_ADDRESS || '0x036CbD53842c5426634e7929541eC2318f3dCF7e';

if (!RECIPIENT_ADDRESS) {
  throw new Error('RECIPIENT_ADDRESS is required');
}

console.log('🚀 Starting x402 Simple Server (x402-compatible)');
console.log(`   Facilitator: ${FACILITATOR_URL}`);
console.log(`   Recipient: ${RECIPIENT_ADDRESS}`);
console.log(`   Token: ${TOKEN_ADDRESS}`);

// ============================================================================
// 创建 Facilitator Client
// ============================================================================
const facilitatorClient = new FacilitatorClient({
  baseUrl: FACILITATOR_URL,
  timeout: 30000,
});

// ============================================================================
// 创建兼容原始 x402 的中间件
// ============================================================================
const paymentMiddleware = createPaymentMiddleware(
  {
    facilitatorUrl: FACILITATOR_URL,
    localMode: false,
    supportedNetworks: ['base-sepolia', 'bsc-testnet', 'ethereum'],
    paymentTimeout: 300,
  },
  facilitatorClient
);

// ============================================================================
// 路由配置 - 参考原始 x402 的格式
// ============================================================================

// Free endpoint
app.get('/api/free', (req, res) => {
  res.json({
    message: 'Free data',
    data: { weather: 'sunny' }
  });
});

// Premium endpoints - 使用路径模式配置 (类似原始 x402)
app.use(
  paymentMiddleware.createRouteMiddleware({
    // 路径模式配置，类似原始 x402
    routes: {
      "GET /weather": {
        price: "$0.01", // 支持美元价格格式
        network: "base-sepolia",
        config: {
          description: "Weather data access",
          mimeType: "application/json",
        }
      },
      "GET /premium/*": {
        price: {
          amount: "10000", // 原子金额
          asset: {
            address: TOKEN_ADDRESS,
            decimals: 6, // USDC 精度
            eip712: {
              name: "USDC",
              version: "2"
            }
          }
        },
        network: "base-sepolia",
        config: {
          description: "Premium content access",
          mimeType: "application/json",
        }
      }
    },
    payTo: RECIPIENT_ADDRESS
  })
);

// 实际的路由处理器
app.get("/weather", (req, res) => {
  res.json({
    report: {
      weather: "sunny",
      temperature: 25,
      location: "Base Sepolia"
    },
  });
});

app.get("/premium/content", (req, res) => {
  res.json({
    content: "This is premium content",
    premium: true,
    timestamp: new Date().toISOString()
  });
});

// ============================================================================
// Error Handling
// ============================================================================
app.use((error: any, req: any, res: any, next: any) => {
  console.error('🔴 SERVER ERROR:', error);
  console.error('🔴 Error type:', typeof error);
  console.error('🔴 Error instanceof Error:', error instanceof Error);
  console.error('🔴 Error name:', error.name);
  console.error('🔴 Error message:', error.message);
  console.error('🔴 Error stack:', error.stack);
  console.error('🔴 Error code:', error.code);
  console.error('🔴 Error properties:', Object.keys(error));

  if (error.code === 'PAYMENT_INSUFFICIENT_FUNDS' && error.responseData) {
    console.log('🔄 Returning 402 Payment Required response');
    return res.status(402).json(error.responseData);
  }

  const errorResponse = {
    error: error.message || 'Internal server error',
    code: error.code || 'INTERNAL_ERROR',
    timestamp: new Date().toISOString(),
  };

  console.error('🔴 Sending error response:', errorResponse);
  res.status(error.status || 500).json(errorResponse);
});

// ============================================================================
// Start Server
// ============================================================================
const PORT = parseInt(process.env.PORT || '3001');
const HOST = process.env.HOST || '0.0.0.0';

app.listen(PORT, HOST, () => {
  console.log('\n✅ x402 Simple Server Started (x402-compatible)');
  console.log(`📍 Address: http://${HOST}:${PORT}`);
  console.log(`\n💡 Endpoints:`);
  console.log(`  ├─ GET  /api/free               (免费)`);
  console.log(`  ├─ GET  /weather                (需要支付 $0.01)`);
  console.log(`  └─ GET  /premium/content        (需要支付 10000 原子单位)`);
  console.log('');
});
