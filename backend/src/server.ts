import { Client, Connection } from '@temporalio/client';
import { createApp } from './app';

const PORT = Number(process.env.PORT ?? 3001);

// "lazy" connects on the first search, so the API can start before Temporal.
const client = new Client({ connection: Connection.lazy() });

createApp(client).listen(PORT, '127.0.0.1', () => {
  console.log(`API on http://127.0.0.1:${PORT}`);
});
