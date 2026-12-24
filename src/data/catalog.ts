// Fichas verificadas contra las páginas oficiales de Seiko, Citizen y Casio (dic-2026).
// Precios: los del prototipo original, a confirmar por el local.
// `photo: 'real'` = foto oficial de la marca. `photo: 'ilustrativa'` = imagen genérica de otro reloj: reemplazar antes de publicar.

export type Brand = string;
export type Movement = 'Automático' | 'Solar' | 'Cuarzo';

export interface Product {
  id: string;
  brand: Brand;
  line: string;
  ref: string;
  nickname?: string;
  movement: Movement;
  style: 'Diver' | 'Deportivo' | 'Cronógrafo' | 'Vestir';
  price: number;
  featured: boolean;
  image: string;
  photo: 'real' | 'ilustrativa';
  blurb: string;
  specs: [string, string][];
  details: [string, string][];
}

export const PRODUCTS: Product[] = [
  {
    id: 'seiko-sne597',
    brand: 'Seiko',
    line: 'Prospex Solar Diver',
    ref: 'SNE597P1',
    nickname: 'Pure Black',
    movement: 'Solar',
    style: 'Diver',
    price: 525,
    featured: true,
    image: './img/seiko-sne597.webp',
    photo: 'real',
    blurb: 'Buceo de verdad, 200 metros, y no le tenés que cambiar la pila: se carga con cualquier luz y con la carga completa anda unos 10 meses.',
    specs: [['Caja', '41 mm · acero'], ['Calibre', 'V157 solar'], ['Agua', '200 m (diver)'], ['Bisel', 'Unidireccional']],
    details: [['Diámetro', '41 mm'], ['Espesor', '11,3 mm'], ['Largo entre asas', '48,8 mm'], ['Peso', '157 g'], ['Calibre', 'Seiko V157 (solar)'], ['Precisión', '±15 s por mes'], ['Reserva con carga completa', 'Unos 10 meses'], ['Hermeticidad', '200 m, norma diver'], ['Bisel', 'Unidireccional'], ['Corona y fondo', 'A rosca'], ['Luminiscencia', 'LumiBrite en agujas, índices y bisel'], ['Antimagnético', '4.800 A/m'], ['Malla', 'Acero, cierre triple con extensión'], ['Funciones', 'Fecha']],
  },
  {
    id: 'citizen-nk0030',
    brand: 'Citizen',
    line: 'Tsuyosa 60',
    ref: 'NK0030-51E',
    movement: 'Automático',
    style: 'Deportivo',
    price: 595,
    featured: true,
    image: './img/citizen-nk0030.webp',
    photo: 'real',
    blurb: 'El Tsuyosa en 37 mm y con el calibre nuevo de Citizen: si lo dejás el fin de semana en la mesa de luz, el lunes sigue en hora.',
    specs: [['Caja', '37 mm · acero'], ['Calibre', '8310 automático'], ['Reserva', '60 horas'], ['Cristal', 'Zafiro']],
    details: [['Diámetro', '37 mm'], ['Calibre', 'Citizen 8310 (automático)'], ['Reserva de marcha', '60 horas'], ['Cristal', 'Zafiro'], ['Esfera', 'Negra con efecto sol'], ['Luminiscencia', 'En agujas e índices'], ['Malla', 'Pulsera de acero']],
  },
  {
    id: 'casio-efs-s660pb',
    brand: 'Casio',
    line: 'Edifice',
    ref: 'EFS-S660PB-1A',
    movement: 'Solar',
    style: 'Cronógrafo',
    price: 295,
    featured: true,
    image: './img/casio-efs-s660pb.webp',
    photo: 'real',
    blurb: 'Cronógrafo solar con caja en gris oscuro, segundero rojo y cristal de zafiro. La mejor relación precio/terminación de la vidriera.',
    specs: [['Calibre', 'Solar · crono 1/20 s'], ['Cristal', 'Zafiro'], ['Agua', '100 m'], ['Correa', 'Resina']],
    details: [['Energía', 'Solar (Tough Solar)'], ['Cronógrafo', '1/20 de segundo'], ['Cristal', 'Zafiro'], ['Hermeticidad', '100 m'], ['Caja', 'Acero con IP gris'], ['Malla', 'Resina'], ['Detalle', 'Segundero central rojo']],
  },
  {
    id: 'seiko-ssa459',
    brand: 'Seiko',
    line: 'Presage Cocktail Time',
    ref: 'SSA459J1',
    nickname: 'Midnight Mockingbird',
    movement: 'Automático',
    style: 'Vestir',
    price: 495,
    featured: true,
    image: './img/seiko-ssa459.webp',
    photo: 'real',
    blurb: 'Esfera verde profunda con reserva de marcha a la vista y fondo transparente para ver el automático trabajando. Hecho en Japón.',
    specs: [['Caja', '40,5 mm · acero'], ['Calibre', '4R57 automático'], ['Reserva', '41 h con indicador'], ['Malla', 'Cuero']],
    details: [['Diámetro', '40,5 mm'], ['Espesor', '14,4 mm'], ['Calibre', 'Seiko 4R57 (automático con carga manual)'], ['Reserva de marcha', 'Unas 41 horas'], ['Rubíes', '29'], ['Funciones', 'Fecha con aguja, indicador de reserva'], ['Cristal', 'Hardlex abombado'], ['Fondo', 'Transparente, a rosca'], ['Hermeticidad', '5 bar'], ['Malla', 'Cuero vacuno'], ['Origen', 'Hecho en Japón']],
  },
  {
    id: 'citizen-nj0150',
    brand: 'Citizen',
    line: 'Tsuyosa',
    ref: 'NJ0150-56E',
    movement: 'Automático',
    style: 'Deportivo',
    price: 495,
    featured: false,
    image: './img/citizen-nj0150.webp',
    photo: 'real',
    blurb: 'El que puso de moda a la línea: 40 mm, pulsera integrada y esfera negra con efecto sol. Para todos los días.',
    specs: [['Caja', '40 mm · acero'], ['Calibre', '8210 automático'], ['Reserva', '42 horas'], ['Agua', '50 m']],
    details: [['Diámetro', '40 mm'], ['Calibre', 'Citizen 8210 (automático)'], ['Reserva de marcha', '42 horas'], ['Segundero', 'Con detención (hacking)'], ['Cristal', 'Zafiro'], ['Hermeticidad', '50 m'], ['Esfera', 'Negra con efecto sol'], ['Fecha', 'A las 3'], ['Malla', 'Pulsera de acero integrada']],
  },
  {
    id: 'casio-efk-200',
    brand: 'Casio',
    line: 'Edifice Automatic',
    ref: 'EFK-200',
    movement: 'Automático',
    style: 'Deportivo',
    price: 340,
    featured: false,
    image: './img/casio-efk-200.webp',
    photo: 'real',
    blurb: 'La forma más barata de tener un automático serio: caja chica, fondo transparente y 100 metros de hermeticidad.',
    specs: [['Calibre', 'Automático · 21.600 a/h'], ['Rubíes', '21'], ['Agua', '100 m (10 bar)'], ['Fondo', 'Transparente']],
    details: [['Diámetro', 'Unos 38 mm'], ['Calibre', 'Automático con carga manual'], ['Frecuencia', '21.600 alternancias por hora'], ['Rubíes', '21'], ['Segundero', 'Con detención (hacking)'], ['Hermeticidad', '10 bar (100 m)'], ['Fondo', 'Transparente'], ['Funciones', 'Fecha']],
  },
];

