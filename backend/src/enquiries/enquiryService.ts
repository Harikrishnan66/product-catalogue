import type { CatalogueService } from '../domain/catalogueService';
import type { EmailSender } from './emailSender';
import type { EnquiryInput } from './enquiry';

export class ProductNotFoundError extends Error {
  constructor(public readonly productId: string) {
    super(`Product ${productId} not found`);
    this.name = 'ProductNotFoundError';
  }
}

export class EnquiryService {
  constructor(
    private readonly catalogue: CatalogueService,
    private readonly email: EmailSender,
    private readonly salesInbox: string,
  ) {}

  /**
   * Validates the product exists (we never trust the client's product details),
   * then emails the sales inbox. Throws if delivery fails so the customer is
   * never told "thank you" for an enquiry nobody received.
   */
  async submit(input: EnquiryInput): Promise<void> {
    const product = await this.catalogue.getProduct(input.productId);
    if (!product) throw new ProductNotFoundError(input.productId);

    await this.email.send({
      to: this.salesInbox,
      replyTo: input.email,
      subject: `Product enquiry: ${product.title}`.slice(0, 200),
      text: [
        `New product enquiry`,
        ``,
        `Product: ${product.title} (id ${product.id})`,
        `Price:   ${product.price.toFixed(2)}`,
        ``,
        `Name:    ${input.name}`,
        `Email:   ${input.email}`,
        `Phone:   ${input.phone ?? '-'}`,
        ``,
        `Message:`,
        input.message,
      ].join('\n'),
    });
  }
}
