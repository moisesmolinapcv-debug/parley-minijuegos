// rewards.js — Vitrina de PREMIOS DEMO (#/premios, Fase 6, D-08, D-13).
// Catálogo ficticio canjeable con Fichas Parley (sin valor monetario, sin sorteos ni envíos físicos).
// Respeta pausa voluntaria y saldo, genera comprobante demo inmediato y lo persiste en localStorage.
import { h, section, fmt, fmtDateTime } from '../ui/dom.js';
import { icon } from '../ui/icons.js';
import { canRedeemDemoReward } from '../../rules/rewards.js';
import { hrefFor } from '../router.js';
import { backButton } from './common.js';
import { announce, toast } from '../ui/fx.js';
import { confirmModal } from '../ui/modal.js';
import premioDemoSvg from '../../assets/fase6/premio-demo.svg';
import comprobanteDemoSvg from '../../assets/fase6/comprobante-demo.svg';

const CATEGORY_LABELS = Object.freeze({
  merch: 'Indumentaria demo',
  estadio: 'Estadio demo',
  experiencia: 'Experiencia demo',
  coleccion: 'Colección demo',
});

function receiptCard(receipt, { latest = false } = {}) {
  return h('article', {
    class: 'f6-recibo',
    'data-f6': latest ? 'latest-receipt' : 'receipt-item',
    'data-receipt-id': receipt.receiptId,
  },
  h('div', { class: 'f6-recibo__cabecera' },
    h('img', { class: 'f6-recibo__arte', src: comprobanteDemoSvg, alt: '', width: 52, height: 52 }),
    h('div', {},
      h('span', { class: 'etiqueta-demo' }, receipt.badge || 'PREMIO DEMO'),
      h('h3', { class: 'f6-recibo__titulo' }, receipt.title))),
  h('code', { class: 'f6-recibo__codigo', 'data-f6': 'receipt-code' }, receipt.receiptId),
  h('dl', { class: 'f6-recibo__datos' },
    h('div', { class: 'f6-recibo__fila' }, h('dt', {}, 'Jugador'), h('dd', {}, receipt.nickname)),
    h('div', { class: 'f6-recibo__fila' }, h('dt', {}, 'Canjeado por'), h('dd', {}, `${fmt(receipt.costFichas)} Fichas Parley`)),
    h('div', { class: 'f6-recibo__fila' }, h('dt', {}, 'Fecha'), h('dd', {}, fmtDateTime(receipt.redeemedAt)))),
  h('p', { class: 'f6-recibo__aviso' }, receipt.disclaimer));
}

function rewardCard(item, { balance, paused, count, onRedeem }) {
  const check = canRedeemDemoReward(item, { balance, paused });
  const cls = check.ok
    ? (count > 0 ? 'f6-premio-card f6-premio-card--canjeado' : 'f6-premio-card f6-premio-card--disponible')
    : 'f6-premio-card f6-premio-card--insuficiente';

  let statusEl = null;
  if (paused) {
    statusEl = h('span', { class: 'f6-premio-card__estado f6-premio-card__estado--falta' }, 'Pausa voluntaria activa');
  } else if (!check.ok && check.reason === 'insufficient-fichas') {
    statusEl = h('span', { class: 'f6-premio-card__estado f6-premio-card__estado--falta' }, `Te faltan ${fmt(check.missing)} fichas`);
  } else if (count > 0) {
    statusEl = h('span', { class: 'f6-premio-card__estado' }, `✓ Canjeado (${count})`);
  }

  return h('article', { class: cls, 'data-f6': 'reward-card', 'data-reward-id': item.id },
    h('div', { class: 'f6-premio-card__top' },
      icon(item.icon, { cls: 'f6-premio-card__arte' }),
      h('span', { class: 'etiqueta' }, CATEGORY_LABELS[item.category] ?? 'Premio demo')),
    h('div', { class: 'f6-premio-card__cuerpo' },
      h('h3', { class: 'f6-premio-card__titulo' }, item.title),
      h('p', { class: 'f6-premio-card__desc' }, item.description)),
    h('div', { class: 'f6-premio-card__pie' },
      h('span', { class: 'f6-premio-card__precio' }, icon('ficha', { cls: '' }), `${fmt(item.costFichas)} fichas`),
      statusEl,
      h('button', {
        type: 'button',
        class: check.ok ? 'btn btn--cta btn--bloque' : 'btn btn--fantasma btn--bloque',
        disabled: !check.ok,
        'data-f6': 'redeem',
        'data-reward-id': item.id,
        'data-fk': `redeem-${item.id}`,
        onclick: () => onRedeem(item),
      }, check.ok ? `Canjear · ${fmt(item.costFichas)} fichas` : (paused ? 'En pausa' : 'Fichas insuficientes'))));
}

