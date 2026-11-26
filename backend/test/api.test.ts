import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { EmailDeliveryError } from '../src/enquiries/emailSender';
import { buildApp, product } from './helpers';

const products = [
  product({ id: '1', title: 'Red Backpack', category: "men's clothing", rating: { average: 4.1, count: 100 } }),
  product({ id: '2', title: 'Blue Backpack', category: 'jewelery', rating: { average: 4.8, count: 50 } }),
];

const validEnquiry = {
  productId: '1',
  name: 'Ada Lovelace',
  email: 'Ada@Example.com',
  phone: '+44 20 7946 0000',
  message: 'Is this available in green?',
};

describe('catalogue endpoints', () => {
  it('GET /api/products/featured', async () => {
    const { app } = buildApp(products, { featuredIds: ['2'], featuredCount: 1 });
    const res = await request(app).get('/api/products/featured').expect(200);
    expect(res.body.products.map((p: { id: string }) => p.id)).toEqual(['2']);
  });

  it('GET /api/categories/:name handles url-encoded names', async () => {
    const { app } = buildApp(products);
    const res = await request(app).get(`/api/categories/${encodeURIComponent("men's clothing")}`).expect(200);
    expect(res.body.category).toBe("men's clothing");
    expect(res.body.topRated.map((p: { id: string }) => p.id)).toEqual(['1']);
  });

  it('GET /api/categories/:name returns 404 for unknown category', async () => {
    const { app } = buildApp(products);
    const res = await request(app).get('/api/categories/nope').expect(404);
    expect(res.body.error.code).toBe('CATEGORY_NOT_FOUND');
  });

  it('GET /api/products?q= searches', async () => {
    const { app } = buildApp(products);
    const res = await request(app).get('/api/products?q=blue').expect(200);
    expect(res.body.products.map((p: { id: string }) => p.id)).toEqual(['2']);
  });

  it('GET /api/products without q is a validation error', async () => {
    const { app } = buildApp(products);
    await request(app).get('/api/products').expect(400);
    await request(app).get('/api/products?q=%20%20').expect(400);
    await request(app).get(`/api/products?q=${'a'.repeat(101)}`).expect(400);
  });

  it('GET /api/products/:id returns the product or 404', async () => {
    const { app } = buildApp(products);
    const ok = await request(app).get('/api/products/1').expect(200);
    expect(ok.body.product.title).toBe('Red Backpack');
    const missing = await request(app).get('/api/products/999').expect(404);
    expect(missing.body.error.code).toBe('PRODUCT_NOT_FOUND');
  });

  it('unknown routes return a JSON 404', async () => {
    const { app } = buildApp(products);
    const res = await request(app).get('/api/whatever').expect(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('POST /api/enquiries', () => {
  it('emails the sales inbox with the product and customer details', async () => {
    const { app, email } = buildApp(products);
    await request(app).post('/api/enquiries').send(validEnquiry).expect(201);

    expect(email.sent).toHaveLength(1);
    const mail = email.sent[0]!;
    expect(mail.to).toBe('sales@example.com');
    expect(mail.replyTo).toBe('ada@example.com');
    expect(mail.subject).toContain('Red Backpack');
    expect(mail.text).toContain('Ada Lovelace');
    expect(mail.text).toContain('Is this available in green?');
  });

  it('rejects invalid input with field errors and sends nothing', async () => {
    const { app, email } = buildApp(products);
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...validEnquiry, email: 'not-an-email', name: '', phone: 'abc' })
      .expect(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
    expect(Object.keys(res.body.error.details)).toEqual(expect.arrayContaining(['email', 'name', 'phone']));
    expect(email.sent).toHaveLength(0);
  });

  it('phone is optional', async () => {
    const { app, email } = buildApp(products);
    const { phone: _phone, ...withoutPhone } = validEnquiry;
    await request(app).post('/api/enquiries').send(withoutPhone).expect(201);
    expect(email.sent[0]!.text).toContain('Phone:   -');
  });

  it('rejects an enquiry about a product that does not exist', async () => {
    const { app, email } = buildApp(products);
    const res = await request(app)
      .post('/api/enquiries')
      .send({ ...validEnquiry, productId: '999' })
      .expect(404);
    expect(res.body.error.code).toBe('PRODUCT_NOT_FOUND');
    expect(email.sent).toHaveLength(0);
  });

  it('strips newlines from single-line fields (no header injection)', async () => {
    const { app, email } = buildApp(products);
    await request(app)
      .post('/api/enquiries')
      .send({ ...validEnquiry, name: 'Ada\r\nBcc: evil@example.com' })
      .expect(201);
    expect(email.sent[0]!.text).toContain('Name:    Ada Bcc: evil@example.com');
    expect(email.sent[0]!.subject).not.toMatch(/[\r\n]/);
  });

  it('does not report success when the email cannot be delivered', async () => {
    const { app, email, errors } = buildApp(products);
    email.failWith = new EmailDeliveryError('smtp down');
    const res = await request(app).post('/api/enquiries').send(validEnquiry).expect(502);
    expect(res.body.error.code).toBe('EMAIL_UNAVAILABLE');
    expect(JSON.stringify(res.body)).not.toContain('smtp down');
    expect(errors).toHaveLength(1);
  });

  it('rejects malformed JSON', async () => {
    const { app } = buildApp(products);
    const res = await request(app)
      .post('/api/enquiries')
      .set('content-type', 'application/json')
      .send('{not json')
      .expect(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});
