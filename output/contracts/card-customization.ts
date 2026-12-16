import type { CardCustomization } from './product';

export interface CardPreviewValues {
  image: string;
  name: string;
  description: string;
  price: string;
  badge: string;
  button: string;
  addLabel: string;
  removeLabel: string;
  buttonDisabled: boolean;
  quantity: number;
  isDark: boolean;
}

const escapeHtml = (value: string): string => value
  .replaceAll('&', '&amp;')
  .replaceAll('<', '&lt;')
  .replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;')
  .replaceAll("'", '&#39;');

const resolveImageUrl = (value: string): { url: string; source: string } | null => {
  try {
    const baseUrl = typeof location === 'undefined' ? 'http://localhost/' : location.href;
    const url = new URL(value, baseUrl);
    if (url.protocol === 'data:') {
      return url.pathname.startsWith('image/') ? { url: url.href, source: 'data:' } : null;
    }
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    return { url: url.href, source: url.origin };
  } catch {
    return null;
  }
};

/** Message the parent page posts into a card iframe to update its button without reloading it (avoids a flash). */
export const CARD_STATE_MESSAGE = 'choc-card-state';

/** The add-to-cart button / quantity controls markup that `{{button}}` expands to. */
export const cardButtonHtml = (
  values: Pick<CardPreviewValues, 'button' | 'addLabel' | 'removeLabel' | 'buttonDisabled' | 'quantity'>,
): string => {
  const quantity = Math.max(0, Math.floor(values.quantity));
  return quantity > 0
    ? `<div class="card-quantity-controls" data-card-button><button class="card-quantity-remove" type="button" data-card-action="remove" aria-label="${escapeHtml(values.removeLabel)}">−</button><span>${quantity}</span><button class="card-quantity-add" type="button" data-card-action="add" aria-label="${escapeHtml(values.addLabel)}"${values.buttonDisabled ? ' disabled' : ''}>+</button></div>`
    : `<button class="card-action-button" type="button" data-card-button data-card-action="add"${values.buttonDisabled ? ' disabled' : ''}>${escapeHtml(values.button)}</button>`;
};

