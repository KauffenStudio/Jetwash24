import { format } from 'date-fns';
import { enGB, pt } from 'date-fns/locale';
import { resend, FROM_EMAIL, ADMIN_EMAIL } from '@/lib/resend';
import { BUSINESS, SITE_URL } from '@/lib/seo/business';
import { formatDateShort, formatDurationLabel } from '@/lib/utils';

export type EmailLocale = 'pt' | 'en';

export type BookingWithDetails = {
  id: string;
  startTime: string;
  endTime: string;
  date: Date | string;
  vehicleSize: string;
  vehicleAdjustment: number;
  couponCode: string | null;
  discountAmount: number;
  totalDuration: number;
  totalPrice: number;
  depositAmount: number;
  remainingAmount: number;
  customer: { name: string; email: string; phone: string; carModel: string; licensePlate: string; notes: string | null };
  service: { namePt: string; nameEn: string };
  addons: { addon: { namePt: string; nameEn: string; price: number } }[];
};

/**
 * Send the customer confirmation + admin notification emails for a booking.
 * Called once a booking is confirmed (after deposit payment, or directly when
 * Stripe is not configured). The customer email is written in the language
 * the booking was made in. Failures are logged, never thrown.
 */
export async function sendBookingEmails(
  booking: BookingWithDetails,
  locale: EmailLocale = 'pt'
): Promise<void> {
  const dateStr = formatDateShort(toDate(booking.date));
  const ref = bookingRef(booking.id);

  await send('Customer', booking.id, {
    from: FROM_EMAIL,
    to: booking.customer.email,
    // noreply@ is not read: a customer who hits Reply reaches the business.
    reply_to: ADMIN_EMAIL,
    subject:
      locale === 'pt'
        ? `Obrigado pela sua reserva! ${dateStr} às ${booking.startTime} — JetWash24`
        : `Thank you for your booking! ${dateStr} at ${booking.startTime} — JetWash24`,
    html: buildCustomerEmailHtml(booking, locale),
  });

  await send('Admin', booking.id, {
    from: FROM_EMAIL,
    to: ADMIN_EMAIL,
    reply_to: booking.customer.email,
    subject: `Nova Reserva — ${booking.customer.name} | ${dateStr} ${booking.startTime} (${ref})`,
    html: buildAdminEmailHtml(booking, dateStr, locale),
  });
}

type EmailPayload = { from: string; to: string; reply_to?: string; subject: string; html: string };