export interface Tier {
  name: string;
  /** Compras concretadas: desde cuántas y hasta cuántas. */
  from: number;
  to: number | null;
  pct: number;
  perks: string;
}

// Niveles con nombre de materiales de caja: de acero a platino. Suben con las compras.
// Mismos cortes que tier_pct() y tier_name() en la base: si cambian, cambiar los dos.
export const TIERS: Tier[] = [
  { name: 'Acero', from: 0, to: 0, pct: 0, perks: 'Tu primera compra con WELCOME10: 10% off.' },
  { name: 'Titanio', from: 1, to: 2, pct: 7, perks: '7% off en todo, siempre. Envío sin cargo en Rosario.' },
  { name: 'Oro', from: 3, to: 4, pct: 12, perks: 'Te avisamos antes cuando entra algo nuevo. Ajuste de malla sin cargo.' },
  { name: 'Platino', from: 5, to: null, pct: 18, perks: 'Una limpieza y control de hermeticidad por año, por nuestra cuenta.' },
];

export const tierFor = (purchases: number) => [...TIERS].reverse().find(t => purchases >= t.from) ?? TIERS[0];

export const FAQS: { q: string; a: string }[] = [
  {
    q: '¿Son originales?',
    a: 'Sí. Todos vienen con su caja, manual y tarjeta de garantía de la marca. Si querés, antes de pagar te mandamos fotos o video del reloj que te vas a llevar, con el número de serie.',
  },
  {
    q: '¿Puedo verlo en persona antes de comprar?',
    a: 'Sí, coordinamos por WhatsApp y lo ves en Rosario. Te lo probás, te ajustamos la malla y te lo llevás puesto.',
  },
  {
    q: '¿Cómo funciona el descuento del club?',
    a: 'Suma con cada compra que hacés con tu cuenta. Con la primera pasás a Titanio (7% off de ahí en más), con la tercera a Oro (12%) y con la quinta a Platino (18%). No tenés que hacer nada: el descuento aparece solo en el carrito.',
  },
  {
    q: '¿Cómo uso WELCOME10?',
    a: 'Lo escribís en el carrito en tu primera compra. No se suma al descuento del club: se aplica el que más te convenga.',
  },
  {
    q: '¿Hacen envíos?',
    a: 'En Rosario y alrededores entregamos en 24 a 48 hs hábiles. Al resto del país lo mandamos con seguro por el valor total y número de seguimiento.',
  },
  {
    q: '¿Automático, solar o cuarzo? ¿Cuál me conviene?',
    a: 'Si lo vas a usar todos los días y te gusta la mecánica, automático. Si lo usás de vez en cuando y no querés pensar en nada, solar: no lleva pila. Si dudás, escribinos y te mostramos los dos.',
  },
];

