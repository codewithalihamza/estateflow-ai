/**
 * Demonstrates MCP business lookups via the same API path the MCP server uses.
 *
 * Prereqs:
 *   pnpm db:seed   (sample plots A-118, B-117, etc.)
 *   pnpm --filter @estateflow/api dev
 *
 * Run:
 *   pnpm --filter @estateflow/mcp demo
 */
import { EstateflowApiClient } from '../src/client/api-client.js';

async function main() {
  const api = new EstateflowApiClient();

  console.log('=== search_plot (query A-118) ===');
  const search = await api.executeBusinessTool('search_plot', { query: 'A-118', limit: 5 });
  console.log(JSON.stringify(search, null, 2));

  console.log('\n=== get_plot_details (A-118) ===');
  const details = await api.executeBusinessTool('get_plot_details', { plotCode: 'A-118' });
  console.log(JSON.stringify(details, null, 2));

  if (search.status !== 'OK' || details.status !== 'OK') {
    process.exitCode = 1;
    console.error('\nDemo failed — ensure API is running and database is seeded.');
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});