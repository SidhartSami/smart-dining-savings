import { app } from './app.js';

const port = Number(process.env.PORT ?? 3000);
app.listen(port, '127.0.0.1', () => {
  console.log(`Smart Dining demo listening on http://127.0.0.1:${port}`);
});
