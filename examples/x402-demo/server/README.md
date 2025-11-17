# x402 Server Demo

基于 x402 协议的支付服务器示例，支持两种实现方式：简单版本和高级版本。

## 🚀 快速开始

### 推荐：从简单版本开始 ⭐

```bash
# 1. 配置环境变量
cp env.example .env
# 编辑 .env 文件，设置你的配置

# 2. 启动简单版本服务器
pnpm start:simple
```

**就这么简单！** 不需要复杂的配置文件。

## 🎯 实现版本

### 1. 简单版本 (推荐新手) ⭐

**文件**: `src/index-simple.ts`

**启动命令**:
```bash
pnpm start:simple    # 生产模式
pnpm dev:simple      # 开发模式（带热重载）
```

**特点**:
- ✅ 代码简单清晰 (~100行)
- ✅ 纯环境变量配置
- ✅ 易于理解和调试
- ✅ 符合x402核心设计理念
- ✅ 完整日志输出

**适用场景**:
- 单链单币支付需求
- 快速原型开发
- 学习x402协议
- 大多数生产环境

### 2. 高级版本 (功能完整)

**文件**: `src/index-basic.ts`

**启动命令**:
```bash
pnpm start       # 生产模式
pnpm dev         # 开发模式（带热重载）
```

**特点**:
- ✅ 支持多链多币配置
- ✅ JSON配置文件 + 环境变量
- ✅ 缓存和速率限制
- ✅ 详细的请求日志
- ✅ 路由级别配置
- ✅ 额外的管理端点

**适用场景**:
- 需要支持多个区块链网络
- 需要支持多种代币
- 需要缓存和性能优化
- 企业级生产部署

### 3. 生产版本 (可选)

**文件**: `src/index-production.ts`

**启动命令**:
```bash
pnpm start:production  # 生产模式
pnpm dev:production    # 开发模式
```

生产优化版本，包含额外的安全和性能特性。

## 📝 配置说明

### 简单版本配置

只需要在 `.env` 文件中设置以下变量：

```bash
# 基本配置
RECIPIENT_ADDRESS=0x你的收款地址
TOKEN_ADDRESS=0x036CbD53842c5426634e7929541eC2318f3dCF7e

# 可选配置
PAYMENT_AMOUNT=100000  # 0.1 USDC (6位小数)
FACILITATOR_URL=http://localhost:3000
```

### 高级版本配置

高级版本支持两种配置方式：

#### 方式1: 环境变量 (与简单版本相同)

#### 方式2: JSON配置文件 (推荐生产环境)

创建 `payment-config.json`:

```json
{
  "networks": {
    "base-sepolia": {
      "id": "base-sepolia",
      "tokens": [
        {
          "symbol": "USDC",
          "address": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
          "name": "USD Coin",
          "version": "2",
          "decimals": 6
        }
      ]
    }
  },
  "defaults": {
    "recipient": "0x你的收款地址",
    "amount": "100000",
    "paymentTimeout": 300,
    "mimeType": "application/json"
  }
}
```

## 📡 API端点

### 公共端点

#### 免费资源
```bash
GET /api/free
```
返回免费数据，不需要支付。

#### 支付配置信息 (高级版本)
```bash
GET /api/payment-info
```
返回当前支持的网络、代币和支付配置信息。

### 付费端点

#### 高级付费端点
```bash
GET /api/premium/weather
GET /weather
```

需要支付才能访问的资源端点。

所有付费端点都会返回 `402 Payment Required` 响应，包含支付要求信息。

## 🔄 完整流程

### 1. 客户端首次请求

```bash
curl http://localhost:3001/api/premium/weather
```

**响应**: 402 Payment Required

```json
{
  "x402Version": 1,
  "error": "X-PAYMENT header is required",
  "accepts": [
    {
      "scheme": "exact",
      "network": "base-sepolia",
      "maxAmountRequired": "100000",
      "asset": "0x036CbD53842c5426634e7929541eC2318f3dCF7e",
      "payTo": "0x你的收款地址",
      "extra": {
        "name": "USD Coin",
        "version": "2"
      }
    }
  ]
}
```

### 2. 客户端创建支付授权

客户端使用私钥对支付参数进行EIP-712签名。

### 3. 客户端发送支付请求

```bash
curl -H "X-PAYMENT: <base64编码的支付载荷>" \
     http://localhost:3001/api/premium/weather
```

### 4. 服务器验证并结算

- 调用Facilitator验证签名
- 执行区块链交易
- 返回资源数据

## 🛠️ 开发和测试

### 启动开发服务器

```bash
# 简单版本（推荐新手）
pnpm dev:simple

# 高级版本（完整功能）
pnpm dev

# 生产版本（优化性能）
pnpm dev:production
```

### API测试

#### 测试免费端点
```bash
curl http://localhost:3001/api/free
# 返回: {"message": "Free data", "data": {"weather": "sunny"}}
```

#### 测试付费端点（会返回402）
```bash
curl http://localhost:3001/api/premium/weather
# 返回: 402 Payment Required + 支付要求JSON
```

