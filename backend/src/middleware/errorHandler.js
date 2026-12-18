// Four arguments. Express identifies error handlers by arity,
// so removing `next` here would turn this into ordinary middleware.
export default function errorHandler(err, req, res, next) {
  const status = err.status || 500;

  // Unexpected failures get logged; expected ones (401, 404...) do not.
  if (status === 500) console.error(err);

  res.status(status).json({
    error: status === 500 ? 'Internal server error' : err.message,
  });
}
