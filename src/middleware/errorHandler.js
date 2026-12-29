// Catch 404 and forward to error handler
export const notFound = (req, res, next) => {
  const error = new Error(`Not Found - ${req.originalUrl}`);
  res.status(404);
  next(error);
};

// Central error handler
export const errorHandler = (err, req, res, next) => {
  const statusCode = res.statusCode === 200 ? (err.statusCode || 500) : res.statusCode;
  const isProd = process.env.NODE_ENV === 'production';
  const safeMessage = isProd && statusCode >= 500
    ? 'Internal server error. Please try again later.'
    : err.message;
  if (isProd && statusCode >= 500) {
    console.error('[SERVER ERROR]', err.message);
  }
  res.status(statusCode).json({
    success: false,
    message: safeMessage,
    ...(isProd ? {} : { stack: err.stack }),
  });
};

