# 多网络收款地址配置指南

## 📌 为什么需要网络级收款地址？

不同区块链使用不同的地址格式：

- **EVM 链** (Ethereum, Base, BSC, Polygon, etc.)
  - 格式: `0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb`
  - 长度: 42 字符 (0x + 40 hex)
  - 标准: EIP-55 (checksummed)

- **SVM 链** (Solana)
  - 格式: `7XSY3MrNHYLrS5K8BvT9fVJkMUbNcP9vXM8LnJ8fNZ9K`
  - 长度: 32-44 字符 (base58)
  - 标准: Ed25519 公钥

因此，**同时支持 EVM 和 Solana 时，必须为不同网络配置不同的收款地址**！

---

## 🎯 收款地址配置优先级

```
路由收款地址 > 网络收款地址 > 默认收款地址
```

### 1. 默认收款地址 (最低优先级)

所有网络、所有路由的后备收款地址。

### 2. 网络收款地址 (中等优先级) ⭐ NEW

为特定网络配置专属收款地址，覆盖默认地址。

**使用场景**:
- ✅ EVM 和 Solana 使用不同地址
- ✅ 不同链的资金分离管理
- ✅ 测试网和主网使用不同地址

### 3. 路由收款地址 (最高优先级)

为特定 API 路由配置专属收款地址。

**使用场景**:
- ✅ 不同 API 收款到不同地址
- ✅ 收入分成和核算

---

## ⚙️ 配置方法

### 简单模式 (单链单币 - 使用 .env)

```bash
# 简单模式下只需配置一个收款地址
NETWORK=base-sepolia
RECIPIENT_ADDRESS=0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb

# 或者 Solana
NETWORK=solana-devnet
RECIPIENT_ADDRESS=7XSY3MrNHYLrS5K8BvT9fVJkMUbNcP9vXM8LnJ8fNZ9K
```

### 高级模式 (多链多币 - 使用 payment-config.json)

#### 方式 1: 仅使用默认收款地址 (单一地址)

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "name": "Base Sepolia",
      "enabled": true,
      "tokens": [...]
    }
  ],
  "defaults": {
    "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb"
  }
}
```

**限制**: 所有网络使用同一地址（仅适用于单一网络类型，如纯 EVM）

#### 方式 2: 网络级收款地址 ⭐ 推荐

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "name": "Base Sepolia",
      "enabled": true,
      "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
      "tokens": [...]
    },
    {
      "id": "ethereum",
      "name": "Ethereum",
      "enabled": true,
      "recipient": "0x742d35Cc6634C0532925a3b844Bc9e7595f0bEb",
      "tokens": [...]
    },
    {
      "id": "solana",
      "name": "Solana",
      "enabled": true,
      "recipient": "7XSY3MrNHYLrS5K8BvT9fVJkMUbNcP9vXM8LnJ8fNZ9K",
      "tokens": [...]
    }
  ],
  "defaults": {
    "recipient": "0x默认地址",
    "amount": "1000000"
  }
}
```

**优势**:
- ✅ EVM 和 SVM 使用各自的地址
- ✅ 不同链可以配置不同地址
- ✅ 资金隔离和分类管理

#### 方式 3: 路由级收款地址 (最灵活)

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "recipient": "0xEVM_默认地址",
      "tokens": [...]
    },
    {
      "id": "solana",
      "recipient": "Solana_默认地址",
      "tokens": [...]
    }
  ],
  "routes": {
    "/api/premium/weather": {
      "description": "Weather API",
      "amount": "1000000",
      "recipient": "0x天气API专用地址"
    },
    "/api/premium/ai": {
      "description": "AI API",
      "amount": "5000000",
      "recipient": "0xAI_API专用地址"
    }
  },
  "defaults": {
    "recipient": "0x全局默认地址"
  }
}
```

**优势**:
- ✅ 每个 API 可以有独立收款地址
- ✅ 方便收入核算和分成
- ✅ 支持多方合作场景

---

## 🔍 配置逻辑详解

### 示例 1: EVM + Solana 混合配置

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "recipient": "0x111...EVM地址",
      "tokens": [...]
    },
    {
      "id": "solana-devnet",
      "recipient": "222...Solana地址",
      "tokens": [...]
    }
  ],
  "routes": {
    "/api/premium/*": {
      "amount": "1000000"
      // 不配置 recipient，使用网络级地址
    }
  },
  "defaults": {
    "recipient": "0x333...默认EVM地址"
  }
}
```

**结果**:
- Base Sepolia 请求 → 收款到 `0x111...`
- Solana Devnet 请求 → 收款到 `222...`
- 如果网络没配置 recipient → 收款到 `0x333...`

