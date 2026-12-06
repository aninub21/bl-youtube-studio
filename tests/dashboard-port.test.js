const test = require('node:test');
const assert = require('node:assert/strict');
const { createServer } = require('node:http');
const { once } = require('node:events');
const { YouTubeAutomationAgent } = require('../index');

const host = '127.0.0.1';

async function listen(server, port) {
  server.listen(port, host);
  await once(server, 'listening');
  return server.address().port;
}

async function close(server) {
  if (server?.listening) await new Promise(resolve => server.close(resolve));
}

test('dashboard retries consecutive occupied ports and serves on the next available port', async () => {
  const first = createServer();
  const second = createServer();
  const previous = { PORT: process.env.PORT, HOST: process.env.HOST };
  let dashboard;
  try {
    const port = await listen(first, 0);
    await listen(second, port + 1);
    process.env.PORT = String(port);
    process.env.HOST = host;
    const agent = new YouTubeAutomationAgent({ demoMode: true });
    agent.initialize = async () => true;
    agent.app.get('/probe', (_req, res) => res.send('dashboard'));
    dashboard = await agent.start();
    assert.equal(dashboard.address().port, port + 2);
    assert.ok(dashboard.requestTimeout >= 60 * 60 * 1000);
    assert.ok(dashboard.headersTimeout <= 60 * 1000);
    assert.equal(await (await fetch(`http://${host}:${port + 2}/probe`)).text(), 'dashboard');
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    await Promise.all([close(dashboard), close(second), close(first)]);
  }
});
