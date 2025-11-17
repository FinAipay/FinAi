# x402 Server 高级配置指南

> 本文档提供详细的配置说明，适合需要深度定制的用户。
> 如果你是新手，请先阅读主 README.md

---

## 📋 目录

1. [环境变量配置](#环境变量配置)
2. [JSON 配置文件](#json-配置文件)
3. [支付方案详解](#支付方案详解)
4. [网络配置](#网络配置)
5. [路由配置](#路由配置)
6. [金额计算](#金额计算)

---

## 环境变量配置

### 必需配置

```bash
# Facilitator URL（必需）
FACILITATOR_URL=http://localhost:3000

# 收款地址（必需）
RECIPIENT_ADDRESS=0x你的钱包地址
```

### 简单模式配置

```bash
# 启用简单模式
SIMPLE_MODE=true

# 网络选择
NETWORK=base-sepolia  # EVM: base-sepolia, ethereum, polygon 等
                       # SVM: solana, solana-devnet

# Token 地址
TOKEN_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# 支付方案
PAYMENT_SCHEME=exact  # exact 或 exact-permit

# 支付金额（原子单位）
PAYMENT_AMOUNT=1000000

# Token 信息（可选）
TOKEN_NAME=USD Coin
TOKEN_SYMBOL=USDC
TOKEN_DECIMALS=6
TOKEN_VERSION=2
```

### 高级模式配置

```bash
# 指定配置文件路径
PAYMENT_CONFIG_FILE=./payment-config.json
```

### 其他可选配置

```bash
# Facilitator API Key
FACILITATOR_API_KEY=your-api-key

# 支付超时
PAYMENT_TIMEOUT=300

# 缓存配置
CACHE_ENABLED=true
CACHE_TTL=300
CACHE_MAX_SIZE=1000

# 速率限制
RATE_LIMIT_ENABLED=true
RATE_LIMIT_WINDOW_MS=900000
RATE_LIMIT_MAX_REQUESTS=100

# 服务器配置
PORT=3001
HOST=0.0.0.0
NODE_ENV=development
```

---

## JSON 配置文件

### 基本结构

```json
{
  "version": "1.0",
  "description": "x402 Payment Configuration",
  "networks": [...],
  "routes": {...},
  "defaults": {...}
}
```

### networks 配置

```json
{
  "networks": [
    {
      "id": "base-sepolia",        // 网络 ID（必需）
      "name": "Base Sepolia",      // 显示名称（必需）
      "enabled": true,             // 是否启用（必需）
      "tokens": [                  // 支持的代币列表（必需）
        {
          "address": "0x...",      // Token 地址（必需）
          "name": "USD Coin",      // Token 名称（必需）
          "symbol": "USDC",        // Token 符号（必需）
          "decimals": 6,           // 小数位数（必需）
          "scheme": "exact",       // 支付方案（必需）
          "version": "2",          // 合约版本（可选）
          "description": "...",    // 描述（可选）
          "enabled": true          // 是否启用（必需）
        }
      ]
    }
  ]
}
```

### routes 配置（可选）

为不同路由配置不同的支付要求：

```json
{
  "routes": {
    "/api/premium/weather": {
      "description": "Weather API",
      "amount": "1000000",
      "mimeType": "application/json",
      "recipient": "0x...",           // 可覆盖默认收款地址
      "networks": ["base-sepolia"],   // 允许的网络
      "schemes": ["exact"]            // 允许的方案
    }
  }
}
```

### defaults 配置（可选）

```json
{
  "defaults": {
    "recipient": "0x...",
    "amount": "1000000",
    "paymentTimeout": 300,
    "mimeType": "application/json"
  }
}
```

---

## 支付方案详解

### EIP-3009 (exact)

**适用**: USDC 和其他支持 EIP-3009 的代币

**特点**:
- ✅ 一步完成转账
- ✅ Gas 由 Facilitator 支付
- ✅ 用户无需 approve

**配置**:
```bash
PAYMENT_SCHEME=exact
TOKEN_VERSION=2  # USDC 的版本号
```

**支持的网络**: 所有 EVM 链

### EIP-2612 (exact-permit)

**适用**: 支持 Permit 的通用 ERC-20 代币（如 DAI）

**特点**:
- ✅ 支持更多代币
- ✅ 无需预先 approve
- ⚠️ 需要两步操作

**配置**:
```bash
PAYMENT_SCHEME=exact-permit
TOKEN_VERSION=1  # DAI 的版本号
```

**支持的网络**: 所有 EVM 链

### SPL Token TransferChecked (exact)

**适用**: Solana 上的 SPL Token

**特点**:
- ✅ SPL Token 原生支持
- ✅ Gas 由 Facilitator 支付
- ✅ 交易确认快（~0.4秒）

**配置**:
```bash
PAYMENT_SCHEME=exact
# Solana 不需要 TOKEN_VERSION
```

**支持的网络**: solana, solana-devnet

---

## 网络配置

### EVM 网络

#### Base Sepolia (测试网)
```bash
NETWORK=base-sepolia
TOKEN_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e
PAYMENT_SCHEME=exact
```

#### Base Mainnet
```bash
NETWORK=base
TOKEN_ADDRESS=0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913
PAYMENT_SCHEME=exact
```

#### Ethereum Mainnet
```bash
NETWORK=ethereum
TOKEN_ADDRESS=0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48
PAYMENT_SCHEME=exact
```

#### Ethereum + DAI (EIP-2612)
```bash
NETWORK=ethereum
TOKEN_ADDRESS=0x6B175474E89094C44Da98b954EedeAC495271d0F
PAYMENT_SCHEME=exact-permit
```

### SVM 网络 (Solana)

#### Solana Devnet
```bash
NETWORK=solana-devnet
TOKEN_ADDRESS=4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU
PAYMENT_SCHEME=exact
```

#### Solana Mainnet
```bash
NETWORK=solana
TOKEN_ADDRESS=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
PAYMENT_SCHEME=exact
```

---

## 路由配置

### 全局路由保护

所有匹配 `/api/premium/*` 的路由都需要支付：

```typescript
app.use('/api/premium/*', paymentMiddleware);
```

### 特定路由配置

在 `payment-config.json` 中为不同路由设置不同价格：

```json
{
  "routes": {
    "/api/premium/weather": {
      "description": "Basic Weather Data",
      "amount": "1000000",           // 1 USDC
      "networks": ["base-sepolia"]
    },
    "/api/premium/forecast": {
      "description": "Extended Forecast",
      "amount": "5000000",           // 5 USDC
      "networks": ["base", "ethereum"]
    }
  }
}
```

### 多网络支持

同一路由可以接受多个网络的支付：

```json
{
  "routes": {
    "/api/premium/data": {
      "networks": ["base", "ethereum", "solana"],
      "schemes": ["exact", "exact-permit"]
    }
  }
}
```

---

## 金额计算

### 计算公式

```
配置金额 = 实际金额 × 10^decimals
```

### 常用代币

#### USDC / USDT (6 位小数)

| 实际金额 | 配置值 |
|---------|--------|
| 10 USDC | `10000000` |
| 5 USDC | `5000000` |
| 1 USDC | `1000000` |
| 0.1 USDC | `100000` |
| 0.01 USDC | `10000` |

#### DAI (18 位小数)

| 实际金额 | 配置值 |
|---------|--------|
| 1 DAI | `1000000000000000000` |
| 0.1 DAI | `100000000000000000` |
| 0.01 DAI | `10000000000000000` |

#### SOL (9 位小数)

| 实际金额 | 配置值 |
|---------|--------|
| 1 SOL | `1000000000` |
| 0.1 SOL | `100000000` |
| 0.01 SOL | `10000000` |

### 计算工具

```javascript
// JavaScript 计算示例
const decimals = 6;  // USDC
const amount = 1.5;  // 1.5 USDC
const atomicUnits = amount * Math.pow(10, decimals);
console.log(atomicUnits);  // 1500000
```

---

## 🔍 配置验证

### 启动日志检查

服务器启动时会显示配置信息：

```
📋 Payment Configuration:
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
🌐 Networks:
  ├─ base-sepolia (Base Sepolia Testnet)
  │  └─ USDC (exact)
  │     Address: 0x036CbD53842c5426634e7929541eC2318f3dCF7e
  │     Decimals: 6
```

### API 验证

```bash
# 查询配置
curl http://localhost:3001/api/payment-info

# 测试付费端点
curl http://localhost:3001/api/premium/weather
```

---

## 🆘 故障排查

### 配置加载失败

**症状**: 服务器启动失败，提示配置错误

**检查**:
1. `.env` 文件格式正确
2. `RECIPIENT_ADDRESS` 已设置
3. `payment-config.json` 格式有效

### 402 响应但没有 accepts

**症状**: 返回 402 但 `accepts` 为空

**检查**:
1. 网络是否启用 (`enabled: true`)
2. Token 是否启用 (`enabled: true`)
3. 日志中是否有警告

### 地址格式错误

**症状**: 提示地址无效

**检查**:
- EVM 地址: 必须是 `0x` 开头的 42 字符
- Solana 地址: 必须是 Base58 编码的 32-44 字符

---

## 📚 相关资源

- [主 README](../README.md) - 快速开始
- [env.example](../env.example) - 配置模板
- [payment-config.example.json](../payment-config.example.json) - 配置示例
- [Solana 支持指南](./SOLANA_GUIDE.md) - Solana 专题
- [x402 协议规范](../../../../../x402-specification.md) - 协议标准