### 示例 2: 多 API 不同收款地址

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "recipient": "0xAAA...网络默认",
      "tokens": [...]
    }
  ],
  "routes": {
    "/api/weather": {
      "recipient": "0xBBB...天气API",
      "amount": "1000000"
    },
    "/api/ai": {
      "recipient": "0xCCC...AI_API",
      "amount": "5000000"
    },
    "/api/data": {
      "amount": "500000"
      // 不配置 recipient，使用网络级
    }
  }
}
```

**结果**:
- `/api/weather` → `0xBBB...`
- `/api/ai` → `0xCCC...`
- `/api/data` → `0xAAA...` (网络级)

---

## ✅ 最佳实践

### 1. 简单场景 (单一网络类型)

**只用 EVM 或只用 Solana**:

```json
{
  "networks": [...],
  "defaults": {
    "recipient": "0x你的地址"  // 所有网络共用
  }
}
```

### 2. 多链场景 (EVM + Solana) ⭐ 推荐

**为每个网络类型配置独立地址**:

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "recipient": "0xEVM_地址",
      ...
    },
    {
      "id": "solana",
      "recipient": "Solana_地址",
      ...
    }
  ],
  "defaults": {
    "recipient": "0x后备地址"
  }
}
```

### 3. 多方合作场景

**不同 API 收款到不同地址**:

```json
{
  "routes": {
    "/api/partner-a/*": {
      "recipient": "0xPartnerA_地址"
    },
    "/api/partner-b/*": {
      "recipient": "0xPartnerB_地址"
    }
  }
}
```

---

## 🚨 常见错误

### ❌ 错误 1: Solana 网络使用 EVM 地址

```json
{
  "networks": [
    {
      "id": "solana",
      "recipient": "0x742d35Cc..." // ❌ 错误！Solana 不支持 0x 地址
    }
  ]
}
```

**结果**: 支付验证失败，用户无法完成支付

**正确做法**:
```json
{
  "id": "solana",
  "recipient": "7XSY3MrNHYLrS5K8BvT9fVJkMUbNcP9vXM8LnJ8fNZ9K" // ✅ 正确
}
```

### ❌ 错误 2: 没有配置任何收款地址

```json
{
  "networks": [...],
  "defaults": {
    // ❌ 缺少 recipient
  }
}
```

**结果**: Server 启动失败或支付请求返回错误

**正确做法**: 至少配置 `defaults.recipient` 或每个网络的 `recipient`

### ❌ 错误 3: 混用测试网和主网地址

```json
{
  "networks": [
    {
      "id": "base-sepolia",  // 测试网
      "recipient": "0x主网钱包"  // ❌ 应该用测试网钱包
    }
  ]
}
```

**风险**: 测试网支付到主网地址可能导致资金丢失

---

## 🧪 验证配置

### 启动 Server 检查日志

```bash
npm start
```

**正常输出**:
```
✅ Loaded payment config from: payment-config.json
✅ Loaded 3 networks, 2 routes

⚙️  Networks:
  ├─ base-sepolia (enabled)
  │  ├─ Recipient: 0x742d35Cc...
  │  └─ Tokens: USDC (exact)
  ├─ solana (enabled)
  │  ├─ Recipient: 7XSY3MrNH...
  │  └─ Tokens: USDC (exact)

⚙️  Defaults:
  ├─ Recipient: 0x默认地址
  └─ Amount: 1000000
```

### 测试支付请求

```bash
curl http://localhost:3001/api/premium/weather
```

**检查 402 响应**:
```json
{
  "x402Version": 1,
  "error": "X-PAYMENT header is required",
  "accepts": [
    {
      "scheme": "exact",
      "network": "base-sepolia",
      "payTo": "0x742d35Cc...",  // ✅ 确认收款地址正确
      "asset": "0x036CbD...",
      "maxAmountRequired": "1000000"
    }
  ]
}
```

---

## 📚 相关文档

- [配置指南](./CONFIGURATION_GUIDE.md) - 完整配置说明
- [Solana 支持指南](./SOLANA_GUIDE.md) - Solana 特殊配置
- [README](../README.md) - 快速开始指南

---

## 💡 总结

### 关键点

1. **不同网络类型必须使用不同地址格式**
   - EVM: `0x...` (42 字符)
   - Solana: base58 (32-44 字符)

2. **收款地址优先级**
   ```
   路由级 > 网络级 > 默认级
   ```

3. **推荐配置**
   - 单链: 使用 `defaults.recipient`
   - 多链: 使用网络级 `recipient`
   - 多方合作: 使用路由级 `recipient`

### 快速开始

```json
{
  "networks": [
    {
      "id": "base-sepolia",
      "recipient": "0x你的EVM地址",
      "enabled": true,
      "tokens": [...]
    },
    {
      "id": "solana",
      "recipient": "你的Solana地址",
      "enabled": true,
      "tokens": [...]
    }
  ],
  "defaults": {
    "recipient": "0x默认地址",
    "amount": "1000000"
  }
}
```

**完成！现在你的 server 可以同时支持 EVM 和 Solana 收款了！** 🎉

