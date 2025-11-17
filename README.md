# FinAI - Universal Payment Protocol

[![npm version](https://badge.fury.io/js/%40finai%2Fcore.svg)](https://badge.fury.io/js/%40finai%2Fcore)
[![License: Apache 2.0](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)

> "1 line of code to accept digital dollars. No fee, 2 second settlement, $0.001 minimum payment."

FinAI is a universal payment protocol supporting EVM-compatible chains and Solana, implementing the x402 payment standard with enhanced features like ERC-2612/ERC-3009 permit support.

## ✨ Features

- 🚀 **Universal Chain Support** - Ethereum, BSC, Polygon, Arbitrum, Solana, and more
- 💰 **Advanced Payment Schemes** - exact, exact-permit with gasless transactions
- 🔒 **Enterprise Security** - Permit-based authorization, encrypted keys, audit trails
- ⚡ **High Performance** - Connection pooling, caching, async processing
- 🛡️ **Production Ready** - Health monitoring, error recovery, comprehensive logging
- 📚 **Developer Friendly** - TypeScript first, comprehensive docs, rich examples

## 🏗️ Architecture

```bash
FinAI/
├── packages/
│   ├── core/           # Protocol core & types
│   ├── chains/         # Blockchain abstractions
│   ├── schemes/        # Payment schemes
│   ├── client/         # Client SDK
│   ├── server/         # Server middleware
│   └── facilitator/    # Payment facilitator
├── examples/           # Example applications
├── docs/              # Documentation
└── tests/             # Test suites
```

## 🚀 Quick Start

### Installation

```bash
# Install all packages
pnpm install

# Build all packages
pnpm run build

# Run tests
pnpm run test
```

### Basic Usage

#### Client - Make Payments

```typescript
import { PaymentClient } from '@finai/client';
import { TokenManager } from '@finai/schemes';
import { PaymentSchemeRegistry } from '@finai/schemes';

const client = new PaymentClient({
  signer: yourWalletSigner,
  tokenManager: new TokenManager(),
  schemeRegistry: new PaymentSchemeRegistry(),
});

// Make a payment request
const result = await client.request({
  serverUrl: 'https://api.example.com',
  resource: '/premium-data',
});

console.log(result.data); // Access the premium data
```

#### Server - Accept Payments

```typescript
import express from 'express';
import { createPaymentMiddleware } from '@finai/server/express';

const app = express();
const middleware = createPaymentMiddleware({
  facilitatorUrl: 'http://localhost:3000',
  supportedNetworks: ['ethereum', 'bsc'],
});

// Protect your API routes
app.use('/api/premium', middleware.paymentRoute({
  asset: '0xA0b86a33E6441e88C5F2712C3E9b74F5c4d6E3E5', // USDC
  amount: '1000000', // $1.00
  recipient: '0xYourWalletAddress',
  description: 'Premium API access',
}));

app.get('/api/premium/data', (req, res) => {
  res.json({ data: 'Your premium content here' });
});
```

#### Facilitator - Process Payments

```typescript
import { FacilitatorService, createFacilitatorServer } from '@finai/facilitator';
import { PaymentSchemeRegistry } from '@finai/schemes';

const facilitator = new FacilitatorService({
  supportedNetworks: ['ethereum', 'bsc'],
  supportedSchemes: ['exact', 'exact-permit'],
  networks: [
    { name: 'ethereum', chainId: 1, rpcUrl: 'https://eth-mainnet.g.alchemy.com/v2/YOUR_API_KEY' },
    { name: 'bsc', chainId: 56, rpcUrl: 'https://bsc-dataseed.binance.org/' }
  ],
  // ... other config
}, new PaymentSchemeRegistry());

// Start facilitator server
await createFacilitatorServer(facilitator, {
  port: 3000,
  host: 'localhost'
});
```

## 📚 Documentation

- **[Getting Started](./docs/getting-started.md)** - Quick start guide
- **[API Reference](./docs/api/)** - Complete API documentation
- **[Examples](./examples/)** - Working example applications
- **[Best Practices](./docs/best-practices.md)** - Production deployment guide

## 🧪 Testing

```bash
# Run all tests
pnpm run test

# Run tests with coverage
pnpm run test:coverage

# Run specific test suite
pnpm run test -- packages/core

# Run integration tests
pnpm run test -- tests/integration
```

## 🔧 Development

### Prerequisites

- Node.js >= 18.0.0
- pnpm >= 10.7.0
- TypeScript >= 5.7.0

### Development Setup

```bash
# Clone the repository
git clone https://github.com/finai/finai.git
cd finai

# Install dependencies
pnpm install

# Build all packages
pnpm run build

# Start development mode
pnpm run dev
```

### Project Structure

```bash
packages/
├── core/              # Protocol core implementation
│   ├── src/
│   │   ├── constants.ts      # Protocol constants
│   │   ├── types/            # TypeScript type definitions
│   │   │   ├── protocol.ts   # x402 protocol types
│   │   │   ├── chains.ts     # Chain abstractions
│   │   │   ├── schemes.ts    # Payment schemes
│   │   │   └── errors.ts     # Error handling
│   │   ├── config/           # Configuration system
│   │   └── utils/            # Utility functions
│   └── package.json
├── chains/            # Blockchain client implementations
│   ├── src/
│   │   ├── evm/              # EVM chain support
│   │   ├── svm/              # Solana support
│   │   └── pool.ts           # Connection pooling
│   └── package.json
├── schemes/           # Payment scheme implementations
│   ├── src/
│   │   ├── tokens/           # Token management
│   │   ├── exact/            # Exact payment schemes
│   │   └── registry.ts       # Scheme registry
│   └── package.json
├── client/            # Client SDK
│   ├── src/
│   │   └── client.ts         # Payment client
│   └── package.json
├── server/            # Server middleware
│   ├── src/
│   │   ├── middleware.ts     # Core middleware
│   │   ├── express/          # Express integration
│   │   └── types.ts          # Server types
│   └── package.json
└── facilitator/       # Payment facilitator
    ├── src/
    │   ├── facilitator.ts    # Facilitator service
    │   ├── server.ts         # HTTP server
    │   └── types.ts          # Facilitator types
    └── package.json
```

## 🤝 Contributing

We welcome contributions! Please see our [Contributing Guide](https://github.com/finai/finai/blob/main/CONTRIBUTING.md) for details.

### Development Workflow

1. Fork the repository
2. Create a feature branch: `git checkout -b feature/your-feature`
3. Make your changes and add tests
4. Run the test suite: `pnpm run test`
5. Submit a pull request

### Code Quality

- **TypeScript**: Strict type checking enabled
- **ESLint**: Code linting with Prettier integration
- **Tests**: Comprehensive test coverage required
- **Documentation**: All public APIs must be documented

## 📄 License

Licensed under the [Apache License 2.0](./LICENSE).

## 🙏 Acknowledgments

- Based on the [x402 payment protocol](https://github.com/coinbase/x402)
- Inspired by [Coinbase](https://www.coinbase.com/) and the broader Web3 community
- Built with [Viem](https://viem.sh/), [Vitest](https://vitest.dev/), and [TypeScript](https://www.typescriptlang.org/)

## 📞 Support

- **Issues**: [GitHub Issues](https://github.com/finai/finai/issues)
- **Discussions**: [GitHub Discussions](https://github.com/finai/finai/discussions)
- **Documentation**: [docs.finai.org](https://docs.finai.org)

---

**FinAI** - Revolutionizing payments on the internet, one transaction at a time.
