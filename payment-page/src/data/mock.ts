/**
 * Sample data used while there is no backend. Swap these for API calls later.
 * All money values are Ghana Cedis (GHS) and are formatted with formatGHS().
 */
import type {
  Category,
  ChatMessage,
  CompletedJob,
  Listing,
  MenuItem,
  Order,
  Rider,
  Story,
  Vendor,
} from './types';

const img = {
  ndole: require('../../assets/images/ndole.jpg'),
  noodle: require('../../assets/images/noodle.jpg'),
  suya: require('../../assets/images/suya.jpg'),
  ndoleSmall: require('../../assets/images/ndole-s.jpg'),
  chez: require('../../assets/images/chez.jpg'),
  pizza: require('../../assets/images/pizza.jpg'),
};

const INK = '#15173A';
const LIME = '#D7F25A';
const CORAL = '#C93A22';
const CREAM = '#F6F3EE';

/** DEMO: the vehicle of the rider shown on a buyer's tracking screen. In production this comes with the order. */
export const demoRiderVehicle: 'On foot' | 'Bicycle' | 'Motorbike' = 'Motorbike';

/** The store the vendor app is "logged in" as in the demo. */
export const MY_VENDOR_ID = 'ndole';

export const campuses = [
  'University of Ghana, Legon',
  'KNUST, Kumasi',
  'University of Cape Coast',
  'University of Education, Winneba',
  'University for Development Studies',
  'GIMPA',
  'Ashesi University',
  'UPSA',
];

export const pickupSpots = [
  'Hall A',
  'Hall B',
  'Hall C',
  'Library, front entrance',
  'Science block',
  'Main gate',
  'Sports complex',
];

export const paymentMethods = ['MTN MoMo', 'Telecel Cash', 'AirtelTigo Cash', 'Card', 'Cash on delivery'];

export const categories: { key: 'all' | Category | 'marketplace'; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'food', label: 'Food' },
  { key: 'groceries', label: 'Groceries' },
  { key: 'books', label: 'Books' },
  { key: 'gadgets', label: 'Gadgets' },
  { key: 'fashion', label: 'Fashion' },
];

export const vendors: Vendor[] = [
  {
    id: 'ndole',
    name: 'Ndolé Express',
    tagline: 'Cameroonian · African · Popular',
    category: 'food',
    rating: 4.8,
    reviews: 1240,
    eta: '20–30 min',
    deliveryFee: 5,
    badge: '20% off',
    hero: img.ndole,
    avatar: img.ndoleSmall,
    icon: 'coffee',
    tint: CORAL,
    tintText: '#FFFFFF',
    location: 'Hall A food court, stall 4',
    open: true,
  },
  {
    id: 'chez-wou',
    name: 'Chez Wou',
    tagline: 'Asian · Noodles · Soups',
    category: 'food',
    rating: 4.6,
    reviews: 860,
    eta: '15–25 min',
    deliveryFee: 4,
    hero: img.noodle,
    avatar: img.chez,
    icon: 'coffee',
    tint: INK,
    tintText: LIME,
    location: 'Hall B, ground floor',
    open: true,
  },
  {
    id: 'suya-grill',
    name: 'Suya Grill',
    tagline: 'Grill · Street food',
    category: 'food',
    rating: 4.7,
    reviews: 540,
    eta: '10–20 min',
    deliveryFee: 3,
    avatar: img.suya,
    icon: 'sun',
    tint: '#E8A33D',
    tintText: INK,
    location: 'Main gate, left side',
    open: true,
  },
  {
    id: 'pizza',
    name: 'Pizza Douala',
    tagline: 'Pizza · Fast food',
    category: 'food',
    rating: 4.4,
    reviews: 320,
    eta: '25–35 min',
    deliveryFee: 6,
    badge: 'Free garlic bread',
    avatar: img.pizza,
    icon: 'pie-chart',
    tint: '#7A2F22',
    tintText: '#FFFFFF',
    location: 'Sports complex, kiosk 2',
    open: false,
  },
  {
    id: 'campus-mart',
    name: 'Campus Mart',
    tagline: 'Groceries · Snacks · Toiletries',
    category: 'groceries',
    rating: 4.5,
    reviews: 410,
    eta: '20–30 min',
    deliveryFee: 5,
    icon: 'shopping-cart',
    tint: LIME,
    tintText: INK,
    location: 'Hall C, ground floor',
    open: true,
  },
  {
    id: 'book-nook',
    name: 'Book Nook',
    tagline: 'Books & stationery',
    category: 'books',
    rating: 4.9,
    reviews: 210,
    eta: '30–40 min',
    deliveryFee: 5,
    icon: 'book',
    tint: LIME,
    tintText: INK,
    location: 'Library annex',
    open: true,
  },
  {
    id: 'tech-corner',
    name: 'Tech Corner',
    tagline: 'Gadgets & accessories',
    category: 'gadgets',
    rating: 4.6,
    reviews: 150,
    eta: '30–40 min',
    deliveryFee: 5,
    icon: 'smartphone',
    tint: '#26284F',
    tintText: LIME,
    location: 'Science block, room 12',
    open: true,
  },
  {
    id: 'thrift-hub',
    name: 'Thrift Hub',
    tagline: 'Fashion · Second-hand',
    category: 'fashion',
    rating: 4.3,
    reviews: 98,
    eta: '35–45 min',
    deliveryFee: 5,
    icon: 'tag',
    tint: CORAL,
    tintText: '#FFFFFF',
    location: 'Hall A, common room',
    open: true,
  },
];