export const cardCustomizationDocument = (
  customization: Pick<CardCustomization, 'html' | 'css'>,
  values: CardPreviewValues,
): string => {
  const image = resolveImageUrl(values.image);
  const button = cardButtonHtml(values);
  const html = customization.html
    .replaceAll('{{image}}', escapeHtml(image?.url ?? ''))
    .replaceAll('{{name}}', escapeHtml(values.name))
    .replaceAll('{{description}}', escapeHtml(values.description))
    .replaceAll('{{price}}', escapeHtml(values.price))
    .replaceAll('{{badge}}', escapeHtml(values.badge))
    .replaceAll('{{button}}', button);
  const css = customization.css.replace(/<\/style/gi, '\\3C /style');
  const theme = values.isDark ? 'dark' : 'light';
  const themeStyles = `:root{color-scheme:${theme};--cacao-cacao-nib:#241812;--cacao-ganache:#5B4A3E;--cacao-bronze:#94693F;--cacao-gold-leaf:#C9A76B;--cacao-cocoa-butter:#F2EBE3;--cacao-milk:#FAF7F3;--color-bg:${values.isDark ? '#241812' : '#FAF7F3'};--color-surface:${values.isDark ? '#2E2019' : '#F2EBE3'};--color-border:${values.isDark ? '#5B4A3E' : '#DACEBF'};--color-text:${values.isDark ? '#FAF7F3' : '#241812'};--color-text-muted:${values.isDark ? '#B8A898' : '#5B4A3E'};--color-shop-ruby:${values.isDark ? '#C9A76B' : '#94693F'};--color-shop-ruby-hover:${values.isDark ? '#D9C08F' : '#5B4A3E'};--color-shop-ruby-ink:${values.isDark ? '#241812' : '#FAF7F3'};--color-shop-saffron:#C9A76B;--color-shop-ink:#241812;--font-body:'Alexandria',system-ui,sans-serif;--font-headline-en:'Cormorant Garamond',Georgia,serif;--font-headline-ar:'Amiri',serif;--font-shop-card-title:var(--font-headline-en);--font-shop-price:var(--font-headline-en);--font-shop-quantity:var(--font-headline-en);--font-size-shop-card-title:1.35rem;--font-size-shop-price:1.25rem;--font-size-shop-description:.9375rem;--font-size-shop-quantity-button:1.5rem;--font-size-shop-quantity:1.125rem;--font-weight-shop-card-title:600;--font-weight-shop-price:700;--font-weight-shop-quantity-button:500;--font-weight-shop-quantity:600}body{font-family:var(--font-body);color:var(--color-text)}html[data-theme='light'] .seasonal{background:var(--color-surface);border-color:var(--color-border)}html[data-theme='light'] .seasonal strong,html[data-theme='light'] .seasonal-note,html[data-theme='light'] .seasonal-description{color:var(--color-text)}html[data-theme='light'] .seasonal-price{color:var(--color-shop-ruby)}.card-action-button{background:var(--color-shop-saffron);border-color:var(--color-shop-saffron);color:var(--color-shop-ink);font-family:var(--font-body);letter-spacing:var(--letter-spacing-shop-action,.14em)}.card-action-button:hover:not(:disabled){background:var(--color-shop-ruby-hover);border-color:var(--color-shop-ruby-hover);color:var(--color-shop-ruby-ink)}`;
  const quantityStyles = `.card-action-button,.card-quantity-controls{margin-top:1rem;border-top:1px solid var(--color-border);padding-top:1rem}.card-quantity-controls{display:flex;align-items:center;justify-content:center;gap:0;width:100%;height:56px;background:transparent;color:var(--color-text);font-family:var(--font-shop-quantity)}.card-quantity-controls button{min-width:0;padding:6px 14px;border:0;background:transparent;color:var(--color-text);font-family:var(--font-body);font-size:var(--font-size-shop-quantity-button);font-weight:var(--font-weight-shop-quantity-button);letter-spacing:normal;text-transform:none;line-height:1;cursor:pointer;transition:color .2s ease;flex-shrink:0}.card-quantity-controls button:hover:not(:disabled){background:transparent;color:var(--color-shop-ruby)}.card-quantity-controls button:disabled{background:transparent;color:var(--color-text-muted);cursor:not-allowed;opacity:.72}.card-quantity-controls span{min-width:40px;flex:1;padding:6px 0;text-align:center;font-family:var(--font-shop-quantity);font-size:var(--font-size-shop-quantity);font-weight:var(--font-weight-shop-quantity)}`;
  const imageSources = ['data:', image?.source].filter(Boolean).join(' ');
  const nonce = globalThis.crypto.randomUUID().replaceAll('-', '');
  const bridge = `document.addEventListener('click',event=>{const target=event.target;if(!(target instanceof Element))return;const button=target.closest('[data-card-action]');if(button instanceof HTMLButtonElement){if(!button.disabled)parent.postMessage({type:'choc-card-action',action:button.dataset.cardAction},'*');return}parent.postMessage({type:'choc-card-action',action:'open'},'*')});`
    + `window.addEventListener('message',event=>{if(event.source!==parent)return;const data=event.data;if(!data||data.type!=='${CARD_STATE_MESSAGE}'||typeof data.buttonHtml!=='string')return;document.querySelectorAll('[data-card-button]').forEach(element=>{element.outerHTML=data.buttonHtml})});`;
  return `<!doctype html><html data-theme="${theme}"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src 'none'; img-src ${imageSources}; style-src 'unsafe-inline' https://fonts.googleapis.com; script-src 'nonce-${nonce}'; font-src https://fonts.gstatic.com; form-action 'none'; base-uri 'none'"><style>@import url('https://fonts.googleapis.com/css2?family=Alexandria:wght@300;400;500;600;700&family=Amiri:ital,wght@0,400;0,700;1,400&family=Cormorant+Garamond:wght@0,500;0,600;0,700;1,500;1,600&display=swap');*,*::before,*::after{box-sizing:border-box}html,body{margin:0;width:100%;height:100%;overflow:hidden}svg{display:block;max-width:100%;height:auto}${css}${themeStyles}${quantityStyles}</style><script nonce="${nonce}">${bridge}</script></head><body>${html}</body></html>`;
};
