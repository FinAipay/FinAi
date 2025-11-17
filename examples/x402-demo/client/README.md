# FinAI x402 Client Demo

🚀 Complete x402 protocol client demonstration with automated payment processing and multi-chain payment schemes.

## 📋 Table of Contents

- [Features](#features)
- [Quick Start](#quick-start)
- [Configuration](#configuration)
- [Usage Examples](#usage-examples)
- [Payment Flow](#payment-flow)
- [Test Scenarios](#test-scenarios)
- [Troubleshooting](#troubleshooting)
- [API Documentation](#api-documentation)

## ✨ Features

### 🔄 Automated Payment Processing

- ✅ **Auto-detect** 402 Payment Required responses
- ✅ **Auto-parse** server payment requirements
- ✅ **Auto-select** appropriate payment schemes
- ✅ **Auto-create** EIP-712 signatures
- ✅ **Auto-retry** requests with payment headers
- ✅ **Auto-return** transaction hashes and data

### 🌐 Multi-Chain Support

| Chain Type | Network | Payment Standard | Status | Description |
|------------|---------|------------------|--------|-------------|
| EVM | Base Sepolia | EIP-3009 | ✅ | Primary test network |
| EVM | Other EVM networks | EIP-2612 | 🔄 | Configurable support |
| SVM | Solana Devnet | SPL Token | 🔄 | Configurable support |

### 💎 Payment Schemes

Current demo primarily demonstrates EVM chain payments:

1. **Exact Scheme (EIP-3009)** - USDC authorized transfers on Base Sepolia (main demo)
2. **Exact Permit Scheme (EIP-2612)** - Permit signature scheme for other EVM networks
3. **Exact Scheme (SVM)** - Solana SPL token transfers (configurable support)

## 🚀 Quick Start

### 1️⃣ Install Dependencies

```bash
# Ensure you're in the project root directory (FinAI/)
pnpm install
```

### 2️⃣ Configure Environment Variables

```bash
# Navigate to client directory
cd examples/x402-demo/client

# Copy configuration file
cp .env.example .env

# Edit .env file and set your private key
code .env  # or use other editors like nano/vim
```

**Important:** Set `PRIVATE_KEY` to your test wallet private key (must have Base Sepolia testnet ETH and USDC)

### 3️⃣ Get Test Tokens

#### Base Sepolia (EVM)
1. **Get test ETH**: Visit [Base Sepolia Faucet](https://sepoliafaucet.com/) or [Coinbase Faucet](https://www.coinbase.com/faucets/base-sepolia-faucet)
2. **Exchange USDC**: Use [Uniswap Sepolia](https://app.uniswap.org/) interface to exchange for USDC tokens
3. **Verify balance**: Use [Base Sepolia Explorer](https://sepolia.basescan.org/) to check account balance

#### Solana Devnet (SVM) - If testing SVM chains
1. **Get test SOL**: Visit [Solana Faucet](https://faucet.solana.com/) and enter your wallet address
2. **Verify balance**: Use [Solana Explorer](https://explorer.solana.com/) to check Devnet network balance

### 4️⃣ Start Servers and Services (if not already running)

#### Terminal 1 - Facilitator (Payment Processing Service)
```bash
# Start Facilitator in a new terminal
cd examples/x402-demo/facilitator
pnpm dev
```

#### Terminal 2 - Server (Premium API Server)
```bash
# Start server in a new terminal
cd examples/x402-demo/server
pnpm dev
```

### 5️⃣ Run Client

```bash
# Return to client directory
cd examples/x402-demo/client

# Run all test scenarios (recommended)
pnpm dev

# Run specific test scenarios
DEMO_MODE=0 pnpm dev  # Free resources only
DEMO_MODE=1 pnpm dev  # Premium weather API only
```

> **💡 Tip**: `pnpm dev` uses watch mode, automatically restarts on code changes for easy development

## ⚙️ Configuration

### 🔑 Required Configuration

| Variable | Description | Example | Importance |
|----------|-------------|---------|------------|
| `PRIVATE_KEY` | Test wallet private key (0x prefix) | `0x1234abcd...` | ⭐⭐⭐ |
| `SERVER_URL` | x402 server address | `http://localhost:3001` | ⭐⭐⭐ |

### ⚙️ Optional Configuration

| Variable | Description | Default | Purpose |
|----------|-------------|---------|---------|
| `DEMO_MODE` | Demo mode | `all` | Controls which test scenarios to run |
| `REQUEST_TIMEOUT` | Request timeout (ms) | `30000` | Prevents request hanging |
| `RETRY_MAX_ATTEMPTS` | Max retry attempts | `3` | Handles temporary network errors |
| `RETRY_BASE_DELAY` | Base retry delay (ms) | `1000` | Retry interval time |
| `DEFAULT_NETWORK` | Default blockchain network | `base-sepolia` | Payment network selection |

#### DEMO_MODE Options
- `all` - Run all test scenarios (recommended)
- `0` - Free resources test only
- `1` - Premium weather API test only

## 📖 Usage Examples

### 🚀 Basic Usage

```typescript
import { PaymentClient } from '@finai/client';
import { createSigner } from '@finai/chains';
import { PaymentSchemeRegistry, ExactEVMScheme } from '@finai/schemes';

// 1. Create signer
const signer = await createSigner('base-sepolia', process.env.PRIVATE_KEY!);

// 2. Create scheme registry and register payment schemes
const schemeRegistry = new PaymentSchemeRegistry();
schemeRegistry.registerScheme(new ExactEVMScheme()); // Supports EIP-3009

// 3. Create payment client
const client = new PaymentClient({
  signer,
  schemeRegistry,
});

// 4. Make request - automatically handles payment flow!
const response = await client.request({
  serverUrl: 'http://localhost:3001',
  resource: '/weather',
  method: 'GET',
});

// 5. Handle response
if (response.success) {
  console.log('✅ Payment successful!');
  console.log('📊 Weather data:', response.data);
  console.log('🔗 Transaction hash:', response.txHash);
  console.log('🌐 View on blockchain explorer:', `https://sepolia.basescan.org/tx/${response.txHash}`);
} else {
  console.error('❌ Request failed:', response.error);
}
```

### ⚡ Advanced Usage

#### Custom Configured Client

```typescript
const client = new PaymentClient({
  signer,
  schemeRegistry,
  timeout: 60000,        // 60 second timeout
  retry: {
    maxAttempts: 5,      // Max 5 retry attempts
    baseDelay: 2000,     // 2 second base delay
  },
});
```

#### Request with Custom Headers

```typescript
const response = await client.request({
  serverUrl: 'http://localhost:3001',
  resource: '/api/premium/forecast/london/7',
  method: 'GET',
  headers: {
    'X-API-Key': 'your-api-key',
    'Authorization': 'Bearer token',
    'X-Client-Version': '1.0.0',
  },
});
```

#### POST Request Example

```typescript
const response = await client.request({
  serverUrl: 'http://localhost:3001',
  resource: '/api/premium/analyze',
  method: 'POST',
  headers: {
    'Content-Type': 'application/json',
  },
  body: {
    city: 'Tokyo',
    days: 5,
    includeHistorical: true,
  },
});

// Response contains analysis results and payment information
if (response.success) {
  console.log('📈 Analysis results:', response.data.analysis);
  console.log('💰 Payment amount:', response.data.paymentAmount);
}
```

#### Request with Pre-provided Payment Requirements

```typescript
// For known payment requirements, can specify in advance for better performance
const response = await client.request({
  serverUrl: 'http://localhost:3001',
  resource: '/api/premium/custom-endpoint',
  method: 'GET',
  requirements: {
    scheme: 'exact',
    network: 'base-sepolia',
    asset: '0x036CbD53842c5426634e7929541eC2318f3dCF7e', // USDC contract
    maxAmountRequired: '1000000', // 1 USDC (6 decimals)
    maxTimeoutSeconds: 300,
    payTo: '0x...', // recipient address
  },
});
```

## 🔄 Payment Flow

The client automatically handles the following flow:

```
1. Initiate request
   ↓
2. Receive 402 response?
   ├─ No → Return data (free resource)
   └─ Yes → Continue
       ↓
3. Parse payment requirements
   - scheme: "exact"
   - network: "base-sepolia"
   - amount: "10000"
   - asset: USDC contract address
   - extra: { name, version }
   ↓
4. Create payment signature
   - Generate random nonce
   - Set time window
   - EIP-712 signature
   ↓
5. Construct PaymentPayload
   - x402Version: 1
   - scheme, network
   - authorization + signature
   ↓
6. Base64 encoding
   ↓
7. Attach X-PAYMENT header
   ↓
8. Resend request
   ↓
9. Server verification and settlement
   ↓
10. Return data + transaction hash
```

## 🧪 Test Scenarios

Demo provides comprehensive test scenarios covering both free and premium resources:

### 📋 Available Test Scenarios

#### Test 0: Free Resources Test
```bash
DEMO_MODE=0 pnpm dev
```

- **🎯 Endpoint**: `GET /api/free`
- **💰 Cost**: Completely free
- **📝 Purpose**: Verify API connection and no-payment flow
- **⏱️ Expected Result**: Direct return of status information, no transaction hash

#### Test 1: Premium Weather API
```bash
DEMO_MODE=1 pnpm dev
```

- **🎯 Endpoint**: `GET /weather`
- **💰 Cost**: Dynamic pricing (typically 0.001 USDC)
- **📝 Purpose**: Test complete EVM payment flow
- **🔗 Blockchain**: Base Sepolia + USDC (EIP-3009)
- **⏱️ Expected Result**: Return weather data + transaction hash

### 🚀 Run All Tests

```bash
# Recommended: Run complete test suite
DEMO_MODE=all pnpm dev
```

**Execution Flow**:
1. **Test 0**: Verify free API works normally
2. **Test 1**: Execute EVM chain payment and verify results

> **💡 Tip**: Complete test suite demonstrates all x402 protocol features, including seamless integration of free and premium resources

## 🔍 Troubleshooting

### 🚨 Common Issues & Solutions

#### 1. Invalid Private Key Error

```
❌ Error: Invalid private key
❌ Error: Private key must be 32 bytes
```

**🔧 Solutions:**
1. ✅ Check `PRIVATE_KEY` format in `.env` file
2. ✅ Ensure private key starts with `0x` (EVM) or is base58 format (SVM)
3. ✅ EVM private key should be 66 characters (including 0x), SVM keys are typically 44 characters
4. ✅ Remove any extra spaces or line breaks

#### 2. Insufficient Funds Error

```
❌ Error: insufficient_funds
❌ Error: Not enough ETH for gas
❌ Error: ERC20: transfer amount exceeds balance
```

**🔧 Solutions:**
1. ✅ **Get ETH**: Visit [Base Sepolia Faucet](https://sepoliafaucet.com/) to get test ETH
2. ✅ **Get USDC**: Use [Uniswap](https://app.uniswap.org/) to exchange for USDC tokens
3. ✅ **Check Balance**: Use [Base Scan](https://sepolia.basescan.org/) to verify account balance
4. ✅ **Wait for Confirmation**: Ensure faucet transactions are confirmed

#### 3. Server Connection Error

```
❌ Error: NETWORK_UNAVAILABLE
❌ Error: ECONNREFUSED
❌ Error: connect ETIMEDOUT
```

**🔧 Solutions:**
1. ✅ **Start Services**: Ensure both Facilitator and Server are running
   ```bash
   # Terminal 1
   cd examples/x402-demo/facilitator && pnpm dev

   # Terminal 2
   cd examples/x402-demo/server && pnpm dev
   ```
2. ✅ **Check URL**: Confirm `SERVER_URL` configuration is correct
3. ✅ **Port Check**: Ensure ports 3000, 3001, 3002 are not occupied
4. ✅ **Firewall**: Check local firewall settings

#### 4. Signature Verification Failed

```
❌ Error: invalid_exact_evm_payload_signature
❌ Error: Signature verification failed
```

**🔧 Solutions:**
1. ✅ **Network Match**: Ensure using correct network matching the private key
2. ✅ **Contract Address**: Verify token contract address is correct
3. ✅ **Token Info**: Check `extra.name` and `extra.version` match contract
4. ✅ **Time Sync**: Ensure system time is accurate (signatures have expiration)

#### 5. Transaction Confirmation Timeout

```
❌ Error: settle_exact_evm_transaction_confirmation_timeout
❌ Error: Transaction not confirmed within timeout
```

**🔧 Solutions:**
1. ✅ **Network Status**: Check if Base Sepolia network is operational
2. ✅ **Gas Price**: May need higher gas price during network congestion
3. ✅ **Transaction Status**: Use blockchain explorer to check transaction status
4. ✅ **Retry**: Wait for network recovery and retry

#### 6. Dependency Installation Issues

```
❌ Error: Cannot find module '@finai/core'
❌ Error: pnpm install failed
```

**🔧 Solutions:**
1. ✅ **Install Dependencies**: Run `pnpm install` in project root directory
2. ✅ **Clear Cache**: `rm -rf node_modules && pnpm install`
3. ✅ **Node Version**: Ensure using Node.js 16+
4. ✅ **Permissions**: Ensure proper file write permissions

### 🛠️ Debugging Tips

#### View Detailed Logs
```bash
# Enable detailed logging
DEBUG=x402:* DEMO_MODE=1 pnpm dev

# View specific component logs
DEBUG=x402:client:* pnpm dev
DEBUG=x402:chains:* pnpm dev
```

#### Check Service Status
```bash
# Health checks
curl http://localhost:3000/health  # Facilitator
curl http://localhost:3001/health  # EVM Server
curl http://localhost:3002/health  # SVM Server

# View supported schemes
curl http://localhost:3000/supported
```

#### Validate Configuration
```bash
# Check private key format
node -e "console.log(process.env.PRIVATE_KEY?.length)"

# Test connection
node -e "require('node-fetch')('http://localhost:3001/health').then(r => console.log(r.status))"
```

## 📚 API Documentation

### PaymentClient

#### Constructor

```typescript
new PaymentClient(config: PaymentClientConfig)
```

**Parameters:**
```typescript
interface PaymentClientConfig {
  signer: Signer;                // Signer
  schemeRegistry: PaymentSchemeRegistry; // Scheme registry
  timeout?: number;               // Request timeout (milliseconds)
  retry?: {
    maxAttempts: number;          // Maximum retry attempts
    baseDelay: number;            // Base delay (milliseconds)
  };
}
```

#### request()

```typescript
async request(request: PaymentRequest): Promise<PaymentResult>
```

**Parameters:**
```typescript
interface PaymentRequest {
  serverUrl: string;     // Server URL
  resource: string;      // Resource path
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE'; // HTTP method
  headers?: Record<string, string>;           // Request headers
  body?: any;            // Request body (POST/PUT)
  requirements?: PaymentRequirements;         // Pre-provided payment requirements
}
```

**Returns:**
```typescript
interface PaymentResult {
  success: boolean;      // Whether successful
  data?: any;           // Response data
  txHash: string;       // Transaction hash
  error?: string;       // Error message
  headers?: Record<string, string>; // Response headers
  statusCode?: number;  // HTTP status code
}
```

## 🎯 Complete Example

### 📁 Source Code Location
- **Main Entry**: `src/index.ts` - Complete demo implementation
- **Environment Config**: `.env.example` - Configuration template
- **Simple Test**: `simple-test.ts` - Simplified test script

### 🔬 Deep Dive

#### View Demo Code
```bash
# View main demo file
code src/index.ts

# View environment config template
code .env.example
```

#### 🚀 index.ts Usage Guide (Simple Version)

`src/index.ts` is a **complete client demo program**, like an automated testing robot that helps you verify x402 payment functionality.

**Its workflow:**
1. 🔑 **Read Configuration** - Get private key and server address from `.env` file
2. 🛠️ **Initialize Client** - Create payment client, register payment schemes
3. 🎯 **Run Tests** - Execute different test scenarios based on `DEMO_MODE`
4. 📊 **Display Results** - Output payment success/failure info and transaction details

**How to use:**

```bash
# Basic usage (test free API)
DEMO_MODE=0 pnpm dev

# Test premium API (automatic payment)
DEMO_MODE=1 pnpm dev

# Run all tests
DEMO_MODE=all pnpm dev
```

**Key parts in the code:**

```typescript
// 1. Configure test scenarios (like a menu)
const DEMO_TESTS = [
  {
    name: 'Free API test',
    request: { serverUrl: '...', resource: '/api/free' }
  },
  {
    name: 'Premium weather API',
    request: { serverUrl: '...', resource: '/weather' }
  }
];

// 2. Initialize client (like preparing tools)
const signer = await createSigner('base-sepolia', PRIVATE_KEY);
const client = new PaymentClient({ signer, schemeRegistry });

// 3. Send request (automatic payment handling)
const response = await client.request(testConfig.request);
```

**How to modify for your own needs:**

```typescript
// Add your own test API in DEMO_TESTS
{
  name: 'My API Test',
  request: {
    serverUrl: 'http://localhost:3001',
    resource: '/my-api/endpoint',
    method: 'GET'
  }
}
```

**Example output:**
```
🎯 Running Premium Weather API
📝 Testing premium weather API (requires payment)
✅ Request successful!
📊 Data received: { temperature: 22, humidity: 65 }
🔗 Transaction: 0xabc123...
🌐 View on explorer: https://sepolia.basescan.org/tx/0xabc123
```

## 🔗 Related Links

### 📖 Core Documentation
- [x402 Protocol Specification](../../../specs/x402-specification.md) - Complete protocol specification
- [Base Sepolia Payment Flow](../../../docs/x402-base-sepolia-payment-flow-guide.md) - EVM payment details
- [FinAI Architecture Overview](../../../docs/ARCHITECTURE_REVIEW.md) - System architecture

### 🏗️ Related Components
- [FinAI Server Demo](../server/README.md) - Premium API server
- [FinAI Facilitator](../facilitator/README.md) - Payment processing service
- [Main Project README](../../../README.md) - Project overview

### 🌐 Blockchain Resources
- [Base Sepolia Explorer](https://sepolia.basescan.org) - EVM transaction queries
- [Solana Explorer](https://explorer.solana.com) - SVM transaction queries
- [Base Sepolia Faucet](https://sepoliafaucet.com) - Get test ETH
- [Solana Faucet](https://faucet.solana.com) - Get test SOL

### 📚 Technical Standards
- [EIP-3009](https://eips.ethereum.org/EIPS/eip-3009) - Authorized transfer standard
- [EIP-2612](https://eips.ethereum.org/EIPS/eip-2612) - Permit signature standard
- [EIP-712](https://eips.ethereum.org/EIPS/eip-712) - Structured data signing

## 📝 Open Source License

**MIT License** - Free to use, attribution required

## 🤝 Contribution Guidelines

### 🐛 Issue Reporting
- First check the [Troubleshooting](#troubleshooting) section
- Submit detailed issue descriptions in GitHub Issues
- Include error logs and environment information

### 💡 Feature Suggestions
- Welcome feature requests and improvement suggestions
- Please describe use cases and expected outcomes in detail

### 🔧 Code Contributions
1. Fork the project repository
2. Create feature branch: `git checkout -b feature/amazing-feature`
3. Commit changes: `git commit -m 'Add amazing feature'`
4. Push branch: `git push origin feature/amazing-feature`
5. Submit Pull Request

## 📧 Getting Help

### 🚀 Quick Support
1. 📖 **Read Documentation**: Check this document and related links first
2. 🔍 **Troubleshooting**: Use the [Troubleshooting](#troubleshooting) section
3. 🐛 **Submit Issue**: Describe the problem in detail on GitHub

### 📞 Community Support
- **GitHub Issues**: https://github.com/your-repo/issues
- **GitHub Discussions**: https://github.com/your-repo/discussions
- **Project Wiki**: https://github.com/your-repo/wiki

---

## 🎉 Congratulations on Getting Started!

**You now master the core usage of the x402 payment protocol!**

Through this client demo, you've learned:
- ✅ Automated payment processing flows
- ✅ Multi-chain payment scheme usage
- ✅ Error handling and troubleshooting
- ✅ Real blockchain integration

**Continue exploring more advanced features and enjoy the infinite possibilities of blockchain payments!** 🚀💎