export const menuItems: MenuItem[] = [
  // Ndolé Express
  { id: 'n1', vendorId: 'ndole', name: 'Ndolé with chicken', description: 'Bitterleaf stew, groundnuts and chicken, served with plantain.', price: 45, section: 'Mains', image: img.ndole, available: true, options: [{ name: 'Regular', price: 0 }, { name: 'Large', price: 10 }] },
  { id: 'n2', vendorId: 'ndole', name: 'Ndolé with beef', description: 'The classic, slow cooked with tender beef.', price: 48, section: 'Mains', image: img.ndole, available: true, options: [{ name: 'Regular', price: 0 }, { name: 'Large', price: 10 }] },
  { id: 'n3', vendorId: 'ndole', name: 'Grilled tilapia', description: 'Whole tilapia, grilled with pepper sauce.', price: 60, section: 'Mains', icon: 'anchor', available: true },
  { id: 'n4', vendorId: 'ndole', name: 'Fried plantain', description: 'Crispy ripe plantain, a perfect side.', price: 10, section: 'Sides', icon: 'sun', available: true },
  { id: 'n5', vendorId: 'ndole', name: 'Bobolo', description: 'Steamed cassava sticks.', price: 8, section: 'Sides', icon: 'minus', available: true },
  { id: 'n6', vendorId: 'ndole', name: 'Bottled water', description: '50 cl, chilled.', price: 5, section: 'Drinks', icon: 'droplet', available: true },
  { id: 'n7', vendorId: 'ndole', name: 'Ginger juice', description: 'House made, lightly sweet.', price: 12, section: 'Drinks', icon: 'droplet', available: true },
  // Chez Wou
  { id: 'c1', vendorId: 'chez-wou', name: 'Beef pho', description: 'Rice noodles, beef and spring onion in an 8 hour broth.', price: 38, section: 'Soups', image: img.noodle, available: true },
  { id: 'c2', vendorId: 'chez-wou', name: 'Chicken noodle soup', description: 'Light, gingery and filling.', price: 35, section: 'Soups', image: img.noodle, available: true },
  { id: 'c3', vendorId: 'chez-wou', name: 'Spring rolls (4)', description: 'Crispy rolls with sweet chilli dip.', price: 20, section: 'Starters', icon: 'circle', available: true },
  { id: 'c4', vendorId: 'chez-wou', name: 'Jasmine tea', description: 'Hot or iced.', price: 8, section: 'Drinks', icon: 'coffee', available: true },
  // Suya Grill
  { id: 's1', vendorId: 'suya-grill', name: 'Beef suya skewers', description: 'Spicy peanut rub, grilled to order.', price: 25, section: 'Grill', icon: 'sun', available: true },
  { id: 's2', vendorId: 'suya-grill', name: 'Chicken suya', description: 'Juicy chicken with onions and tomato.', price: 28, section: 'Grill', icon: 'sun', available: true },
  { id: 's3', vendorId: 'suya-grill', name: 'Suya wrap', description: 'Beef suya, salad and sauce in a warm wrap.', price: 30, section: 'Grill', icon: 'sun', available: true },
  { id: 's4', vendorId: 'suya-grill', name: 'Cold Fanta', description: '50 cl bottle.', price: 6, section: 'Drinks', icon: 'droplet', available: true },
  // Pizza Douala
  { id: 'p1', vendorId: 'pizza', name: 'Margherita (medium)', description: 'Tomato, mozzarella and basil.', price: 55, section: 'Pizza', icon: 'pie-chart', available: true },
  { id: 'p2', vendorId: 'pizza', name: 'Pepperoni (medium)', description: 'Loaded with pepperoni.', price: 65, section: 'Pizza', icon: 'pie-chart', available: true },
  { id: 'p3', vendorId: 'pizza', name: 'Garlic bread', description: 'Toasted and buttery.', price: 18, section: 'Sides', icon: 'pie-chart', available: true },
  // Campus Mart
  { id: 'm1', vendorId: 'campus-mart', name: 'Bread and eggs bundle', description: 'Sliced bread and 6 eggs.', price: 28, section: 'Essentials', icon: 'shopping-cart', available: true },
  { id: 'm2', vendorId: 'campus-mart', name: 'Indomie carton (40)', description: 'Chicken flavour.', price: 110, size: 'large', section: 'Essentials', icon: 'shopping-cart', available: true },
  { id: 'm4', vendorId: 'campus-mart', name: 'Bag of rice (25 kg)', description: 'Long grain, parboiled.', price: 380, section: 'Bulk', icon: 'package', available: true, size: 'bulky' },
  { id: 'm5', vendorId: 'campus-mart', name: 'Water dispenser bottle (18 L)', description: 'Refill, bottle exchange.', price: 25, section: 'Bulk', icon: 'droplet', available: true, size: 'large' },
  { id: 'm6', vendorId: 'campus-mart', name: 'Provisions mega box', description: 'Rice, oil, tomato paste, sugar and more.', price: 260, section: 'Bulk', icon: 'package', available: true, size: 'large' },
  { id: 'm3', vendorId: 'campus-mart', name: 'Toiletries pack', description: 'Soap, toothpaste and tissue.', price: 45, section: 'Essentials', icon: 'shopping-cart', available: true },
];

