export class AppError extends Error {
  constructor(
    public override message: string,
    public code: string,        // e.g., 'PET_NOT_FOUND'
    public statusCode: number,  // HTTP status code (e.g. 404)
    public details?: unknown
  ) {
    super(message);
    Object.setPrototypeOf(this, new.target.prototype);
    Error.captureStackTrace(this, this.constructor);
  }
}
