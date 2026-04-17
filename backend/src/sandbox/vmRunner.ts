export class SandboxTimeoutError extends Error {
  constructor(message = 'Strategy execution timed out (500ms limit exceeded)') {
    super(message);
    this.name = 'SandboxTimeoutError';
  }
}

export class SandboxError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'SandboxError';
  }
}