// Resend reports a rejected send (unverified domain, bad key, quota) through
// the returned `error`, not by throwing — so both paths must be checked or
// the failure is silent.
async function send(label: string, bookingId: string, payload: EmailPayload): Promise<void> {
  try {
    const { error } = await resend.emails.send(payload);
    if (error) console.error(`${label} email rejected by Resend (booking ${bookingId}):`, error);
  } catch (err) {
    console.error(`${label} email failed (booking ${bookingId}):`, err);
  }
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

const GOLD = '#C9A84C';
const INK = '#0A0A0A';
const MUTED = '#737373';
const BODY = '#404040';
const LINE = '#E8E8E8';

const WHATSAPP_URL = `https://wa.me/${BUSINESS.telephone.replace(/\D/g, '')}`;
const PHONE_DISPLAY = '+351 928 380 478';
const ADDRESS_LINE = `${BUSINESS.address.streetAddress}, ${BUSINESS.address.postalCode} ${BUSINESS.address.addressLocality}, Algarve`;

const VEHICLE_SIZE_LABEL: Record<EmailLocale, Record<string, string>> = {
  pt: { SMALL: 'Pequeno', MEDIUM: 'Médio', SUV: 'SUV', LARGE: 'Grande', SUPERCAR: 'Supercarro' },
  en: { SMALL: 'Small', MEDIUM: 'Medium', SUV: 'SUV', LARGE: 'Large', SUPERCAR: 'Supercar' },
};

/** Short, human-friendly reference shared by both emails. */
function bookingRef(id: string): string {
  return `JW-${id.slice(-6).toUpperCase()}`;
}

function toDate(date: Date | string): Date {
  return date instanceof Date ? date : new Date(date);
}

function money(amount: number, locale: EmailLocale): string {
  return new Intl.NumberFormat(locale === 'pt' ? 'pt-PT' : 'en-GB', {
    style: 'currency',
    currency: 'EUR',
  }).format(amount);
}

/** Customer-supplied text goes into HTML: never let it carry markup. */
function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/** "Add to Google Calendar" link, in Lisbon time. */
function calendarUrl(booking: BookingWithDetails, locale: EmailLocale): string {
  const day = format(toDate(booking.date), 'yyyyMMdd');
  const hhmm = (t: string) => t.replace(':', '') + '00';
  const service = locale === 'pt' ? booking.service.namePt : booking.service.nameEn;
  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `JetWash24 — ${service}`,
    dates: `${day}T${hhmm(booking.startTime)}/${day}T${hhmm(booking.endTime)}`,
    ctz: 'Europe/Lisbon',
    location: `JetWash24, ${ADDRESS_LINE}`,
    details:
      locale === 'pt'
        ? `Referência ${bookingRef(booking.id)}. WhatsApp: ${PHONE_DISPLAY}`
        : `Reference ${bookingRef(booking.id)}. WhatsApp: ${PHONE_DISPLAY}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

function row(label: string, value: string, opts: { strong?: boolean; color?: string; size?: number; last?: boolean } = {}): string {
  const border = opts.last ? '' : `border-bottom: 1px solid ${LINE};`;
  return `
          <tr>
            <td style="padding: 10px 0; ${border} color: ${MUTED}; font-size: 14px; vertical-align: top;">${label}</td>
            <td style="padding: 10px 0; ${border} text-align: right; font-size: ${opts.size ?? 14}px; color: ${opts.color ?? INK}; ${opts.strong === false ? '' : 'font-weight: bold;'}">${value}</td>
          </tr>`;
}

function sectionTitle(text: string): string {
  return `<p style="margin: 28px 0 4px; font-size: 12px; letter-spacing: 1.5px; text-transform: uppercase; color: ${GOLD}; font-weight: bold;">${text}</p>`;
}

function button(href: string, label: string, primary: boolean): string {
  const style = primary
    ? `background: ${INK}; color: #ffffff; border: 1px solid ${INK};`
    : `background: #ffffff; color: ${INK}; border: 1px solid ${INK};`;
  return `<a href="${href}" style="display: inline-block; ${style} text-decoration: none; padding: 12px 20px; border-radius: 6px; font-size: 14px; font-weight: bold; margin: 0 8px 8px 0;">${label}</a>`;
}

// ─── Customer email ───────────────────────────────────────────────────────────

const COPY = {
  pt: {
    title: 'Reserva confirmada',
    preheader: (date: string, time: string) => `A sua reserva para ${date} às ${time} está confirmada. Obrigado!`,
    heading: (name: string) => `Obrigado pela sua reserva, ${name}!`,
    intro: 'Recebemos a sua marcação e o seu horário está garantido. Deixamos aqui todos os detalhes — guarde este email para o dia.',
    ref: 'Referência',
    when: 'A sua marcação',
    date: 'Data',
    time: 'Hora',
    duration: 'Duração estimada',
    car: 'O seu carro',
    model: 'Modelo',
    plate: 'Matrícula',
    size: 'Tamanho',
    price: 'Serviço e preço',
    sizeSurcharge: 'Acréscimo de tamanho',
    total: 'Total',
    discount: (code: string) => `Desconto ${code}`.trim(),
    deposit: 'Sinal pago online',
    remaining: 'A pagar no local',
    payOnSite: 'O restante paga-se no fim do serviço: dinheiro, cartão ou MB Way.',
    notes: 'As suas notas',
    where: 'Onde estamos',
    nearby: 'A 3 minutos a pé do Algarve Shopping.',
    maps: 'Abrir no Google Maps',
    calendar: 'Adicionar ao calendário',
    change: 'Precisa de mudar alguma coisa?',
    changeBody: 'Para remarcar ou tirar dúvidas, fale connosco pelo WhatsApp ou responda a este email.',
    whatsapp: 'Falar no WhatsApp',
    policyDeposit: (dep: string) => `O sinal de ${dep} é descontado no total e não é reembolsável em caso de falta sem aviso.`,
    policyNoDeposit: 'Se não puder vir, avise-nos com pelo menos 12 horas de antecedência.',
    signoff: 'Até breve,',
    team: 'Equipa JetWash24',
    rights: 'Todos os direitos reservados.',
  },
  en: {
    title: 'Booking confirmed',
    preheader: (date: string, time: string) => `Your booking for ${date} at ${time} is confirmed. Thank you!`,
    heading: (name: string) => `Thank you for your booking, ${name}!`,
    intro: 'We have received your booking and your slot is secured. Here are all the details — keep this email for the day.',
    ref: 'Reference',
    when: 'Your appointment',
    date: 'Date',
    time: 'Time',
    duration: 'Estimated duration',
    car: 'Your car',
    model: 'Model',
    plate: 'Licence plate',
    size: 'Size',
    price: 'Service and price',
    sizeSurcharge: 'Vehicle size surcharge',
    total: 'Total',
    discount: (code: string) => `${code} discount`.trim(),
    deposit: 'Deposit paid online',
    remaining: 'To pay on site',
    payOnSite: 'The balance is paid once the service is finished: cash, card or MB Way.',
    notes: 'Your notes',
    where: 'Where to find us',
    nearby: 'A 3-minute walk from Algarve Shopping.',
    maps: 'Open in Google Maps',
    calendar: 'Add to calendar',
    change: 'Need to change anything?',
    changeBody: 'To reschedule or ask a question, message us on WhatsApp or simply reply to this email.',
    whatsapp: 'Message us on WhatsApp',
    policyDeposit: (dep: string) => `The ${dep} deposit is deducted from the total and is non-refundable for a no-show without notice.`,
    policyNoDeposit: 'If you can’t make it, please let us know at least 12 hours in advance.',
    signoff: 'See you soon,',
    team: 'The JetWash24 team',
    rights: 'All rights reserved.',
  },
} as const;

function buildCustomerEmailHtml(booking: BookingWithDetails, locale: EmailLocale): string {
  const c = COPY[locale];
  const date = toDate(booking.date);
  const longDate =
    locale === 'pt'
      ? format(date, "EEEE, d 'de' MMMM 'de' yyyy", { locale: pt })
      : format(date, 'EEEE d MMMM yyyy', { locale: enGB });
  const firstName = esc(booking.customer.name.trim().split(/\s+/)[0] ?? booking.customer.name);
  const serviceName = locale === 'pt' ? booking.service.namePt : booking.service.nameEn;
  const addonsTotal = booking.addons.reduce((sum, a) => sum + a.addon.price, 0);
  // totalPrice is after the discount; add it back to recover the list price.
  const servicePrice = booking.totalPrice + booking.discountAmount - booking.vehicleAdjustment - addonsTotal;
  const hasDeposit = booking.depositAmount > 0;
  const sizeLabel = VEHICLE_SIZE_LABEL[locale][booking.vehicleSize] ?? booking.vehicleSize;

  const priceRows = [
    row(esc(serviceName), money(servicePrice, locale), { strong: false }),
    booking.vehicleAdjustment > 0
      ? row(`${c.sizeSurcharge} (${sizeLabel})`, `+${money(booking.vehicleAdjustment, locale)}`, { strong: false })
      : '',
    ...booking.addons.map((a) =>
      row(esc(locale === 'pt' ? a.addon.namePt : a.addon.nameEn), `+${money(a.addon.price, locale)}`, { strong: false })
    ),
    booking.discountAmount > 0
      ? row(c.discount(booking.couponCode ?? ''), `−${money(booking.discountAmount, locale)}`, { color: '#16A34A' })
      : '',
    row(c.total, money(booking.totalPrice, locale), { size: 16, last: !hasDeposit }),
    hasDeposit ? row(c.deposit, `−${money(booking.depositAmount, locale)}`, { color: '#16A34A' }) : '',
    hasDeposit ? row(c.remaining, money(booking.remainingAmount, locale), { size: 18, color: GOLD, last: true }) : '',
  ].join('');

  return `<!DOCTYPE html>
<html lang="${locale}">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${c.title}</title>
</head>
<body style="margin: 0; padding: 0; background: #F3F3F3; font-family: Arial, Helvetica, sans-serif;">
  <div style="display: none; max-height: 0; overflow: hidden; opacity: 0;">${c.preheader(formatDateShort(date), booking.startTime)}</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #F3F3F3;">
    <tr>
      <td align="center" style="padding: 24px 12px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width: 600px; background: #ffffff; border-radius: 8px; overflow: hidden;">

          <tr>
            <td style="background: ${INK}; padding: 28px 32px; text-align: center;">
              <p style="margin: 0; color: ${GOLD}; font-size: 24px; font-weight: bold; letter-spacing: 3px;">JETWASH24</p>
              <p style="margin: 6px 0 0; color: #ffffff; font-size: 13px; letter-spacing: 1px;">DETAILING · GUIA, ALBUFEIRA</p>
            </td>
          </tr>

          <tr>
            <td style="padding: 32px 32px 8px;">
              <h1 style="margin: 0 0 12px; color: ${INK}; font-size: 24px; line-height: 1.3;">${c.heading(firstName)}</h1>
              <p style="margin: 0 0 16px; color: ${BODY}; font-size: 15px; line-height: 1.6;">${c.intro}</p>
              <p style="margin: 0; display: inline-block; background: #FAF6EA; border: 1px solid ${GOLD}; border-radius: 4px; padding: 6px 12px; font-size: 13px; color: ${INK};">
                ${c.ref}: <strong>${bookingRef(booking.id)}</strong>
              </p>

              ${sectionTitle(c.when)}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${row(c.date, longDate.charAt(0).toUpperCase() + longDate.slice(1))}
                ${row(c.time, `${booking.startTime} – ${booking.endTime}`)}
                ${row(c.duration, formatDurationLabel(booking.totalDuration, locale), { last: true })}
              </table>

              ${sectionTitle(c.car)}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${row(c.model, esc(booking.customer.carModel))}
                ${row(c.plate, esc(booking.customer.licensePlate))}
                ${row(c.size, sizeLabel, { last: true })}
              </table>

              ${sectionTitle(c.price)}
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                ${priceRows}
              </table>
              ${hasDeposit ? `<p style="margin: 8px 0 0; color: ${MUTED}; font-size: 13px; line-height: 1.5;">${c.payOnSite}</p>` : ''}

              ${booking.customer.notes ? `
              ${sectionTitle(c.notes)}
              <p style="margin: 0; color: ${BODY}; font-size: 14px; line-height: 1.5; white-space: pre-line;">${esc(booking.customer.notes)}</p>` : ''}

              ${sectionTitle(c.where)}
              <p style="margin: 0 0 4px; color: ${INK}; font-size: 15px; font-weight: bold;">JetWash24 Detailing</p>
              <p style="margin: 0 0 4px; color: ${BODY}; font-size: 14px;">${ADDRESS_LINE}</p>
              <p style="margin: 0 0 16px; color: ${MUTED}; font-size: 13px;">${c.nearby}</p>
              ${button(BUSINESS.googleMapsUrl, c.maps, true)}
              ${button(calendarUrl(booking, locale), c.calendar, false)}
            </td>
          </tr>

          <tr>
            <td style="padding: 16px 32px 32px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background: #F7F7F7; border-radius: 6px;">
                <tr>
                  <td style="padding: 20px;">
                    <p style="margin: 0 0 6px; color: ${INK}; font-size: 15px; font-weight: bold;">${c.change}</p>
                    <p style="margin: 0 0 14px; color: ${BODY}; font-size: 14px; line-height: 1.5;">${c.changeBody}</p>
                    <a href="${WHATSAPP_URL}" style="display: inline-block; background: #25D366; color: #ffffff; text-decoration: none; padding: 10px 18px; border-radius: 6px; font-size: 14px; font-weight: bold;">${c.whatsapp} · ${PHONE_DISPLAY}</a>
                    <p style="margin: 14px 0 0; color: ${MUTED}; font-size: 12px; line-height: 1.5;">
                      ${hasDeposit ? c.policyDeposit(money(booking.depositAmount, locale)) : c.policyNoDeposit}
                    </p>
                  </td>
                </tr>
              </table>
              <p style="margin: 24px 0 0; color: ${BODY}; font-size: 15px; line-height: 1.5;">${c.signoff}<br><strong style="color: ${INK};">${c.team}</strong></p>
            </td>
          </tr>

          <tr>
            <td style="background: ${INK}; padding: 20px 32px; text-align: center;">
              <p style="margin: 0 0 6px; font-size: 12px;"><a href="${SITE_URL}/${locale}" style="color: ${GOLD}; text-decoration: none;">jetwash24.com</a></p>
              <p style="margin: 0; color: ${MUTED}; font-size: 11px;">© ${new Date().getFullYear()} JetWash24 Detailing · ${ADDRESS_LINE}. ${c.rights}</p>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

// ─── Admin email ──────────────────────────────────────────────────────────────

function buildAdminEmailHtml(booking: BookingWithDetails, dateStr: string, locale: EmailLocale): string {
  const addonsNames = booking.addons.map((a) => esc(a.addon.namePt)).join(', ') || 'Nenhum';
  const hasDeposit = booking.depositAmount > 0;
  const cell = `padding: 8px 0; color: ${MUTED};`;
  return `<!DOCTYPE html>
<html lang="pt">
<head><meta charset="UTF-8"><title>Nova Reserva</title></head>
<body style="font-family: Arial, Helvetica, sans-serif; background: #f5f5f5; margin: 0; padding: 20px;">
  <div style="max-width: 500px; margin: 0 auto; background: #fff; border-radius: 8px; padding: 32px;">
    <h2 style="color: ${INK}; margin: 0 0 4px;">Nova Reserva — JetWash24</h2>
    <p style="color: ${MUTED}; margin: 0 0 20px; font-size: 13px;">${bookingRef(booking.id)} · cliente fala ${locale === 'pt' ? 'português' : 'inglês'}</p>
    <table style="width: 100%; border-collapse: collapse;">
      <tr><td style="${cell}">Data:</td><td style="padding: 8px 0; font-weight: bold;">${dateStr}</td></tr>
      <tr><td style="${cell}">Hora:</td><td style="padding: 8px 0; font-weight: bold;">${booking.startTime} – ${booking.endTime}</td></tr>
      <tr><td style="${cell}">Serviço:</td><td style="padding: 8px 0; font-weight: bold;">${esc(booking.service.namePt)}</td></tr>
      <tr><td style="${cell}">Extras:</td><td style="padding: 8px 0;">${addonsNames}</td></tr>
      <tr><td style="${cell}">Cliente:</td><td style="padding: 8px 0;">${esc(booking.customer.name)}</td></tr>
      <tr><td style="${cell}">Email:</td><td style="padding: 8px 0;">${esc(booking.customer.email)}</td></tr>
      <tr><td style="${cell}">Telefone:</td><td style="padding: 8px 0;">${esc(booking.customer.phone)}</td></tr>
      <tr><td style="${cell}">Carro:</td><td style="padding: 8px 0;">${esc(booking.customer.carModel)} (${VEHICLE_SIZE_LABEL.pt[booking.vehicleSize] ?? booking.vehicleSize})</td></tr>
      <tr><td style="${cell}">Matrícula:</td><td style="padding: 8px 0;">${esc(booking.customer.licensePlate)}</td></tr>
      <tr><td style="${cell}">Duração:</td><td style="padding: 8px 0;">${formatDurationLabel(booking.totalDuration, 'pt')}</td></tr>
      ${booking.discountAmount > 0 ? `<tr><td style="${cell}">Desconto:</td><td style="padding: 8px 0; color: #16A34A; font-weight: bold;">−${money(booking.discountAmount, 'pt')} (${esc(booking.couponCode ?? '')})</td></tr>` : ''}
      <tr><td style="${cell} font-weight: bold;">Total:</td><td style="padding: 8px 0; font-weight: bold; color: ${GOLD}; font-size: 18px;">${money(booking.totalPrice, 'pt')}</td></tr>
      ${hasDeposit ? `<tr><td style="${cell}">Sinal pago:</td><td style="padding: 8px 0; color: #16A34A; font-weight: bold;">${money(booking.depositAmount, 'pt')}</td></tr>
      <tr><td style="${cell}">A receber no local:</td><td style="padding: 8px 0; font-weight: bold;">${money(booking.remainingAmount, 'pt')}</td></tr>` : ''}
    </table>
    ${booking.customer.notes ? `<p style="margin-top: 16px; color: #525252;"><strong>Notas:</strong> ${esc(booking.customer.notes)}</p>` : ''}
    <p style="margin-top: 20px; color: ${MUTED}; font-size: 12px;">Responder a este email escreve diretamente ao cliente.</p>
  </div>
</body>
</html>`;
}