export const listings: Listing[] = [
  { id: 'l1', title: 'Calculus textbook, 3rd ed.', price: 85, condition: 'Used', sellerName: 'Book Nook', vendorId: 'book-nook', category: 'books', description: 'Clean pages, a few pencil notes in chapters 1 to 3. Covers single-variable calculus.', tint: LIME, tintText: INK, icon: 'book' },
  { id: 'l2', title: 'Wireless headphones', price: 220, condition: 'New', sellerName: 'Tech Corner', vendorId: 'tech-corner', category: 'gadgets', description: 'Bluetooth 5, 30 hour battery, comes with case and charging cable. 6 month warranty.', tint: INK, tintText: LIME, icon: 'headphones' },
  { id: 'l3', title: 'Phone charger and earbuds', price: 45, condition: 'New', sellerName: 'Tech Corner', vendorId: 'tech-corner', category: 'gadgets', description: 'Fast charger with USB-C cable plus wired earbuds. Sealed.', tint: '#26284F', tintText: LIME, icon: 'zap' },
  { id: 'l4', title: 'Mini fridge (barely used)', price: 650, condition: 'Used', sellerName: 'Kojo A.', category: 'gadgets', description: 'Bought last semester, selling because I am moving off campus. Works perfectly.', tint: '#E9E4DA', tintText: INK, icon: 'box' },
  { id: 'l5', title: 'Thrifted denim jacket', price: 70, condition: 'Used', sellerName: 'Thrift Hub', vendorId: 'thrift-hub', category: 'fashion', description: 'Size M, light wash, no stains or tears.', tint: CORAL, tintText: '#FFFFFF', icon: 'tag' },
  { id: 'l6', title: 'Scientific calculator', price: 60, condition: 'New', sellerName: 'Book Nook', vendorId: 'book-nook', category: 'books', description: 'Approved for most campus exams. Includes cover and batteries.', tint: LIME, tintText: INK, icon: 'percent' },
];

const STORY_CAPTIONS = {
  ndole1: 'Fresh ndolé just came off the fire. Order before 2pm for Hall A pickup or delivery.',
  ndole2: 'Plantain is extra crispy today. Add a side to any meal.',
};

