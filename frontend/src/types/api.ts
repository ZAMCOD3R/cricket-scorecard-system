/**
 * API response type wrappers
 * The backend uses consistent success/error response patterns as defined in API_SPECIFICATION.md
 */

export interface ApiSuccessResponse<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
  };
}

export interface ApiErrorResponse {
  success: false;
  error: {
    code: string;
    message: string;
    details?: unknown[];
  };
  meta: {
    timestamp: string;
  };
}

export type ApiResponse<T> = ApiSuccessResponse<T> | ApiErrorResponse;

// CRUD operation results
export interface CreateResponse<T> {
  success: true;
  data: T;
}

export interface UpdateResponse<T> {
  success: true;
  data: T;
}

export interface DeleteResponse {
  success: true;
  data: null;
}

// Pagination metadata
export interface PaginationMeta {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface PaginatedResponse<T> {
  success: true;
  data: T[];
  meta: {
    timestamp: string;
    pagination: PaginationMeta;
  };
}