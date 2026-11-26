import { useState, type FormEvent } from 'react';
import { api, ApiError } from '../api/client';
import type { Product } from '../api/types';

type Fields = 'name' | 'email' | 'phone' | 'message';
type Errors = Partial<Record<Fields, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function validate(values: Record<Fields, string>): Errors {
  const errors: Errors = {};
  if (!values.name.trim()) errors.name = 'Please enter your name';
  if (!EMAIL.test(values.email.trim())) errors.email = 'Please enter a valid email address';
  if (values.phone && !/^[0-9+()\-.\s]+$/.test(values.phone)) errors.phone = 'Please enter a valid phone number';
  if (!values.message.trim()) errors.message = 'Please tell us what you would like to know';
  return errors;
}

export function EnquiryForm({ product }: { product: Product }) {
  const [values, setValues] = useState<Record<Fields, string>>({ name: '', email: '', phone: '', message: '' });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  const set = (field: Fields) => (e: { target: { value: string } }) =>
    setValues((v) => ({ ...v, [field]: e.target.value }));

  async function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (submitting) return;

    const found = validate(values);
    setErrors(found);
    setFormError(null);
    if (Object.keys(found).length > 0) return;

    setSubmitting(true);
    try {
      await api.submitEnquiry({
        productId: product.id,
        name: values.name.trim(),
        email: values.email.trim(),
        phone: values.phone.trim() || undefined,
        message: values.message.trim(),
      });
      setSent(true);
    } catch (error) {
      if (error instanceof ApiError && error.code === 'VALIDATION_ERROR') {
        const fromServer: Errors = {};
        for (const [field, messages] of Object.entries(error.fieldErrors)) {
          if (field in values) fromServer[field as Fields] = messages[0] ?? 'Invalid value';
        }
        setErrors(fromServer);
      }
      setFormError(error instanceof Error ? error.message : 'Something went wrong. Please try again.');
    } finally {
      setSubmitting(false);
    }
  }

  if (sent) {
    return (
      <section className="panel" role="status">
        <h2>Thank you!</h2>
        <p>
          We have received your enquiry about <strong>{product.title}</strong> and will be in touch soon.
        </p>
      </section>
    );
  }

  const field = (name: Fields, label: string, props: { type?: string; required?: boolean } = {}) => (
    <div className="field">
      <label htmlFor={`enquiry-${name}`}>{label}</label>
      <input
        id={`enquiry-${name}`}
        name={name}
        type={props.type ?? 'text'}
        value={values[name]}
        onChange={set(name)}
        required={props.required}
        aria-invalid={errors[name] ? true : undefined}
        aria-describedby={errors[name] ? `enquiry-${name}-error` : undefined}
        autoComplete={name === 'phone' ? 'tel' : name}
      />
      {errors[name] && (
        <p id={`enquiry-${name}-error`} className="field__error">
          {errors[name]}
        </p>
      )}
    </div>
  );

  return (
    <form className="panel" onSubmit={onSubmit} noValidate aria-label={`Enquire about ${product.title}`}>
      <h2>Enquire about this product</h2>
      {field('name', 'Your name', { required: true })}
      {field('email', 'Email', { type: 'email', required: true })}
      {field('phone', 'Phone (optional)', { type: 'tel' })}
      <div className="field">
        <label htmlFor="enquiry-message">Message</label>
        <textarea
          id="enquiry-message"
          name="message"
          rows={4}
          value={values.message}
          onChange={set('message')}
          required
          aria-invalid={errors.message ? true : undefined}
          aria-describedby={errors.message ? 'enquiry-message-error' : undefined}
        />
        {errors.message && (
          <p id="enquiry-message-error" className="field__error">
            {errors.message}
          </p>
        )}
      </div>
      {formError && (
        <p role="alert" className="error">
          {formError}
        </p>
      )}
      <button type="submit" disabled={submitting}>
        {submitting ? 'Sending…' : 'Send enquiry'}
      </button>
    </form>
  );
}
