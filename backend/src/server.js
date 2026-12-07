const { createApp } = require('./app');

const PORT = Number(process.env.PORT) || 5000;
const { app, db } = createApp();

const server = app.listen(PORT, () => {
  console.log(`Expense Tracker API server running on http://localhost:${PORT}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

