import express from 'express';
import authRoutes from './modules/auth/auth.routes.js';
import employeeRoutes from './modules/employees/employees.routes.js';
import leaveRoutes from './modules/leaves/leaves.routes.js';
import errorHandler from './middleware/errorHandler.js';

const app = express();

// 1. Log every request as it enters the pipeline.
app.use((req, res, next) => {
  console.log(`${req.method} ${req.originalUrl}`);
  next();
});

// 2. Parse JSON bodies onto req.body.
app.use(express.json());

// 3. Routes.
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/leaves', leaveRoutes);

// 4. Unmatched path. Without this, Express sends its own HTML 404 and
//    an API client gets markup where it expected JSON.
app.use((req, res) => {
  res.status(404).json({ error: `Cannot ${req.method} ${req.originalUrl}` });
});

// 5. Error handler. Must be registered last - it only sees
//    what the middleware above it throws or passes on.
app.use(errorHandler);

export default app;
