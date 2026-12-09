// Helper error HTTP — errorHandler.js yang memformat jadi { message, errors? }.
export function httpError(status, message, errors) {
  const err = new Error(message);
  err.status = status;
  if (errors) err.errors = errors;
  return err;
}