export const LINCE_URL = 'https://lince-automate.com.ar';
export const WHATSAPP_URL = 'https://wa.me/5493416163852';
export const INSTAGRAM_URL = 'https://instagram.com/getyourwatch.ros';
export const EMAIL = 'getyourwatch@gmail.com';

// Qué significa cada tipo de movimiento, en criollo.
export const MOVEMENT_NOTES: Record<Movement, { t: string; d: string }> = {
  Automático: {
    t: 'Se da cuerda solo, con el movimiento de tu muñeca',
    d: 'No lleva pila. Si lo usás todos los días, nunca se para. Si lo dejás quieto, anda hasta que se le acaba la reserva y después lo ponés en hora y listo. Conviene un service cada 4 a 6 años.',
  },
  Solar: {
    t: 'Se carga con cualquier luz, natural o artificial',
    d: 'Adentro tiene un cuarzo con una batería recargable, así que es tan preciso como un cuarzo y no hay que cambiarle la pila. Si lo guardás en un cajón, sacalo a la luz de vez en cuando.',
  },
  Cuarzo: {
    t: 'A pila, el más preciso y el que menos atención pide',
    d: 'Se le cambia la pila cada dos o tres años y no hay que hacer nada más.',
  },
};

export const IN_THE_BOX = ['Estuche original de la marca', 'Manual', 'Tarjeta de garantía de la marca', 'Envío en caja rígida y sellada'];
