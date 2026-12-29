export type ApiEnvelope<T> = {
  ok: boolean;
  data: T | null;
  status?: number;
  errorCode?: string | null;
  message?: string;
  requestId?: string;
  validationErrors?: Record<string, string[]>;
};

export type ApiErrorPayload = {
  status: number;
  errorCode: string | null;
  message: string;
  requestId?: string;
  validationErrors?: Record<string, string[]>;
};

/** Typed HTTP error thrown by the mobile network layer. */
export class HttpError extends Error {
  readonly status: number;
  readonly errorCode: string | null;
  readonly requestId?: string;
  readonly validationErrors?: Record<string, string[]>;

  constructor(payload: ApiErrorPayload) {
    super(payload.message);
    this.name = 'HttpError';
    this.status = payload.status;
    this.errorCode = payload.errorCode;
    this.requestId = payload.requestId;
    this.validationErrors = payload.validationErrors;
  }
}

export type PageResult<T> = {
  items: T[];
  totalCount: number;
  page: number;
  size: number;
};

export type SortDir = 'asc' | 'desc';
