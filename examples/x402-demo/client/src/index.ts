/**
 * FinAI x402 Client Demo
 *
 * Comprehensive demonstration of FinAI client capabilities:
 * - EVM chains (Base Sepolia) with ERC-3009 and EIP-2612
 * - SVM chains (Solana Devnet) with SPL tokens
 * - Error handling and recovery
 * - Multi-scheme support
 */

import { PaymentClient } from '@finai/client';
import { createSigner, getExplorerUrl } from '@finai/chains';
import { PaymentSchemeRegistry } from '@finai/schemes';
import { ExactEVMScheme, ExactSVMScheme, ExactPermitEVMScheme } from '@finai/schemes';
import { config } from 'dotenv';

// Load environment variables
config();

// Type declarations for Node.js environment
declare const process: any;
declare const console: any;

// Demo test configurations
const DEMO_TESTS = [
  {
    name: 'Free Resource Test',
    description: 'Testing free API endpoint (no payment required)',
    request: {
      serverUrl: process.env.SERVER_URL || 'http://localhost:3001',
      resource: '/api/free',
      method: 'GET' as const,
    },
  },
  {
    name: 'Premium Weather (Base Sepolia)',
    description: 'Testing premium weather API (requires payment)',
    request: {
      serverUrl: process.env.SERVER_URL || 'http://localhost:3001',
      resource: '/weather',
      method: 'GET' as const,
    },
  },
];

///api/premium/weather
//weather

async function runTest(testConfig: typeof DEMO_TESTS[0], client: PaymentClient) {
  console.log(`\n🎯 Running ${testConfig.name}`);
  console.log(`📝 ${testConfig.description}`);

  try {
    const response = await client.request(testConfig.request);

    if (response.success) {
      console.log('✅ Request successful!');
      console.log('📊 Data received:', JSON.stringify(response.data, null, 2));
      if (response.txHash) {
        console.log(`🔗 Transaction: ${response.txHash}`);
        // Try to determine network from response or use default
        const network = response.headers?.['x-network'] || 'base-sepolia';
        console.log(`🌐 View on explorer: ${getExplorerUrl(network, response.txHash)}`);
      } else {
        console.log('💡 No transaction (free resource)');
      }
    } else {
      console.log('❌ Request failed');
      console.log(`📊 Status: ${response.statusCode}`);
      console.log(`❌ Error: ${response.error}`);

      if (response.statusCode === 402) {
        console.log('💰 Payment required - ensure server and facilitator are running');
        // The PaymentClient should automatically handle 402 responses
        console.log('🔄 PaymentClient should handle payment automatically');
      }
    }

    console.log(`✅ ${testConfig.name} completed!`);

  } catch (error) {
    console.error(`💥 ${testConfig.name} failed:`, error);
    console.log('\n🔍 Troubleshooting:');
    console.log('1. Verify server and facilitator are running');
    console.log('2. Check PRIVATE_KEY has sufficient testnet funds');
    console.log('3. Ensure network connectivity');
  }
}


async function main() {
  console.log('🚀 FinAI x402 Client Demo');
  console.log('========================\n');

  const PRIVATE_KEY = process.env.PRIVATE_KEY;
  const DEMO_MODE = process.env.DEMO_MODE || '0'; // Default: test 0 only

  if (!PRIVATE_KEY) {
    console.error('❌ PRIVATE_KEY not set in .env');
    process.exit(1);
  }

  try {
    // Initialize
    const signer = await createSigner('base-sepolia', PRIVATE_KEY);
    console.log(`🔑 Signer: ${await signer.getAddress()}\n`);

    const schemeRegistry = new PaymentSchemeRegistry();
    schemeRegistry.registerScheme(new ExactEVMScheme());
    schemeRegistry.registerScheme(new ExactPermitEVMScheme());
    schemeRegistry.registerScheme(new ExactSVMScheme());

    const client = new PaymentClient({ signer, schemeRegistry });

    // Run test
    if (DEMO_MODE === 'all') {
      for (let i = 0; i < DEMO_TESTS.length; i++) {
        const testConfig = DEMO_TESTS[i];
        if (!testConfig) continue;
        console.log(`\n${'='.repeat(60)}`);
        console.log(`Test ${i}: ${testConfig.name}`);
        console.log('='.repeat(60));
        await runTest(testConfig, client);
      }
    } else {
      const index = parseInt(DEMO_MODE);
      if (index >= 0 && index < DEMO_TESTS.length) {
        const testConfig = DEMO_TESTS[index];
        if (!testConfig) {
          console.error(`❌ Test configuration not found for index: ${index}`);
          return;
        }
        console.log(`Test ${index}: ${testConfig.name}`);
        console.log('='.repeat(60));
        await runTest(testConfig, client);
      } else {
        console.error(`❌ Invalid DEMO_MODE: ${DEMO_MODE}`);
        console.log('\nAvailable tests:');
        DEMO_TESTS.forEach((test, idx) => console.log(`  ${idx}: ${test.name}`));
      }
    }

    console.log('\n✅ Done!\n');
    console.log('Usage:');
    console.log('  DEMO_MODE=0 pnpm start  # Free resource');
    console.log('  DEMO_MODE=1 pnpm start  # Premium (payment)');
    console.log('  DEMO_MODE=all pnpm start  # All tests');

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

// Handle graceful shutdown
process.on('SIGINT', () => {
  console.log('\n👋 Shutting down client demo...');
  process.exit(0);
});

process.on('SIGTERM', () => {
  console.log('\n👋 Shutting down client demo...');
  process.exit(0);
});

// Run the demo
main().catch((error) => {
  console.error('💥 Fatal error:', error);
  process.exit(1);
});

