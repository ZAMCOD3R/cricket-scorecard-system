import {
  Injectable,
  NestInterceptor,
  ExecutionContext,
  CallHandler,
} from '@nestjs/common';
import { Observable } from 'rxjs';
import { map } from 'rxjs/operators';

export interface Response<T> {
  success: true;
  data: T;
  meta: {
    timestamp: string;
  };
}

@Injectable()
export class TransformInterceptor<T> implements NestInterceptor<T, Response<T>> {
  intercept(context: ExecutionContext, next: CallHandler): Observable<Response<T>> {
    return next.handle().pipe(
      map((data: any) => {
        // If response is HTML, pass through directly
        const httpResponse = context.switchToHttp().getResponse();
        const contentType = httpResponse?.getHeader?.('content-type');
        if (typeof contentType === 'string' && contentType.includes('text/html')) {
          return data;
        }

        // If data is already structured with success: true, return as-is
        if (data && typeof data === 'object' && 'success' in data && data.success === true) {
          return data;
        }

        return {
          success: true as const,
          data,
          meta: {
            timestamp: new Date().toISOString(),
          },
        };
      })
    );
  }
}