#### 测试配置信息（高级版本）
```bash
curl http://localhost:3001/api/payment-info
# 返回: 支持的网络和代币配置
```

### 完整支付流程测试

1. **启动服务栈**:
   ```bash
   # 终端1: Facilitator
   cd ../facilitator && pnpm dev

   # 终端2: Server
   cd ../server && pnpm dev:simple

   # 终端3: Client
   cd ../client && pnpm dev
   ```

2. **观察日志**: 每个组件都会显示详细的请求和支付处理日志

## 📚 相关文档

- [x402协议规范](../../../specs/x402-specification.md)
- [Base Sepolia支付流程](../../../docs/x402-base-sepolia-payment-flow-guide.md)
- [配置指南](./docs/CONFIGURATION_GUIDE.md)
- [日志指南](./LOGGING_GUIDE.md)

## 💡 最佳实践

### 1. 版本选择指南

#### 新手推荐：从简单版本开始 ⭐
```bash
pnpm start:simple
```
**理由**:
- 代码简洁，容易理解
- 配置简单，无需复杂设置
- 日志清晰，调试友好
- 符合x402核心设计理念

#### 生产环境：使用高级版本 🚀
```bash
pnpm start  # 使用JSON配置
```
**理由**:
- 支持多链多币配置
- 内置缓存和性能优化
- 详细的监控和日志
- 企业级功能支持

### 2. 开发流程

1. **理解x402流程**:
   - 客户端请求 → 服务器返回402 → 客户端签名 → 服务器验证 → 返回数据

2. **从小到大开发**:
   - 先用简单版本验证核心流程
   - 确认支付逻辑正确后升级到高级版本
   - 最后部署生产版本

3. **配置管理**:
   - 开发环境：环境变量
   - 生产环境：JSON配置文件
   - 敏感信息：使用环境变量

### 3. 性能优化

#### 高级版本特性
- **缓存**: 减少重复验证开销
- **速率限制**: 防止滥用
- **并发处理**: 支持多请求并行
- **详细日志**: 便于监控和调试

## ⚠️ 故障排除

### 配置问题

#### Q: 环境变量不生效？
**检查**:
```bash
# 确认.env文件存在
ls -la .env

# 检查变量值
echo $RECIPIENT_ADDRESS
```

#### Q: JSON配置文件无效？
**验证**:
```bash
# 检查JSON语法
cat payment-config.json | jq .

# 查看加载日志
pnpm start  # 观察启动日志
```

### 网络问题

#### Q: 无法连接Facilitator？
**解决方案**:
```bash
# 检查Facilitator是否运行
curl http://localhost:3000/health

# 确认URL配置
echo $FACILITATOR_URL
```

#### Q: 支付超时？
**调整配置**:
```bash
# 增加超时时间
PAYMENT_TIMEOUT=600  # 10分钟
```

### 支付问题

#### Q: 总是返回402？
**检查**:
- Facilitator服务是否正常运行
- 私钥是否有足够的测试代币
- 合约地址是否正确

#### Q: 签名验证失败？
**调试**:
- 检查网络配置是否匹配
- 验证token合约信息
- 查看详细错误日志

### 版本选择问题

#### Q: 简单版本 vs 高级版本？
**简单版本适合**:
- 学习和原型开发
- 单链单币应用
- 小型项目

**高级版本适合**:
- 多链多币需求
- 高并发场景
- 生产环境部署
- 需要监控和日志

#### Q: 如何从简单版本迁移到高级版本？
1. 保持相同的环境变量
2. 添加JSON配置文件
3. 测试所有端点功能
4. 逐步启用高级特性

## 🔗 相关链接

### 📖 核心文档
- [x402协议规范](../../../specs/x402-specification.md) - 完整的协议规范
- [Base Sepolia支付流程](../../../docs/x402-base-sepolia-payment-flow-guide.md) - EVM支付详解
- [FinAI架构总览](../../../docs/ARCHITECTURE_REVIEW.md) - 系统架构设计

### 🏗️ 组件文档
- [FinAI Client Demo](../client/README.md) - 客户端使用指南
- [FinAI Facilitator](../facilitator/README.md) - 支付处理服务
- [主项目概览](../../../README.md) - 项目总览

### 🔧 配置和部署
- [配置指南](./docs/CONFIGURATION_GUIDE.md) - 详细配置说明
- [日志指南](./LOGGING_GUIDE.md) - 日志和监控
- [多网络配置](./docs/MULTI_NETWORK_RECIPIENT.md) - 高级网络配置

### 🌐 区块链资源
- [Base Sepolia浏览器](https://sepolia.basescan.org) - EVM交易查询
- [Base Sepolia水龙头](https://sepoliafaucet.com) - 获取测试ETH
- [Base文档](https://docs.base.org) - Base网络文档

---

## 🎯 总结

**选择适合你的版本，从简单开始，逐步扩展功能。**

- **新手入门** → 简单版本 `pnpm start:simple`
- **功能完整** → 高级版本 `pnpm start`
- **生产就绪** → 生产版本 `pnpm start:production`

x402的设计理念是**简单而强大**，从简单版本开始理解核心概念，然后根据需要扩展到高级功能。🚀
