# Solana (SVM) 支付指南

> Solana 区块链和 SPL Token 的 x402 支付配置指南

---

## 🌟 Solana 特点

- ⚡ **超快速度**: 交易确认 ~0.4 秒
- 💰 **低成本**: Gas 费用极低
- 🔄 **原生支持**: SPL Token 标准完整支持
- ✅ **统一配置**: 与 EVM 链配置方式一致

---

## 🚀 快速配置

### Solana Devnet (测试网)

```bash
# .env
SIMPLE_MODE=true
NETWORK=solana-devnet
TOKEN_ADDRESS=4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU
PAYMENT_SCHEME=exact
RECIPIENT_ADDRESS=你的Solana钱包地址
PAYMENT_AMOUNT=1000000
TOKEN_NAME=USD Coin
TOKEN_SYMBOL=USDC
TOKEN_DECIMALS=6
```

### Solana Mainnet

```bash
# .env
SIMPLE_MODE=true
NETWORK=solana
TOKEN_ADDRESS=EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v
PAYMENT_SCHEME=exact
RECIPIENT_ADDRESS=你的Solana钱包地址
PAYMENT_AMOUNT=1000000
TOKEN_NAME=USD Coin
TOKEN_SYMBOL=USDC
TOKEN_DECIMALS=6
```

---

## 📋 常用 SPL Token

### Solana Devnet

| Token | 地址 | 小数位 |
|-------|------|--------|
| USDC | `4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU` | 6 |
| Wrapped SOL | `So11111111111111111111111111111111111111112` | 9 |

### Solana Mainnet

| Token | 地址 | 小数位 |
|-------|------|--------|
| USDC | `EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v` | 6 |
| USDT | `Es9vMFrzaCERmJfrF4H2FYD4KCoNkY11McCe8BenwNYB` | 6 |
| Wrapped SOL | `So11111111111111111111111111111111111111112` | 9 |

---

## 💰 金额配置

### SPL USDC (6 位小数)
```bash
PAYMENT_AMOUNT=1000000   # 1 USDC
PAYMENT_AMOUNT=100000    # 0.1 USDC
PAYMENT_AMOUNT=10000     # 0.01 USDC
```

### SOL (9 位小数)
```bash
PAYMENT_AMOUNT=1000000000  # 1 SOL
PAYMENT_AMOUNT=100000000   # 0.1 SOL
PAYMENT_AMOUNT=10000000    # 0.01 SOL
```

---

## 🔧 高级配置

### EVM + SVM 多链配置

```json
// payment-config.json
{
  "networks": [
    {
      "id": "base",
      "enabled": true,
      "tokens": [{
        "address": "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913",
        "symbol": "USDC",
        "decimals": 6,
        "scheme": "exact"
      }]
    },
    {
      "id": "solana",
      "enabled": true,
      "tokens": [{
        "address": "EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v",
        "symbol": "USDC",
        "decimals": 6,
        "scheme": "exact"
      }]
    }
  ]
}
```

---

## 🧪 测试

### 获取测试 SOL

Solana Devnet 水龙头:
```bash
solana airdrop 1 你的地址 --url devnet
```

或访问: https://faucet.solana.com/

### 测试付费端点

```bash
curl http://localhost:3001/api/premium/weather
```

预期返回：
```json
{
  "x402Version": 1,
  "accepts": [{
    "scheme": "exact",
    "network": "solana-devnet",
    "asset": "4zMMC9srt5Ri5X14GAgXhaHii3GnPAEERYPJgZJDncDU"
  }]
}
```

---

## 📊 EVM vs SVM 对比

| 特性 | EVM | SVM (Solana) |
|------|-----|--------------|
| 确认时间 | ~12 秒 | ~0.4 秒 ⚡ |
| Gas 费 | 较高 | 极低 💰 |
| 代币标准 | ERC-20 | SPL Token |
| 地址格式 | 0x... (42字符) | Base58 (32-44字符) |

---

## 🆘 常见问题

### Q: Solana 支持哪些方案？
A: 只支持 `exact` scheme（SPL TransferChecked）

### Q: Gas 费谁支付？
A: Facilitator 作为 fee payer 支付

### Q: 如何在 EVM 和 SVM 间切换？
A: 只需修改 `NETWORK` 和 `TOKEN_ADDRESS`

---

## 📚 相关资源

- [Solana 官方文档](https://docs.solana.com/)
- [SPL Token 文档](https://spl.solana.com/token)
- [x402 规范 - SVM](../../../../../x402-specification.md#62-exact-scheme-svm-overview)