export const initialStories: Story[] = [
  { id: 'st-n1', vendorId: 'ndole', caption: STORY_CAPTIONS.ndole1, image: img.ndole, tint: '#7A2F22', itemId: 'n1', postedAgo: '2h ago', views: 312 },
  { id: 'st-n2', vendorId: 'ndole', caption: STORY_CAPTIONS.ndole2, tint: '#4A2A3F', itemId: 'n4', postedAgo: '5h ago', views: 188 },
  { id: 'st-c1', vendorId: 'chez-wou', caption: 'Pho day! The broth has been simmering since 6am.', image: img.noodle, tint: '#1F3A4D', itemId: 'c1', postedAgo: '1h ago', views: 140 },
  { id: 'st-s1', vendorId: 'suya-grill', caption: 'Fire is lit. Suya skewers going fast tonight.', tint: '#7A4A12', itemId: 's1', postedAgo: '30m ago', views: 96 },
  { id: 'st-p1', vendorId: 'pizza', caption: 'Back tomorrow with fresh dough. Pre-order now!', tint: '#5A2A1E', itemId: 'p1', postedAgo: '3h ago', views: 54 },
  { id: 'st-b1', vendorId: 'book-nook', caption: 'Exam season sale on stationery and past questions.', tint: '#3A4A12', postedAgo: '4h ago', views: 77 },
];

export const initialOrders: Order[] = [
  {
    id: 'o-2041', vendorId: 'ndole', customerId: 'me', customerName: 'Ama Mensah',
    lines: [{ name: 'Ndolé with chicken', qty: 1, price: 45 }, { name: 'Fried plantain', qty: 1, price: 10 }, { name: 'Bottled water', qty: 1, price: 5 }],
    subtotal: 60, deliveryFee: 5, serviceFee: 2, total: 67, status: 'on_the_way', placedAt: 'Today, 10:20', mode: 'delivery',
    address: 'Hall A', payment: 'MTN MoMo', deliveryCode: '7305',
    vehicle: 'Motorbike', load: 4, dispatch: 'assigned', riderId: 'r2',
  },
  {
    id: 'o-2037', vendorId: 'chez-wou', customerId: 'me', customerName: 'Ama Mensah',
    lines: [{ name: 'Beef pho', qty: 1, price: 38 }, { name: 'Spring rolls (4)', qty: 1, price: 20 }],
    subtotal: 58, deliveryFee: 4, serviceFee: 2, total: 64, status: 'delivered', placedAt: 'Yesterday, 18:05', mode: 'delivery',
    address: 'Library, front entrance', payment: 'Card', deliveryCode: '1180',
    vehicle: 'Bicycle', load: 5, dispatch: 'assigned', riderId: 'r3',
  },
  {
    id: 'o-2045', vendorId: 'ndole', customerId: 'other', customerName: 'Esi Owusu',
    lines: [{ name: 'Ndolé with beef', qty: 1, price: 48 }, { name: 'Bobolo', qty: 1, price: 8 }],
    subtotal: 56, deliveryFee: 5, serviceFee: 2, total: 63, status: 'new', placedAt: 'Today, 10:41', mode: 'delivery',
    address: 'Library, front entrance', payment: 'MTN MoMo', note: 'Less pepper please', deliveryCode: '7305',
    vehicle: 'Motorbike', load: 4, dispatch: 'searching',
  },
  {
    id: 'o-2043', vendorId: 'ndole', customerId: 'other', customerName: 'Yaw Darko',
    lines: [{ name: 'Grilled tilapia', qty: 1, price: 60 }, { name: 'Ginger juice', qty: 2, price: 12 }],
    subtotal: 84, deliveryFee: 0, serviceFee: 2, total: 86, status: 'preparing', placedAt: 'Today, 10:32', mode: 'pickup',
    address: 'Pickup at stall', payment: 'Telecel Cash', deliveryCode: '5521',
    vehicle: 'On foot', load: 4, dispatch: 'none',
  },
  {
    id: 'o-2042', vendorId: 'ndole', customerId: 'other', customerName: 'Akosua Boateng',
    lines: [{ name: 'Ndolé with chicken', qty: 2, price: 45 }],
    subtotal: 90, deliveryFee: 5, serviceFee: 2, total: 97, status: 'ready', placedAt: 'Today, 10:15', mode: 'delivery',
    address: 'Hall B', payment: 'Card', deliveryCode: '9042',
    vehicle: 'Motorbike', load: 4, dispatch: 'searching',
  },
];


