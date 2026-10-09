export class AppError extends Error {
  constructor(
    message: string,
    public status = 400,
  ) {
    super(message);
  }
}
export class Forbidden extends AppError {
  constructor(message = "You do not have access to this record.") {
    super(message, 403);
  }
}
export class NotFound extends AppError {
  constructor(message = "This record could not be found.") {
    super(message, 404);
  }
}
export class Conflict extends AppError {
  constructor(message: string) {
    super(message, 409);
  }
}
