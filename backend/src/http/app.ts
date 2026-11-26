import express, {
  type ErrorRequestHandler,
  type NextFunction,
  type Request,
  type RequestHandler,
  type Response,
} from 'express';
import helmet from 'helmet';
import { rateLimit } from 'express-rate-limit';
import { z } from 'zod';
import type { CatalogueService } from '../domain/catalogueService';
import { ProductSourceError } from '../domain/productRepository';
import { EmailDeliveryError } from '../enquiries/emailSender';
import { enquiryInput } from '../enquiries/enquiry';
import { EnquiryService, ProductNotFoundError } from '../enquiries/enquiryService';
import { HttpError } from './errors';

export interface AppDependencies {
  catalogue: CatalogueService;
  enquiries: EnquiryService;
  trustProxy?: number;
  /** Enquiry submissions allowed per IP per window. `null` disables (tests). */
  enquiryRateLimit?: { windowMs: number; max: number } | null;
  logger?: Pick<Console, 'error'>;
}

const searchQuery = z.object({ q: z.string().trim().min(1).max(100) });

export function createApp(deps: AppDependencies) {
  const { catalogue, enquiries } = deps;
  const logger = deps.logger ?? console;
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', deps.trustProxy ?? 0);
  app.use(helmet());
  app.use(express.json({ limit: '16kb' }));

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  const api = express.Router();

  api.get(
    '/products/featured',
    handler(async (_req, res) => {
      res.json({ products: await catalogue.featured() });
    }),
  );

  api.get(
    '/products/:id',
    handler(async (req, res) => {
      const product = await catalogue.getProduct(String(req.params.id));
      if (!product) throw new HttpError(404, 'PRODUCT_NOT_FOUND', 'Product not found');
      res.json({ product });
    }),
  );

  api.get(
    '/products',
    handler(async (req, res) => {
      const parsed = searchQuery.safeParse(req.query);
      if (!parsed.success) {
        throw new HttpError(400, 'VALIDATION_ERROR', 'A search term "q" (1-100 characters) is required');
      }
      res.json({ query: parsed.data.q, products: await catalogue.search(parsed.data.q) });
    }),
  );

  api.get(
    '/categories',
    handler(async (_req, res) => {
      res.json({ categories: await catalogue.categories() });
    }),
  );

  api.get(
    '/categories/:name',
    handler(async (req, res) => {
      const listing = await catalogue.category(String(req.params.name));
      if (!listing) throw new HttpError(404, 'CATEGORY_NOT_FOUND', 'Category not found');
      res.json(listing);
    }),
  );

  const limiter: RequestHandler[] = deps.enquiryRateLimit
    ? [
        rateLimit({
          ...deps.enquiryRateLimit,
          standardHeaders: true,
          legacyHeaders: false,
          handler: (_req, _res, next) =>
            next(new HttpError(429, 'RATE_LIMITED', 'Too many enquiries, please try again later')),
        }),
      ]
    : [];

  api.post(
    '/enquiries',
    ...limiter,
    handler(async (req, res) => {
      const parsed = enquiryInput.safeParse(req.body);
      if (!parsed.success) {
        throw new HttpError(
          400,
          'VALIDATION_ERROR',
          'Please check the highlighted fields',
          z.flattenError(parsed.error).fieldErrors,
        );
      }
      await enquiries.submit(parsed.data);
      res.status(201).json({ status: 'received' });
    }),
  );

  app.use('/api', api);

  app.use((_req, _res, next) => next(new HttpError(404, 'NOT_FOUND', 'Not found')));

  const onError: ErrorRequestHandler = (error: unknown, _req, res, _next) => {
    const send = (status: number, code: string, message: string, details?: unknown) => {
      res.status(status).json({ error: { code, message, ...(details ? { details } : {}) } });
    };

    if (error instanceof HttpError) return send(error.status, error.code, error.message, error.details);
    if (error instanceof ProductNotFoundError) return send(404, 'PRODUCT_NOT_FOUND', 'Product not found');
    if (error instanceof ProductSourceError) {
      logger.error('Product source error', error);
      return send(502, 'PRODUCT_SOURCE_UNAVAILABLE', 'Products are temporarily unavailable');
    }
    if (error instanceof EmailDeliveryError) {
      logger.error('Enquiry email failed', error);
      return send(502, 'EMAIL_UNAVAILABLE', 'We could not send your enquiry. Please try again shortly');
    }
    // Malformed JSON bodies etc. from express.json
    if (typeof error === 'object' && error !== null && (error as { type?: string }).type === 'entity.parse.failed') {
      return send(400, 'INVALID_JSON', 'Request body must be valid JSON');
    }
    if (typeof error === 'object' && error !== null && (error as { type?: string }).type === 'entity.too.large') {
      return send(413, 'PAYLOAD_TOO_LARGE', 'Request body too large');
    }
    logger.error('Unhandled error', error);
    return send(500, 'INTERNAL_ERROR', 'Something went wrong');
  };
  app.use(onError);

  return app;
}

/** Express 5 forwards rejected promises to the error handler; this just gives us typed req/res. */
function handler(fn: (req: Request, res: Response, next: NextFunction) => Promise<void>): RequestHandler {
  return (req, res, next) => fn(req, res, next);
}