export function rewardsScreen(app) {
  const { platform } = app;
  const heading = h('h1', { tabindex: '-1' }, 'Premios Demo');
  const liveBox = h('div', { class: 'sr-only', role: 'status', 'aria-live': 'polite' });
  const bodyEl = h('div', { class: 'f6-premios' });
  let latestReceipt = null;

  async function onRedeem(item) {
    const v = platform.view();
    const check = canRedeemDemoReward(item, { balance: v.balance, paused: v.pause.active });
    if (!check.ok) {
      const msg = check.reason === 'paused'
        ? 'No puedes canjear mientras tengas la pausa voluntaria activa.'
        : `Te faltan ${fmt(check.missing ?? 0)} Fichas Parley para este premio demo.`;
      liveBox.textContent = msg;
      announce(msg);
      return;
    }
    const ok = await confirmModal({
      title: `¿Canjear ${item.title}?`,
      body: [
        h('p', {}, `Se descontarán ${fmt(item.costFichas)} Fichas Parley de tu saldo.`),
        h('p', { class: 'nota' }, 'PREMIO DEMO: Premio de demostración. No se entrega y no tiene valor comercial.'),
      ],
      yes: `Canjear · ${fmt(item.costFichas)}`,
      no: 'Cancelar',
      yesVariant: 'btn--cta',
    });
    if (!ok) return;
    const res = platform.rewards.redeem(item.id);
    if (!res.ok) {
      const msg = res.reason === 'paused'
        ? 'No puedes canjear mientras tengas la pausa voluntaria activa.'
        : `Te faltan ${fmt(res.missing ?? 0)} Fichas Parley para este premio demo.`;
      liveBox.textContent = msg;
      announce(msg);
      return;
    }
    latestReceipt = res.receipt;
    const msg = `¡Listo! Canjeaste ${item.title} (PREMIO DEMO). Esto es una demostración: no vas a recibir ningún producto.`;
    liveBox.textContent = msg;
    announce(msg);
    toast({ title: 'Canje demo registrado', text: 'Esto es una demostración: no se entrega ningún producto.', kind: 'premio', iconName: 'trofeo' });
    update(platform.view());
  }

  const sec = section(bodyEl, (d) => {
    const counts = new Map();
    for (const r of d.redeemed) counts.set(r.rewardId, (counts.get(r.rewardId) ?? 0) + 1);

    return [
      h('section', { class: 'f6-cabecera', 'aria-label': 'Vitrina de Premios Demo' },
        h('img', { class: 'f6-cabecera__arte', src: premioDemoSvg, alt: '', width: 60, height: 60 }),
        h('div', { class: 'f6-cabecera__cuerpo' },
          h('h2', { class: 'f6-cabecera__titulo' }, 'Vitrina Liga Estelar'),
          h('p', { class: 'f6-cabecera__sub' }, 'Canje simulado con Fichas Parley. No pedimos dirección ni datos personales.'),
          h('div', { class: 'f6-cabecera__etiquetas' },
            h('span', { class: 'etiqueta' }, `Saldo: ${fmt(d.balance)} fichas`)))),
      h('div', { class: 'f6-aviso-demo', role: 'note', 'data-f6': 'rewards-banner' },
        h('div', { class: 'f6-aviso-demo__fila' },
          h('span', { class: 'etiqueta-demo' }, 'PREMIO DEMO'),
          h('strong', {}, 'Premio de demostración. No se entrega y no tiene valor comercial.')),
        h('p', {}, 'Todos los artículos son inventados de la Liga Estelar Parley. No hay sorteos ni premios en dinero.')),
      d.latest
        ? h('section', { class: 'panel f6-recibos', 'aria-labelledby': 'f6-ultimo-recibo-t' },
          h('h2', { id: 'f6-ultimo-recibo-t', class: 'panel__titulo' }, icon('check'), '¡Listo! Tu comprobante demo'),
          receiptCard(d.latest, { latest: true }))
        : null,
      h('section', { class: 'f6-premios', 'aria-labelledby': 'f6-catalogo-t' },
        h('div', { class: 'cabecera-seccion' },
          h('h2', { id: 'f6-catalogo-t', class: 'panel__titulo' }, icon('estrella'), 'Catálogo de demostración'),
          h('a', { class: 'enlace', href: hrefFor('ranking'), 'data-f6': 'open-ranking' }, 'Ver ranking semanal')),
        h('div', { class: 'f6-catalogo', 'data-f6': 'rewards-catalog' },
          d.catalog.map((item) => rewardCard(item, {
            balance: d.balance,
            paused: d.paused,
            count: counts.get(item.id) ?? 0,
            onRedeem,
          })))),
      h('section', { class: 'panel f6-recibos', 'aria-labelledby': 'f6-recibos-t', 'data-f6': 'receipts-section' },
        h('div', { class: 'cabecera-seccion' },
          h('h2', { id: 'f6-recibos-t', class: 'panel__titulo' }, icon('trofeo'), 'Mis comprobantes demo'),
          h('small', {}, `${d.redeemed.length} ${d.redeemed.length === 1 ? 'canje' : 'canjes'}`)),
        d.redeemed.length === 0
          ? h('p', { class: 'f6-vacio', 'data-f6': 'receipts-empty' }, 'Todavía no has canjeado ningún premio demo. Cuando canjees uno, su comprobante aparecerá aquí.')
          : h('div', { class: 'f6-recibos', 'data-f6': 'receipts-list' },
            d.redeemed.map((rec) => receiptCard(rec)))),
    ];
  });

  const el = h('div', { class: 'contenedor subpantalla f6-pantalla' },
    h('div', { class: 'subcabecera' }, backButton(), heading),
    liveBox,
    bodyEl);

  function update(v) {
    sec.update({
      balance: v.balance,
      paused: v.pause.active,
      catalog: platform.rewards.catalog(),
      redeemed: platform.rewards.redeemed(),
      latest: latestReceipt,
    });
  }

  return { el, title: 'Premios Demo · Mini Juegos Parley', update, focusTarget: heading };
}
