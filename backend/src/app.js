import express from 'express';

const app = express();

// 1. Log every request as it enters the pipeline.
//    Registered first so it sees requests even if later middleware rejects them.
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

// 2. Parse JSON request bodies onto req.body.
app.use(express.json());

// 3. Routes.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

export default app;
