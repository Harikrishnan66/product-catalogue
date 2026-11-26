import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { product, stubApi } from './fakeApi';

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <App />
    </MemoryRouter>,
  );
}

afterEach(() => vi.unstubAllGlobals());

const baseRoutes = {
  'GET /api/categories': { body: { categories: ['electronics', 'jewelery'] } },
};

describe('home page', () => {
  it('shows the featured products and category navigation', async () => {
    stubApi({
      ...baseRoutes,
      'GET /api/products/featured': { body: { products: [product('1'), product('2'), product('3')] } },
    });
    renderAt('/');

    const list = await screen.findByRole('list', { name: 'Featured products' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(3);
    expect(await screen.findByRole('link', { name: 'jewelery' })).toHaveAttribute('href', '/categories/jewelery');
  });

  it('shows an error when the API fails, without breaking the page', async () => {
    stubApi({
      ...baseRoutes,
      'GET /api/products/featured': { status: 502, body: { error: { code: 'X', message: 'Products are temporarily unavailable' } } },
    });
    renderAt('/');
    expect(await screen.findByRole('alert')).toHaveTextContent('Products are temporarily unavailable');
    expect(screen.getByRole('search')).toBeInTheDocument();
  });
});

describe('category page', () => {
  it('shows top rated products and additional products', async () => {
    stubApi({
      ...baseRoutes,
      'GET /api/categories/electronics': {
        body: { category: 'electronics', topRated: [product('1')], others: [product('2'), product('3')] },
      },
    });
    renderAt('/categories/electronics');

    const top = await screen.findByRole('list', { name: 'Top rated in electronics' });
    expect(within(top).getAllByRole('listitem')).toHaveLength(1);
    const more = screen.getByRole('list', { name: 'More in electronics' });
    expect(within(more).getAllByRole('listitem')).toHaveLength(2);
  });
});

describe('search', () => {
  it('searches only when the search button is clicked and shows the results', async () => {
    const { calls } = stubApi({
      ...baseRoutes,
      'GET /api/products/featured': { body: { products: [] } },
      'GET /api/products': { body: { products: [product('9', { title: 'Blue Backpack' })] } },
    });
    const user = userEvent.setup();
    renderAt('/');

    await user.type(screen.getByRole('searchbox', { name: 'Search products' }), 'blue back');
    expect(calls.some((c) => c.path.startsWith('/api/products?q='))).toBe(false);

    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByText('Blue Backpack')).toBeInTheDocument();
    expect(calls.find((c) => c.path.startsWith('/api/products?q='))?.path).toBe('/api/products?q=blue%20back');
  });

  it('does not search for a blank term', async () => {
    const { calls } = stubApi({ ...baseRoutes, 'GET /api/products/featured': { body: { products: [] } } });
    const user = userEvent.setup();
    renderAt('/');
    await user.type(screen.getByRole('searchbox'), '   ');
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(calls.some((c) => c.path.startsWith('/api/products?q='))).toBe(false);
  });

  it('tells the user when nothing matches', async () => {
    stubApi({ ...baseRoutes, 'GET /api/products': { body: { products: [] } } });
    renderAt('/search?q=zzz');
    expect(await screen.findByText(/No products match/)).toBeInTheDocument();
  });
});

describe('product page and enquiry', () => {
  const routes = () => ({
    ...baseRoutes,
    'GET /api/products/1': { body: { product: product('1', { title: 'Red Backpack' }) } },
  });

  it('shows the product details', async () => {
    stubApi(routes());
    renderAt('/products/1');
    expect(await screen.findByRole('heading', { name: 'Red Backpack' })).toBeInTheDocument();
    expect(screen.getByText('Description 1')).toBeInTheDocument();
    expect(screen.getByText('$19.50', { selector: '.price' })).toBeInTheDocument();
  });

  it('shows a not-found message for an unknown product', async () => {
    stubApi({ ...baseRoutes, 'GET /api/products/404': { status: 404, body: { error: { code: 'PRODUCT_NOT_FOUND', message: 'Product not found' } } } });
    renderAt('/products/404');
    expect(await screen.findByRole('alert')).toHaveTextContent('could not find');
  });

  it('submits an enquiry and shows a thank you message', async () => {
    const { calls } = stubApi({ ...routes(), 'POST /api/enquiries': { status: 201, body: { status: 'received' } } });
    const user = userEvent.setup();
    renderAt('/products/1');

    await user.click(await screen.findByRole('button', { name: 'Enquire' }));
    await user.type(screen.getByLabelText('Your name'), 'Ada Lovelace');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Message'), 'Is it waterproof?');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(await screen.findByText('Thank you!')).toBeInTheDocument();
    expect(calls.find((c) => c.method === 'POST')?.body).toEqual({
      productId: '1',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      message: 'Is it waterproof?',
    });
  });

  it('validates required fields before calling the API', async () => {
    const { calls } = stubApi(routes());
    const user = userEvent.setup();
    renderAt('/products/1');

    await user.click(await screen.findByRole('button', { name: 'Enquire' }));
    await user.type(screen.getByLabelText('Email'), 'not-an-email');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(screen.getByText('Please enter your name')).toBeInTheDocument();
    expect(screen.getByText('Please enter a valid email address')).toBeInTheDocument();
    expect(calls.some((c) => c.method === 'POST')).toBe(false);
  });

  it('keeps the form and shows an error when sending fails (no thank you)', async () => {
    stubApi({
      ...routes(),
      'POST /api/enquiries': { status: 502, body: { error: { code: 'EMAIL_UNAVAILABLE', message: 'We could not send your enquiry. Please try again shortly' } } },
    });
    const user = userEvent.setup();
    renderAt('/products/1');

    await user.click(await screen.findByRole('button', { name: 'Enquire' }));
    await user.type(screen.getByLabelText('Your name'), 'Ada');
    await user.type(screen.getByLabelText('Email'), 'ada@example.com');
    await user.type(screen.getByLabelText('Message'), 'Hello');
    await user.click(screen.getByRole('button', { name: 'Send enquiry' }));

    expect(await screen.findByRole('alert')).toHaveTextContent('could not send your enquiry');
    expect(screen.queryByText('Thank you!')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Message')).toHaveValue('Hello');
  });
});
