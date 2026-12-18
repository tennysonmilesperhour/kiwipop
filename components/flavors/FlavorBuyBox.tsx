'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCart } from '@/lib/store';
import { formatCentsToUSD } from '@/lib/format';
import { isPreorderItem, isSoldOut, preorderFulfillmentNote } from '@/lib/commerce';
import { imageForProduct } from '@/lib/flavors';

export interface BuyOption {
  size: number;
  label: string;
  badge?: string;
  product: {
    id: string;
    sku: string;
    name: string;
    price_cents: number;
    preorder_only: boolean;
    preorder_deadline: string | null;
    in_stock: number;
    image_url: string | null;
  } | null;
}

interface FlavorBuyBoxProps {
  flavorName: string;
  options: BuyOption[];
  preorderMode: boolean;
  fallbackImage: string;
}

/**
 * Pack picker + add to cart for a flavor page. Adds the chosen product row
 * to the same cart store the homepage and /products pages use, so checkout
 * is unchanged. Rows come from the server render; nothing is fetched here.
 */
export function FlavorBuyBox({ flavorName, options, preorderMode, fallbackImage }: FlavorBuyBoxProps) {
  const router = useRouter();
  const { addItem } = useCart();
  const available = options.filter((o) => o.product);
  const [size, setSize] = useState<number>(available[0]?.size ?? 1);
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  if (available.length === 0) {
    return (
      <div style={{ marginTop: '2rem' }}>
        <p className="fulfillment-note">{flavorName} is not on sale yet.</p>
        <Link href="/#shop" className="btn btn-secondary btn-full">
          see what&apos;s in the shop
        </Link>
      </div>
    );
  }

  const selected = available.find((o) => o.size === size) ?? available[0];
  const product = selected.product!;
  const preorder = isPreorderItem({ preorderOnly: product.preorder_only, sitePreorderMode: preorderMode });
  const soldOut = isSoldOut({
    inStock: product.in_stock,
    preorderOnly: product.preorder_only,
    sitePreorderMode: preorderMode,
  });
  const note = preorder ? preorderFulfillmentNote(product.preorder_deadline) : null;

  const handleAdd = () => {
    if (soldOut) return;
    addItem({
      productId: product.id,
      name: product.name,
      price: product.price_cents,
      quantity,
      image: imageForProduct(product.sku, product.image_url) ?? fallbackImage,
      isPreorder: preorder,
      preorderDeadline: product.preorder_deadline ?? undefined,
    });
    setAdded(true);
    setTimeout(() => setAdded(false), 2000);
  };

  return (
    <div>
      {available.length > 1 ? (
        <div className="form-group" style={{ marginTop: '2rem' }}>
          <span className="form-label">pack size</span>
          <div
            role="group"
            aria-label="pack size"
            style={{
              display: 'grid',
              gridTemplateColumns: `repeat(${available.length}, minmax(0, 1fr))`,
              gap: '0.5rem',
              marginTop: '0.5rem',
            }}
          >
            {available.map((option) => {
              const isOn = option.size === selected.size;
              return (
                <button
                  key={option.size}
                  type="button"
                  onClick={() => setSize(option.size)}
                  aria-pressed={isOn}
                  style={{
                    padding: '0.9rem 0.5rem',
                    background: isOn ? 'rgba(255,68,204,0.08)' : 'transparent',
                    border: `1px solid ${isOn ? 'var(--lime)' : 'rgba(244,240,232,0.2)'}`,
                    color: isOn ? 'var(--lime)' : 'var(--bone)',
                    textAlign: 'center',
                    cursor: 'pointer',
                    fontFamily: 'var(--mono)',
                    textTransform: 'uppercase',
                    letterSpacing: '0.1em',
                  }}
                >
                  <div style={{ fontSize: '1.1rem', fontWeight: 800 }}>{option.size}×</div>
                  <div style={{ fontSize: '0.65rem', marginTop: '0.2rem', opacity: 0.7 }}>
                    {option.label}
                  </div>
                  <div style={{ fontSize: '0.8rem', marginTop: '0.3rem' }}>
                    {formatCentsToUSD(option.product!.price_cents)}
                  </div>
                  {option.badge ? (
                    <div style={{ fontSize: '0.55rem', marginTop: '0.25rem', opacity: 0.85 }}>
                      {option.badge}
                    </div>
                  ) : null}
                </button>
              );
            })}
          </div>
        </div>
      ) : null}

      {note ? <p className="fulfillment-note">{note}</p> : null}

      <div className="form-group" style={{ marginTop: '1.5rem' }}>
        <label className="form-label" htmlFor="flavor-quantity">quantity</label>
        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginTop: '0.5rem' }}>
          <button
            type="button"
            onClick={() => setQuantity((q) => Math.max(1, q - 1))}
            aria-label="decrease quantity"
            className="btn btn-secondary"
            style={{ padding: '0.5rem 0.9rem' }}
          >
            -
          </button>
          <input
            id="flavor-quantity"
            type="number"
            min="1"
            value={quantity}
            onChange={(e) => setQuantity(Math.max(1, parseInt(e.target.value, 10) || 1))}
            className="form-input"
            style={{ width: 80, textAlign: 'center' }}
          />
          <button
            type="button"
            onClick={() => setQuantity((q) => q + 1)}
            aria-label="increase quantity"
            className="btn btn-secondary"
            style={{ padding: '0.5rem 0.9rem' }}
          >
            +
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAdd}
        disabled={soldOut}
        aria-disabled={soldOut}
        className={`btn btn-primary btn-full${soldOut ? ' is-sold-out' : ''}`}
        style={{ marginTop: '1.5rem', marginBottom: '0.5rem' }}
      >
        {soldOut ? 'Sold out' : added ? 'added' : preorder ? 'Preorder' : 'Add to cart'}
      </button>
      <button type="button" onClick={() => router.push('/cart')} className="btn btn-secondary btn-full">
        view cart
      </button>
      <p aria-live="polite" className="sr-only">
        {added ? `${product.name} added to cart` : ''}
      </p>
    </div>
  );
}