export const initialCompletedJobs: CompletedJob[] = [
  { id: 'h1', from: 'Ndolé Express', to: 'Library', when: '10:40', amount: 12, status: 'Delivered', period: 'today' },
  { id: 'h2', from: 'Chez Wou', to: 'Hall B', when: '09:55', amount: 10, status: 'Delivered', period: 'today' },
  { id: 'h3', from: 'Book Nook', to: 'Science block', when: '09:10', amount: 14, status: 'Delivered', period: 'today' },
  { id: 'h4', from: 'Suya Grill', to: 'Hall A', when: '08:30', amount: 11, status: 'Delivered', period: 'today' },
  { id: 'h5', from: 'Pizza Douala', to: 'Hall C', when: 'Yesterday', amount: 15, status: 'Delivered', period: 'week' },
  { id: 'h6', from: 'Tech Corner', to: 'Library', when: 'Yesterday', amount: 0, status: 'Cancelled', period: 'week' },
  { id: 'h7', from: 'Ndolé Express', to: 'Hall A', when: 'Monday', amount: 12, status: 'Delivered', period: 'week' },
  { id: 'h8', from: 'Chez Wou', to: 'Hall B', when: 'Monday', amount: 10, status: 'Delivered', period: 'week' },
  { id: 'h9', from: 'Suya Grill', to: 'Hall A', when: 'Last week', amount: 11, status: 'Delivered', period: 'all' },
  { id: 'h10', from: 'Book Nook', to: 'Science block', when: 'Last week', amount: 14, status: 'Delivered', period: 'all' },
];

export const riderWeek = [
  { label: 'Mon', value: 38 },
  { label: 'Tue', value: 30 },
  { label: 'Wed', value: 42 },
  { label: 'Thu', value: 33 },
  { label: 'Fri', value: 52 },
  { label: 'Sat', value: 54 },
  { label: 'Sun', value: 0 },
];

export const vendorWeek = [
  { label: 'Mon', value: 210 },
  { label: 'Tue', value: 185 },
  { label: 'Wed', value: 260 },
  { label: 'Thu', value: 230 },
  { label: 'Fri', value: 340 },
  { label: 'Sat', value: 390 },
  { label: 'Sun', value: 120 },
];

export const vendorPayouts = [
  { id: 'pay1', date: 'Mon, 9 Nov', amount: 1180, method: 'MTN MoMo' },
  { id: 'pay2', date: 'Mon, 2 Nov', amount: 1045, method: 'MTN MoMo' },
  { id: 'pay3', date: 'Mon, 26 Oct', amount: 960, method: 'MTN MoMo' },
];

export const sampleChats: Record<string, ChatMessage[]> = {
  default: [
    { id: 'c1', from: 'them', text: 'Hi! Thanks for your order. How can I help?', time: '10:22' },
    { id: 'c2', from: 'me', text: 'Hello, can I add extra pepper sauce?', time: '10:23' },
    { id: 'c3', from: 'them', text: 'Of course, no extra charge.', time: '10:24' },
  ],
};

/**
 * DEMO rider pool. In production, riders come from your backend with live GPS positions.
 * "r-me" is the rider account you log in as in the demo.
 */
export const riders: Rider[] = [
  { id: 'r-me', name: 'Kwame Asante', vehicle: 'Motorbike', rating: 4.9, trips: 212, online: true, offset: [-0.0006, 0.001] },
  { id: 'r1', name: 'Kofi Mensah', vehicle: 'Motorbike', rating: 4.8, trips: 340, online: true, offset: [0.0021, -0.0014] },
  { id: 'r2', name: 'Yaw Boateng', vehicle: 'Motorbike', rating: 4.7, trips: 158, online: true, offset: [0.0008, 0.0026] },
  { id: 'r3', name: 'Efua Owusu', vehicle: 'Bicycle', rating: 4.9, trips: 97, online: true, offset: [-0.0014, -0.0012] },
  { id: 'r4', name: 'Nana Adjei', vehicle: 'Bicycle', rating: 4.6, trips: 61, online: true, offset: [0.0032, 0.0008] },
  { id: 'r5', name: 'Selorm Tetteh', vehicle: 'On foot', rating: 4.8, trips: 120, online: true, offset: [0.0004, -0.0006] },
  { id: 'r6', name: 'Abdul Rahman', vehicle: 'Tricycle', rating: 4.7, trips: 204, online: true, offset: [-0.0024, 0.0019] },
  { id: 'r7', name: 'Mr. Quaye', vehicle: 'Tricycle', rating: 4.5, trips: 76, online: true, offset: [0.0036, -0.0031] },
  { id: 'r8', name: 'Daniel Ofori', vehicle: 'Car', rating: 4.8, trips: 143, online: true, offset: [-0.0031, -0.0021] },
  { id: 'r9', name: 'Emmanuel Agyei', vehicle: 'Pickup', rating: 4.6, trips: 88, online: true, offset: [0.0045, 0.0033] },
  { id: 'r10', name: 'Mavis Annan', vehicle: 'Car', rating: 4.9, trips: 55, online: false, offset: [0.0011, 0.0041] },
];

/** Id of the rider account you log in as in the demo (see `riders`). */
export const MY_RIDER_ID = 'r-me';
